import { useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { noticeService, type Notice } from '../../api/notice/noticeService';
import { AppButton } from '../../components/AppButton';
import { LoadState } from '../../components/LoadState';
import { Screen } from '../../components/Screen';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { CommunityScreenProps } from '../../navigation/CommunityNavigator';
import { colors, radius, spacing, typography } from '../../theme';

// 관리자 공지 쓰기·수정 (noticeId 가 있으면 수정)
export function NoticeWriteScreen({ navigation, route }: CommunityScreenProps<'NoticeWrite'>) {
  const noticeId = route.params?.noticeId;
  const notice = useAsyncData(async () => (noticeId ? noticeService.getNotice(noticeId) : null), [noticeId]);
  const ready = !notice.loading && !notice.error;

  return (
    <Screen title={noticeId ? '공지 수정' : '공지 쓰기'} fillContent onBack={navigation.goBack}>
      {ready
        ? <NoticeForm notice={notice.data} onSaved={navigation.goBack} />
        : <LoadState fill loading={notice.loading} error={notice.error} notFound={notice.notFound} onRetry={notice.reload} onBack={navigation.goBack} />}
    </Screen>
  );
}

function NoticeForm({ notice, onSaved }: { notice: Notice | null; onSaved: () => void }) {
  const [title, setTitle] = useState(notice?.title ?? '');
  const [content, setContent] = useState(notice?.content ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSubmit = title.trim() !== '' && content.trim() !== '';

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const input = { title: title.trim(), content: content.trim() };
      if (notice) await noticeService.update(notice.id, input);
      else await noticeService.create(input);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했어요.');
      setSaving(false);
    }
  };

  return (
    <>
      <TextInput accessibilityLabel="공지 제목" maxLength={100} onChangeText={setTitle} placeholder="제목" placeholderTextColor={colors.inkFaint} style={styles.input} value={title} />
      <TextInput accessibilityLabel="공지 내용" maxLength={5000} multiline onChangeText={setContent} placeholder="모든 회원에게 알릴 내용을 적어 주세요." placeholderTextColor={colors.inkFaint} style={[styles.input, styles.content]} textAlignVertical="top" value={content} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <AppButton disabled={!canSubmit || saving} label={saving ? '저장 중…' : notice ? '수정하기' : '올리기'} onPress={submit} />
    </>
  );
}

const styles = StyleSheet.create({
  input: { ...typography.body, backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.md, borderWidth: 1, color: colors.ink, minHeight: 50, paddingHorizontal: spacing.lg },
  content: { minHeight: 260, paddingVertical: spacing.md },
  error: { ...typography.caption, color: colors.danger, textAlign: 'center' },
});
