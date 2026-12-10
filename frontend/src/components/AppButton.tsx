import { Ionicons } from '@expo/vector-icons';
import { type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

type AppButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline';
  disabled?: boolean;
  icon?: ComponentProps<typeof Ionicons>['name'];
};

export function AppButton({ label, onPress, variant = 'primary', disabled = false, icon }: AppButtonProps) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && styles.pressed,
        disabled && (variant === 'outline' ? styles.outlineDisabled : styles.disabled),
      ]}
    >
      {icon ? <Ionicons name={icon} size={19} color={variant === 'primary' ? colors.white : variant === 'outline' ? colors.orangeDeep : colors.ink} /> : null}
      <Text style={[styles.label, variant === 'primary' ? styles.primaryLabel : variant === 'outline' ? styles.outlineLabel : styles.secondaryLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: radius.lg,
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  primary: { backgroundColor: colors.orange },
  secondary: { backgroundColor: colors.ivorySoft },
  ghost: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  outline: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.orange },
  label: { ...typography.body, flexShrink: 1, fontWeight: '700', textAlign: 'center' },
  primaryLabel: { color: colors.white },
  secondaryLabel: { color: colors.ink },
  outlineLabel: { color: colors.orangeDeep },
  pressed: { opacity: 0.78 },
  disabled: { opacity: 0.45 },
  outlineDisabled: { opacity: 0.7, borderColor: colors.inkFaint },
});
