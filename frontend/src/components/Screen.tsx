import { PropsWithChildren, ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, type Edges } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from './KeyboardAwareScrollView';
import { colors, radius, spacing, typography } from '../theme';

// scroll=false: 지도처럼 자체 제스처가 있는 화면에서 남은 영역을 children 이 채우도록 함
// onBack: 스택 하위 화면에서 뒤로가기 버튼 표시, headerRight: 제목 오른쪽 액션(장바구니 등)
type ScreenProps = PropsWithChildren<{
  title: string;
  subtitle?: string;
  scroll?: boolean;
  onBack?: () => void;
  headerRight?: ReactNode;
  compact?: boolean;
  fillContent?: boolean;
  edges?: Edges;
}>;

export function Screen({ title, subtitle, scroll = true, onBack, headerRight, compact = false, fillContent = false, edges = ['top'], children }: ScreenProps) {
  const contentStyle = [styles.content, compact && styles.compactContent, fillContent && styles.grow];
  const header = (
    <View style={[styles.header, compact && styles.compactHeader]}>
      <View style={styles.titleRow}>
        {onBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel="뒤로가기" onPress={onBack} style={({ pressed }) => [styles.back, pressed && styles.backPressed]}>
            <Ionicons name="chevron-back-outline" size={20} color={colors.ink} />
          </Pressable>
        ) : null}
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
      </View>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={edges}>
      {scroll ? (
        <KeyboardAwareScrollView contentContainerStyle={contentStyle} showsVerticalScrollIndicator={false}>
          {header}
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <View style={[contentStyle, styles.fill]}>
          {header}
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ivory },
  content: { padding: spacing.xl, paddingBottom: spacing.section, gap: spacing.lg },
  compactContent: { gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, paddingBottom: spacing.md },
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  header: { gap: spacing.xs, marginBottom: spacing.sm },
  compactHeader: { marginBottom: 0 },
  titleRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  back: { alignItems: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, height: 44, justifyContent: 'center', width: 44 },
  backPressed: { backgroundColor: colors.ivorySoft },
  title: { ...typography.title, color: colors.ink, flexShrink: 1 },
  headerRight: { marginLeft: 'auto' },
  subtitle: { ...typography.body, color: colors.inkSoft },
});
