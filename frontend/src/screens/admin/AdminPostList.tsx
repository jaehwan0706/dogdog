import { useState } from 'react';
import { Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { adminService } from '../../api/admin/adminService';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { postKindLabel } from '../../components/community/PostCard';
import { LoadState } from '../../components/LoadState';
import { useAsyncData } from '../../hooks/useAsyncData';
import { colors, radius, spacing, typography } from '../../theme';
import type { PostSummary } from '../../types/community';
import { confirmAction, notify } from '../../utils/dialog';
import { timeAgo } from '../../utils/format';

// 신고가 없어도 관리자가 모든 지역의 글을 숨긴 글까지 보고 숨김·삭제한다
export function AdminPostList() {
  const [input, setInput] = useState('');
  // 검색어를 바꾸면 첫 페이지로 돌아가도록 함께 둔다
  const [query, setQuery] = useState({ keyword: '', page: 0 });
  const posts = useAsyncData(() => adminService.getPosts({ keyword: query.keyword || undefined, page: query.page }), [query]);
  const items = posts.data?.content ?? [];

  const run = async (work: () => Promise<void>, failTitle: string) => {
    try {
      await work();
      await posts.reload();
    } catch (e) {
      notify(failTitle, e instanceof Error ? e.message : undefined);
    }
  };

  const toggleHidden = (post: PostSummary) =>
    confirmAction({
      title: post.hidden ? '이 글을 다시 보이게 할까요?' : '이 글을 숨길까요?',
      message: post.hidden ? undefined : '작성자 외에는 보이지 않게 돼요.',
      confirmText: post.hidden ? '숨김 해제' : '숨김',
      destructive: !post.hidden,
      onConfirm: () => run(() => adminService.setPostHidden(post.id, !post.hidden), '처리하지 못했어요'),
    });

  const remove = (post: PostSummary) =>
    confirmAction({
      title: '이 글을 삭제할까요?',
      message: '사진과 댓글도 함께 삭제되고 되돌릴 수 없어요. 잠시 가리려면 숨김을 사용해 주세요.',
      confirmText: '삭제',
      destructive: true,
      onConfirm: () => run(async () => {
        await adminService.deletePost(post.id);
        // 이 페이지의 마지막 글을 지웠으면 앞 페이지를 보여준다
        if (items.length === 1 && query.page > 0) setQuery({ ...query, page: query.page - 1 });
      }, '삭제하지 못했어요'),
    });

  return (
    <>
      <TextInput
        accessibilityLabel="전체 게시글 검색"
        onChangeText={setInput}
        onSubmitEditing={() => setQuery({ keyword: input.trim(), page: 0 })}
        placeholder="제목·내용·작성자 검색"
        placeholderTextColor={colors.inkFaint}
        returnKeyType="search"
        style={styles.search}
        value={input}
      />
      {items.length > 0 && !posts.error && !posts.loading
        ? items.map((post) => (
            <AppCard key={post.id}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.meta}>{postKindLabel(post)} · {post.region?.city ?? '지역 없음'}{post.hidden ? ' · 숨김 처리됨' : ''}</Text>
                  <Text style={styles.title}>{post.title}</Text>
                  <Text numberOfLines={3} style={styles.body}>{post.contentPreview}</Text>
                  <Text style={styles.meta}>작성자 {post.author.nickname} · {timeAgo(post.createdAt)} · 댓글 {post.commentCount}</Text>
                </View>
                {post.thumbnailUrl ? <Image accessibilityLabel="게시글 사진" resizeMode="cover" source={{ uri: post.thumbnailUrl }} style={styles.image} /> : null}
              </View>
              <View style={styles.actions}>
                <View style={styles.flex}><AppButton label={post.hidden ? '숨김 해제' : '숨김'} variant="secondary" onPress={() => toggleHidden(post)} /></View>
                <View style={styles.flex}><AppButton label="삭제" variant="outline" onPress={() => remove(post)} /></View>
              </View>
            </AppCard>
          ))
        : <LoadState loading={posts.loading} error={posts.error} empty emptyText={query.keyword ? '검색 결과가 없어요' : '게시글이 없어요'} onRetry={posts.reload} />}
      {posts.data && !posts.error && (query.page > 0 || posts.data.hasNext) ? (
        <View style={styles.actions}>
          <View style={styles.flex}><AppButton disabled={posts.loading || query.page === 0} label="이전" variant="ghost" onPress={() => setQuery({ ...query, page: query.page - 1 })} /></View>
          <View style={styles.flex}><AppButton disabled={posts.loading || !posts.data.hasNext} label="다음" variant="ghost" onPress={() => setQuery({ ...query, page: query.page + 1 })} /></View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  search: { ...typography.body, backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 44, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  title: { ...typography.heading, color: colors.ink, marginTop: spacing.xs },
  body: { ...typography.body, color: colors.inkSoft, marginTop: spacing.xs },
  meta: { ...typography.caption, color: colors.inkFaint, marginTop: spacing.xs },
  image: { borderRadius: radius.md, height: 72, width: 72 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
