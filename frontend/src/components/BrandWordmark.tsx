import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

export function BrandWordmark() {
  return (
    <View style={styles.row} accessible accessibilityLabel="댕산책">
      <View style={styles.mark}><Ionicons name="paw" size={20} color={colors.white} /></View>
      <Text style={styles.name}>댕산책</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  mark: { alignItems: 'center', backgroundColor: colors.orange, borderRadius: radius.md, height: 36, justifyContent: 'center', width: 36 },
  name: { ...typography.title, color: colors.ink },
});
