import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';
import { noticeService } from '../../api/notice/noticeService';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useReloadOnFocus } from '../../hooks/useReloadOnFocus';
import { colors, radius, spacing, typography } from '../../theme';

// 커뮤니티 맨 위에 최신 공지 제목 한 줄을 보여준다. 공지가 없거나 못 불러오면 회원에게는 숨기고, 관리자에게는 쓰러 갈 수 있게 남긴다
export function NoticeBanner({ isAdmin, onPress }: { isAdmin: boolean; onPress: () => void }) {
  const notices = useAsyncData(() => noticeService.getNotices(0, 1), []);
  useReloadOnFocus(notices.reload);
  const latest = notices.data?.content[0];
  if (!latest && (!isAdmin || notices.loading)) return null;

  const text = latest?.title ?? '아직 공지가 없어요';
  return (
    <Pressable accessibilityLabel={`공지, ${text}, 눌러서 공지 목록 보기`} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.banner, pressed && styles.pressed]}>
      <Ionicons name="megaphone-outline" size={18} color={colors.orangeDeep} />
      <Text style={styles.label}>공지</Text>
      <Text numberOfLines={1} style={styles.title}>{text}</Text>
      <Ionicons name="chevron-forward-outline" size={16} color={colors.orangeDeep} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { alignItems: 'center', backgroundColor: colors.orangeTint, borderRadius: radius.md, flexDirection: 'row', gap: spacing.sm, minHeight: 44, paddingHorizontal: spacing.md },
  pressed: { opacity: 0.75 },
  label: { ...typography.label, color: colors.orangeDeep, fontWeight: '700' },
  title: { ...typography.label, color: colors.ink, flex: 1 },
});
