import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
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
import { confirmAction, notify } from '../../utils/dialog';
import { timeAgo } from '../../utils/format';

export function NoticeDetailScreen({ navigation, route }: CommunityScreenProps<'NoticeDetail'>) {
  const { noticeId } = route.params;
  const isAdmin = useAuthSession()?.user.role === 'ADMIN';
  const notice = useAsyncData(() => noticeService.getNotice(noticeId), [noticeId]);
  useReloadOnFocus(notice.reload);
  const [deleting, setDeleting] = useState(false);

  const remove = () =>
    confirmAction({
      title: '이 공지를 삭제할까요?',
      message: '삭제하면 되돌릴 수 없어요.',
      confirmText: '삭제',
      destructive: true,
      onConfirm: async () => {
        setDeleting(true);
        try {
          await noticeService.remove(noticeId);
          navigation.goBack();
        } catch (e) {
          setDeleting(false);
          notify('삭제하지 못했어요', e instanceof Error ? e.message : undefined);
        }
      },
    });

  const data = notice.data;
  return (
    <Screen title="공지사항" fillContent onBack={navigation.goBack}>
      {data && !notice.error ? (
        <>
          <AppCard>
            <Text accessibilityRole="header" style={styles.title}>{data.title}</Text>
            <Text style={styles.meta}>댕산책 운영팀 · {timeAgo(data.createdAt)}</Text>
            <Text selectable style={styles.body}><LinkedText text={data.content} /></Text>
          </AppCard>
          {isAdmin ? (
            <View style={styles.actions}>
              <View style={styles.flex}><AppButton disabled={deleting} label="수정" variant="secondary" onPress={() => navigation.navigate('NoticeWrite', { noticeId })} /></View>
              <View style={styles.flex}><AppButton disabled={deleting} label={deleting ? '삭제 중…' : '삭제'} variant="outline" onPress={remove} /></View>
            </View>
          ) : null}
        </>
      ) : (
        <LoadState fill loading={notice.loading} error={notice.error} notFound={notice.notFound} onRetry={notice.reload} onBack={navigation.goBack} />
      )}
    </Screen>
  );
}

// 공지에 적은 주소는 눌러서 열 수 있게 한다
function LinkedText({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s가-힣()<>"']+)/).map((part, index) =>
    index % 2 === 1
      ? <Text key={index} accessibilityRole="link" onPress={() => { Linking.openURL(part).catch(() => notify('주소를 열지 못했어요')); }} style={styles.link}>{part}</Text>
      : part,
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  title: { ...typography.heading, color: colors.ink },
  meta: { ...typography.caption, color: colors.inkFaint, marginTop: spacing.xs },
  body: { ...typography.body, color: colors.ink, marginTop: spacing.lg },
  link: { color: colors.orangeDeep, textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
