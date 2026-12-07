import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

// 목록 상단 상태/카테고리 필터. value 가 undefined 인 항목은 "전체"
export function FilterChips<T extends string>({ options, value, onChange }: { options: { value: T | undefined; label: string }[]; value: T | undefined; onChange: (value: T | undefined) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.row}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable key={option.value ?? 'ALL'} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => onChange(option.value)} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}>
            <Text style={[styles.text, active && styles.textActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 42 },
  chipActive: { backgroundColor: colors.orange, borderColor: colors.orange },
  text: { color: colors.inkSoft, ...typography.label },
  textActive: { color: colors.white, fontWeight: '700' },
  pressed: { opacity: 0.75 },
});
