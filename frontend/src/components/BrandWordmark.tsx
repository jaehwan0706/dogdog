import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

export function BrandWordmark({ showIcon = true }: { showIcon?: boolean }) {
  return (
    <View style={styles.row} accessible accessibilityLabel="댕산책">
      {showIcon ? <Image source={require('../../assets/icon.png')} style={styles.mark} resizeMode="cover" accessible={false} /> : null}
      <Text style={styles.name}>댕산책</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  mark: { backgroundColor: colors.ivory, borderColor: colors.line, borderWidth: 1, borderRadius: radius.md, height: 36, width: 36 },
  name: { ...typography.title, color: colors.ink },
});
