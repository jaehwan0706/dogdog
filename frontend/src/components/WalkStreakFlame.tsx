import { Image, StyleSheet, View } from 'react-native';

const sheet = { source: require('../../assets/walk-streak-flames.png'), width: 2172, height: 724 };
const idleFlame = { x: 119, y: 257, width: 208, height: 251 };
const flames = [
  { days: 14, x: 1745, y: 157, width: 350, height: 369 },
  { days: 7, x: 1392, y: 159, width: 310, height: 366 },
  { days: 3, x: 1040, y: 186, width: 286, height: 334 },
  { days: 2, x: 704, y: 197, width: 272, height: 319 },
  { days: 1, x: 422, y: 249, width: 208, height: 258 },
];
const iconSize = 26;
// 같은 배율로 보여줘 연속 일수가 늘수록 불꽃 크기도 커진다.
const scale = iconSize / flames[0].height;

export function WalkStreakFlame({ days }: { days: number }) {
  const flame = flames.find(({ days: minimum }) => days >= minimum) ?? idleFlame;

  return (
    <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <View style={[styles.frame, { width: flame.width * scale, height: flame.height * scale }]}>
        <Image
          source={sheet.source}
          resizeMode="stretch"
          style={[styles.sheet, { width: sheet.width * scale, height: sheet.height * scale, left: -flame.x * scale, top: -flame.y * scale }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', height: iconSize, justifyContent: 'center', width: iconSize },
  frame: { overflow: 'hidden' },
  sheet: { position: 'absolute' },
});
