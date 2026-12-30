import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { noticeService } from '../../api/notice/noticeService';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { LoadState } from '../../components/LoadState';
import { Screen } from '../../components/Screen';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useReloadOnFocus } from '../../hooks/useReloadOnFocus';
import type { CommunityScreenProps } from '../../navigation/CommunityNavigator';
import { useAuthSession } from '../../store/authStore';
import { colors, spacing, typography } from '../../theme';
import { timeAgo } from '../../utils/format';

// 운영자 공지 목록. 회원은 읽기만 하고 관리자에게만 쓰기 버튼이 보인다
export function NoticeListScreen({ navigation }: CommunityScreenProps<'NoticeList'>) {
  const isAdmin = useAuthSession()?.user.role === 'ADMIN';
  const [page, setPage] = useState(0);
  const notices = useAsyncData(() => noticeService.getNotices(page), [page]);
  useReloadOnFocus(notices.reload);
  const items = notices.data?.content ?? [];

  return (
    <Screen title="공지사항" fillContent onBack={navigation.goBack}>
      {isAdmin ? <AppButton icon="create-outline" label="공지 쓰기" onPress={() => navigation.navigate('NoticeWrite')} /> : null}
      {items.length > 0 && !notices.error ? (
        items.map((notice) => (
          <Pressable key={notice.id} accessibilityRole="button" onPress={() => navigation.navigate('NoticeDetail', { noticeId: notice.id })} style={({ pressed }) => pressed && styles.pressed}>
            <AppCard>
              <Text style={styles.title}>{notice.title}</Text>
              <Text style={styles.meta}>{timeAgo(notice.createdAt)}</Text>
            </AppCard>
          </Pressable>
        ))
      ) : (
        <LoadState fill loading={notices.loading} error={notices.error} empty emptyText="아직 공지가 없어요" icon="megaphone-outline" onRetry={notices.reload} />
      )}
      {notices.data && !notices.error && (page > 0 || notices.data.hasNext) ? (
        <View style={styles.actions}>
          <View style={styles.flex}><AppButton disabled={notices.loading || page === 0} label="이전" variant="ghost" onPress={() => setPage(page - 1)} /></View>
          <View style={styles.flex}><AppButton disabled={notices.loading || !notices.data.hasNext} label="다음" variant="ghost" onPress={() => setPage(page + 1)} /></View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  title: { ...typography.heading, color: colors.ink },
  meta: { ...typography.caption, color: colors.inkFaint, marginTop: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
