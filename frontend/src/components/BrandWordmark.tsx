import { Ionicons } from '@expo/vector-icons';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

export function BrandWordmark({ icon = 'mascot' }: { icon?: 'mascot' | 'paw' }) {
  return (
    <View style={styles.row} accessible accessibilityLabel="댕산책">
      {icon === 'paw'
        ? <View style={styles.pawMark}><Ionicons name="paw" size={20} color={colors.white} /></View>
        : <Image source={require('../../assets/icon.png')} style={styles.mark} resizeMode="cover" accessible={false} />}
      <Text style={styles.name}>댕산책</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  mark: { backgroundColor: colors.ivory, borderColor: colors.line, borderWidth: 1, borderRadius: radius.md, height: 36, width: 36 },
  pawMark: { alignItems: 'center', backgroundColor: colors.orange, borderRadius: radius.md, height: 32, justifyContent: 'center', width: 32 },
  name: { ...typography.title, color: colors.ink },
});
