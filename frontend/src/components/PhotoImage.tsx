import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import { colors, spacing, typography } from '../theme';

// 올린 사진을 보여준다. 불러오지 못하면 빈칸 대신 안내를 보여준다. compact 는 작은 칸용(그림만)
export function PhotoImage({ uri, style, accessibilityLabel, compact = false, failedText = '사진을 불러오지 못했어요.' }: {
  uri: string;
  style: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
  compact?: boolean;
  failedText?: string;
}) {
  // 주소가 새로 바뀌면(다시 불러오기) 다시 시도한다
  const [failedUri, setFailedUri] = useState<string | null>(null);
  if (failedUri === uri) {
    return (
      <View accessible accessibilityLabel={failedText} style={[style as StyleProp<ViewStyle>, styles.failed]}>
        <Ionicons name="image-outline" size={compact ? 24 : 32} color={colors.inkFaint} />
        {compact ? null : <Text style={styles.text}>{failedText}</Text>}
      </View>
    );
  }
  return <Image accessibilityLabel={accessibilityLabel} source={{ uri }} style={style} resizeMode="cover" onError={() => setFailedUri(uri)} />;
}

const styles = StyleSheet.create({
  failed: { alignItems: 'center', backgroundColor: colors.ivorySoft, gap: spacing.sm, justifyContent: 'center', padding: spacing.sm },
  text: { ...typography.label, color: colors.inkSoft, fontWeight: '400', textAlign: 'center' },
});
