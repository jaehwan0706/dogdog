import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LEGAL_DOCUMENTS, type LegalDocId } from '../../legal';
import { locationConsentStore, useLocationConsent } from '../../store/locationConsentStore';
import { colors, radius, spacing, typography } from '../../theme';
import { AppButton } from '../AppButton';
import { LegalDocumentView } from '../legal/LegalDocumentView';

const ITEMS: { doc: LegalDocId; label: string }[] = [
  { doc: 'location-terms', label: '위치기반서비스 이용약관' },
  { doc: 'location-consent', label: '개인위치정보 수집·이용 동의' },
];

// 위치 기능에 처음 들어갈 때 뜨는 동의 화면 (locationConsentStore.require). 동의한 뒤에만 기기 위치 권한을 묻는다
export function LocationConsentHost() {
  const { asking } = useLocationConsent();
  return (
    <Modal visible={asking} animationType="slide" onRequestClose={locationConsentStore.decline}>
      <SafeAreaProvider>{asking ? <ConsentBody /> : null}</SafeAreaProvider>
    </Modal>
  );
}

function ConsentBody() {
  const [checked, setChecked] = useState<LegalDocId[]>([]);
  const [opened, setOpened] = useState<LegalDocId | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setError(null), [checked]);

  const toggle = (doc: LegalDocId) =>
    setChecked((current) => (current.includes(doc) ? current.filter((item) => item !== doc) : [...current, doc]));

  const agree = async () => {
    setSaving(true);
    try {
      await locationConsentStore.agree();
    } catch (e) {
      setError(e instanceof Error ? e.message : '동의를 저장하지 못했어요.');
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>위치정보 이용 동의</Text>
        <Text style={styles.body}>산책 경로를 기록하고 내 주변 시설·날씨·산책 코스를 보여주려면 위치정보 이용에 동의해 주세요.</Text>
        {ITEMS.map(({ doc, label }) => (
          <View key={doc} style={styles.card}>
            <View style={styles.row}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={`${label} 동의 (필수)`}
                accessibilityState={{ checked: checked.includes(doc) }}
                onPress={() => toggle(doc)}
                style={styles.check}
              >
                <Ionicons name={checked.includes(doc) ? 'checkbox' : 'square-outline'} size={24} color={checked.includes(doc) ? colors.orange : colors.inkFaint} />
                <Text style={styles.label}>[필수] {label}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`${label} 내용 보기`} hitSlop={8} onPress={() => setOpened(opened === doc ? null : doc)} style={styles.more}>
                <Text style={styles.moreText}>{opened === doc ? '접기' : '보기'}</Text>
              </Pressable>
            </View>
            {opened === doc ? <LegalDocumentView document={LEGAL_DOCUMENTS[doc]} /> : null}
          </View>
        ))}
        <Text style={styles.hint}>동의하지 않아도 커뮤니티·마켓 등 위치를 쓰지 않는 기능은 그대로 이용할 수 있어요. 동의는 설정에서 언제든 철회할 수 있어요.</Text>
      </ScrollView>
      <View style={styles.footer}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <AppButton label={saving ? '저장 중…' : '동의하고 시작'} disabled={saving || checked.length < ITEMS.length} onPress={agree} />
        <AppButton label="동의하지 않기" variant="ghost" disabled={saving} onPress={locationConsentStore.decline} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: colors.ivory, flex: 1 },
  content: { gap: spacing.lg, padding: spacing.xl },
  title: { ...typography.title, color: colors.ink },
  body: { ...typography.body, color: colors.inkSoft },
  card: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, gap: spacing.md, padding: spacing.lg },
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  check: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: spacing.sm, minHeight: 44 },
  label: { ...typography.body, color: colors.ink, flex: 1, fontWeight: '600' },
  more: { justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.xs },
  moreText: { ...typography.label, color: colors.inkSoft, textDecorationLine: 'underline' },
  hint: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  footer: { gap: spacing.sm, padding: spacing.xl, paddingTop: spacing.md },
  error: { ...typography.label, color: colors.danger, textAlign: 'center' },
});
