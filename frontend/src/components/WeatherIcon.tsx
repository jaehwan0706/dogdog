import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme';
import type { PrecipitationType, SkyCondition } from '../types/recommendation';
import { conditionIcon, conditionIconColor } from '../utils/recommendation';

type Props = { sky: SkyCondition | null; precipitation: PrecipitationType | null; time?: string; size: number };

// Ionicons 는 한 글자에 색을 하나만 칠할 수 있어서, "구름 뒤 해"(partly-sunny-outline)는
// 해와 구름을 따로 겹쳐 그려 해만 노란색이 되게 한다. 그 밖의 아이콘은 그대로 한 색.
export function WeatherIcon({ sky, precipitation, time, size }: Props) {
  const icon = conditionIcon(sky, precipitation, time);
  if (icon !== 'partly-sunny-outline') {
    return <Ionicons name={icon} size={size} color={conditionIconColor(sky, precipitation, time)} />;
  }
  // 해(오른쪽 위) 뒤에 구름을 겹친다. cloud-outline 은 속이 빈 윤곽선이라 그것만으로는 해를 가리지
  // 못해서, 안을 채운 cloud(흰색)를 먼저 깔아 실제로 가리고 그 위에 cloud-outline 으로 테두리만 더한다.
  const sunSize = Math.round(size * 0.8);
  const cloudSize = Math.round(size * 0.85);
  const cloudPosition = { bottom: 0, left: 0 } as const;
  return (
    <View style={{ width: size, height: size }}>
      <Ionicons name="sunny-outline" size={sunSize} color={colors.sunny} style={[styles.sun, { top: 0, right: 0 }]} />
      <Ionicons name="cloud" size={cloudSize} color={colors.white} style={[styles.cloudFill, cloudPosition]} />
      <Ionicons name="cloud-outline" size={cloudSize} color={colors.inkSoft} style={[styles.cloudOutline, cloudPosition]} />
    </View>
  );
}

const styles = StyleSheet.create({
  sun: { position: 'absolute', zIndex: 0 },
  cloudFill: { position: 'absolute', zIndex: 1 },
  cloudOutline: { position: 'absolute', zIndex: 2 },
});
