import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing, typography } from '../theme';

export const AGE_CHECK_LABEL = '만 14세 이상이에요';

// 필수 확인 항목 한 줄
export function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={`필수, ${label}`} accessibilityState={{ checked }} onPress={() => onChange(!checked)} style={styles.row}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? colors.orange : colors.inkFaint} />
      <Text style={styles.label}>[필수] {label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, minHeight: 44 },
  label: { ...typography.body, color: colors.ink, flex: 1 },
});
