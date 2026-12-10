import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AppButton } from './AppButton';
import { colors, radius, spacing, typography } from '../theme';

type Props = {
  loading?: boolean;
  error?: string | null;
  notFound?: boolean;
  empty?: boolean;
  emptyText?: string;
  description?: string;
  loadingText?: string;
  onRetry?: () => void;
  onBack?: () => void;
  fill?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
};

// 전체 화면에서는 남은 공간을 채우고, 카드 안에서는 작은 안내로 표시한다.
export function LoadState({ loading, error, notFound, empty, emptyText, description, loadingText = '불러오는 중이에요', onRetry, onBack, fill, icon }: Props) {
  if (!loading && !error && !notFound && !empty) return null;
  if (loading) return (
    <View style={[styles.state, fill && styles.fill]} accessibilityRole="progressbar" accessibilityLabel={loadingText}>
      <ActivityIndicator size="small" color={colors.orange} />
      <Text style={styles.description}>{loadingText}</Text>
    </View>
  );
  const title = notFound ? '찾을 수 없는 페이지예요' : error ? '불러오지 못했어요' : emptyText ?? '아직 데이터가 없어요';
  const detail = notFound ? '삭제되었거나 더 이상 볼 수 없는 내용이에요.' : error || description;
  return (
    <View style={[styles.state, fill && styles.fill]} accessibilityLiveRegion="polite">
      <View style={styles.icon}><Ionicons name={notFound ? 'document-outline' : error ? 'cloud-offline-outline' : icon ?? 'paw-outline'} size={25} color={colors.inkSoft} /></View>
      <Text style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.description}>{detail}</Text> : null}
      {notFound && onBack ? <AppButton label="뒤로가기" variant="secondary" onPress={onBack} /> : error && onRetry ? <AppButton label="다시 시도" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  state: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.section, minHeight: 140 },
  fill: { flex: 1 },
  icon: { alignItems: 'center', justifyContent: 'center', width: 54, height: 54, borderRadius: radius.pill, backgroundColor: colors.ivorySoft, marginBottom: spacing.xs },
  title: { ...typography.heading, color: colors.ink, textAlign: 'center' },
  description: { ...typography.body, color: colors.inkSoft, textAlign: 'center' },
});
