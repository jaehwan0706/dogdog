import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme';
import type { PostCategory, PostSummary, PostTopic, RecruitInfo } from '../../types/community';
import { formatMeetAt, timeAgo } from '../../utils/format';

export const categoryLabel: Record<PostCategory, string> = { FREE: '자유', WALK_MATE: '산책메이트', CARE_SHARE: '케어 품앗이' };
// 자유게시판 말머리
export const topics: PostTopic[] = ['DAILY', 'QUESTION', 'INFO', 'BRAG'];
export const topicLabel: Record<PostTopic, string> = { DAILY: '일상', QUESTION: '질문', INFO: '정보', BRAG: '자랑' };

// 카드·상세에 보이는 분류 이름 (자유게시판은 '자유 · 질문'처럼 말머리까지)
export const postKindLabel = (post: { category: PostCategory; topic?: PostTopic | null }) =>
  post.topic ? `${categoryLabel[post.category]} · ${topicLabel[post.topic]}` : categoryLabel[post.category];

// 글마다 어느 지역(시·구) 글인지. 내 지역 근처는 주황, 다른 지역은 파랑
export function PostKind({ post }: { post: Pick<PostSummary, 'category' | 'topic' | 'region' | 'nearby'> }) {
  return (
    <View style={styles.kind}>
      {post.region ? (
        <View style={[styles.region, post.nearby && styles.regionNearby]}>
          <Ionicons name="location-outline" size={12} color={post.nearby ? colors.orangeDeep : colors.info} />
          <Text style={[styles.regionText, post.nearby && styles.regionTextNearby]}>{post.region.city}</Text>
        </View>
      ) : null}
      <Text style={styles.category}>{postKindLabel(post)}</Text>
    </View>
  );
}

export function PostCard({ post, onPress }: { post: PostSummary; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.copy}>
        <PostKind post={post} />
        <Text style={styles.title}>{post.title}</Text>
        {post.hidden ? <Text style={styles.hidden}>운영 정책에 따라 숨겨진 글</Text> : null}
      </View>
      {post.recruit ? <RecruitBadge recruit={post.recruit} showRemaining /> : null}
      <Text style={styles.body} numberOfLines={3}>{post.contentPreview}</Text>
      {post.thumbnailUrl ? <Image source={{ uri: post.thumbnailUrl }} style={styles.image} resizeMode="cover" /> : null}
      <View style={styles.footer}>
        <Text style={styles.byline}>{post.author.nickname} · {timeAgo(post.createdAt)}</Text>
        <View style={styles.reactions}>
          <Reaction icon={post.likedByMe ? 'heart' : 'heart-outline'} value={post.likeCount} active={post.likedByMe} />
          <Reaction icon="chatbubble-outline" value={post.commentCount} />
        </View>
      </View>
    </Pressable>
  );
}

export function AuthorRow({ nickname, meta }: { nickname: string; meta: string }) {
  return (
    <View style={styles.head}>
      <View style={styles.avatar}><MaterialCommunityIcons name="paw" size={17} color={colors.white} /></View>
      <View style={styles.flex}>
        <Text style={styles.author}>{nickname}</Text>
        <Text style={styles.meta}>{meta}</Text>
      </View>
    </View>
  );
}

export function RecruitBadge({ recruit, showRemaining = false }: { recruit: RecruitInfo; showRemaining?: boolean }) {
  const closed = recruit.status === 'CLOSED';
  const countLabel = showRemaining
    ? `${Math.max(0, recruit.maxParticipants - recruit.participantCount)}자리 남음`
    : `${recruit.participantCount}/${recruit.maxParticipants}명`;
  return (
    <View style={[styles.recruit, showRemaining && styles.recruitInFeed]}>
      <MaterialCommunityIcons name="calendar-clock" size={15} color={colors.inkSoft} />
      <View style={styles.recruitDetails}>
        <Text style={styles.recruitText} numberOfLines={showRemaining || recruit.careEndAt ? undefined : 1}>
          {formatMeetAt(recruit.meetAt)}{recruit.careEndAt ? ` ~ ${recruit.careEndAt.slice(0, 10) === recruit.meetAt.slice(0, 10) ? recruit.careEndAt.slice(11, 16) : formatMeetAt(recruit.careEndAt)}` : ''}{!showRemaining && recruit.placeName ? ` · ${recruit.placeName}` : ''}
        </Text>
        {showRemaining && recruit.placeName ? <Text style={styles.recruitPlace} numberOfLines={2}>{recruit.placeName}</Text> : null}
        {recruit.placeHidden && !closed ? <Text style={styles.recruitPlace}>장소는 참여를 신청하면 볼 수 있어요</Text> : null}
        {recruit.careDog ? <Text style={styles.recruitPlace}>{[recruit.careDog.name, recruit.careDog.breed, recruit.careDog.weightKg ? `${recruit.careDog.weightKg}kg` : null].filter(Boolean).join(' · ')}</Text> : null}
      </View>
      <Text style={[styles.recruitCount, closed && styles.recruitClosed]}>
        {closed ? '모집 마감' : countLabel}
      </Text>
    </View>
  );
}

export function Reaction({ icon, value, active = false }: { icon: 'heart' | 'heart-outline' | 'chatbubble-outline'; value: number; active?: boolean }) {
  return (
    <View style={styles.reaction}>
      <Ionicons name={icon} size={16} color={active ? colors.orange : colors.inkSoft} />
      <Text style={styles.reactionText}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, gap: spacing.sm, padding: spacing.md },
  cardPressed: { backgroundColor: colors.ivorySoft },
  copy: { gap: spacing.xs },
  kind: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  region: { alignItems: 'center', backgroundColor: colors.infoSoft, borderRadius: radius.sm, flexDirection: 'row', gap: 2, paddingHorizontal: 6, paddingVertical: 1 },
  regionNearby: { backgroundColor: colors.orangeTint },
  regionText: { ...typography.label, color: colors.info },
  regionTextNearby: { color: colors.orangeDeep },
  category: { ...typography.label, color: colors.inkSoft },
  flex: { flex: 1 },
  head: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  avatar: { alignItems: 'center', backgroundColor: colors.inkSoft, borderRadius: 99, height: 34, justifyContent: 'center', width: 34 },
  author: { color: colors.ink, ...typography.label },
  meta: { color: colors.inkFaint, marginTop: 2, ...typography.caption },
  hidden: { ...typography.label, color: colors.danger },
  title: { ...typography.heading, color: colors.ink },
  body: { ...typography.body, color: colors.inkSoft },
  image: { backgroundColor: colors.ivorySoft, borderRadius: radius.md, height: 170, width: '100%' },
  recruit: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.md, flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md, padding: spacing.sm },
  recruitInFeed: { gap: spacing.sm, marginTop: 0, paddingVertical: 6 },
  recruitDetails: { flex: 1, gap: 2 },
  recruitText: { ...typography.label, color: colors.ink },
  recruitPlace: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  recruitCount: { color: colors.inkSoft, ...typography.label, fontWeight: '800' },
  recruitClosed: { color: colors.inkFaint },
  footer: { alignItems: 'center', borderTopColor: colors.line, borderTopWidth: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between', paddingTop: spacing.sm },
  byline: { ...typography.label, color: colors.inkSoft, flexShrink: 1, fontWeight: '400' },
  reactions: { flexDirection: 'row', gap: spacing.md },
  reaction: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  reactionText: { color: colors.inkSoft, ...typography.caption },
});
