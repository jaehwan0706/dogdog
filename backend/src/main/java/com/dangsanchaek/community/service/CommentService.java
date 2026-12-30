package com.dangsanchaek.community.service;

import com.dangsanchaek.moderation.service.ContentFilter;
import com.dangsanchaek.auth.domain.User;
import com.dangsanchaek.auth.service.UserReader;
import com.dangsanchaek.common.exception.BusinessException;
import com.dangsanchaek.common.exception.ErrorCode;
import com.dangsanchaek.community.domain.Comment;
import com.dangsanchaek.community.domain.Post;
import com.dangsanchaek.community.domain.PostActivityEvent;
import com.dangsanchaek.community.dto.PostDtos.CommentCreateRequest;
import com.dangsanchaek.community.dto.PostDtos.CommentResponse;
import com.dangsanchaek.community.repository.CommentRepository;
import com.dangsanchaek.community.repository.PostRepository;
import com.dangsanchaek.moderation.repository.UserBlockRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class CommentService {

    private final CommentRepository commentRepository;
    private final PostRepository postRepository;
    private final UserReader userReader;
    private final UserBlockRepository userBlockRepository;
    private final PostAccessPolicy accessPolicy;
    private final ContentFilter contentFilter;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public CommentResponse create(Long userId, Long postId, CommentCreateRequest request) {
        User author = userReader.getActiveUser(userId);
        contentFilter.check(request.content());
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new BusinessException(ErrorCode.POST_NOT_FOUND));
        accessPolicy.check(userId, post);
        Comment parent = null;
        if (request.parentId() != null) {
            parent = commentRepository.findById(request.parentId())
                    .filter(p -> p.getPost().getId().equals(postId) && !p.isReply() && !p.isDeleted())
                    .orElseThrow(() -> new BusinessException(ErrorCode.INVALID_PARENT_COMMENT));
        }
        Comment comment = commentRepository.saveAndFlush(new Comment(post, author, parent, request.content().strip()));
        postRepository.addCommentCount(postId, 1);
        notifyAuthors(userId, postId, post.getAuthor().getId(), parent == null ? null : parent.getAuthor().getId());
        return CommentResponse.of(comment, List.of());
    }

    /** 답글은 원래 댓글 작성자에게, 그리고 글 작성자에게 알린다. 같은 사람이면 답글 알림 한 번만 보낸다. */
    private void notifyAuthors(Long actorId, Long postId, Long postAuthorId, Long parentAuthorId) {
        if (parentAuthorId != null && !parentAuthorId.equals(actorId)) {
            eventPublisher.publishEvent(new PostActivityEvent(PostActivityEvent.Type.REPLY, parentAuthorId, actorId, postId));
        }
        if (!postAuthorId.equals(actorId) && !postAuthorId.equals(parentAuthorId)) {
            eventPublisher.publishEvent(new PostActivityEvent(PostActivityEvent.Type.COMMENT, postAuthorId, actorId, postId));
        }
    }

    /**
     * 게시글의 전체 댓글을 "최상위 댓글 + replies" 구조로 반환한다.
     * 삭제된 최상위 댓글은 살아있는 답글이 있을 때만 "삭제된 댓글입니다."로 남긴다.
     * viewer 가 차단한 사용자의 댓글(과 그 답글)은 보여주지 않는다.
     */
    @Transactional(readOnly = true)
    public List<CommentResponse> getComments(Long viewerId, Long postId) {
        Post post = postRepository.findById(postId)
                .orElseThrow(() -> new BusinessException(ErrorCode.POST_NOT_FOUND));
        accessPolicy.check(viewerId, post);
        Set<Long> blocked = viewerId == null ? Set.of() : userBlockRepository.findBlockedIds(viewerId);
        List<Comment> all = commentRepository.findAllByPostIdOrderByIdAsc(postId).stream()
                .filter(c -> !blocked.contains(c.getAuthor().getId()))
                .toList();
        Map<Long, List<CommentResponse>> repliesByParent = new LinkedHashMap<>();
        for (Comment c : all) {
            if (c.isReply() && !c.isDeleted()) {
                repliesByParent.computeIfAbsent(c.getParent().getId(), k -> new ArrayList<>())
                        .add(CommentResponse.of(c, List.of()));
            }
        }
        List<CommentResponse> result = new ArrayList<>();
        for (Comment c : all) {
            if (c.isReply()) continue;
            List<CommentResponse> replies = repliesByParent.getOrDefault(c.getId(), List.of());
            if (c.isDeleted() && replies.isEmpty()) continue;
            result.add(CommentResponse.of(c, replies));
        }
        return result;
    }

    @Transactional
    public CommentResponse update(Long userId, Long commentId, String content) {
        Comment comment = getOwnComment(userId, commentId);
        contentFilter.check(content);
        comment.changeContent(content.strip());
        commentRepository.flush();
        return CommentResponse.of(comment, List.of());
    }

    @Transactional
    public void delete(Long userId, Long commentId) {
        delete(getOwnComment(userId, commentId));
    }

    /** 관리자 삭제: 작성자가 지운 것과 같게 처리한다. 권한은 /admin/** 에서 확인한다 */
    @Transactional
    public void deleteByAdmin(Long commentId) {
        delete(getComment(commentId));
    }

    private void delete(Comment comment) {
        comment.delete();
        postRepository.addCommentCount(comment.getPost().getId(), -1);
    }

    private Comment getComment(Long commentId) {
        return commentRepository.findById(commentId)
                .filter(c -> !c.isDeleted())
                .orElseThrow(() -> new BusinessException(ErrorCode.COMMENT_NOT_FOUND));
    }

    private Comment getOwnComment(Long userId, Long commentId) {
        Comment comment = getComment(commentId);
        if (!comment.isWrittenBy(userId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return comment;
    }
}
