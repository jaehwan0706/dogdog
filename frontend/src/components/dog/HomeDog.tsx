import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';

// Crop the extra transparent margins so all three poses fill the same space.
const poseSheet = { source: require('../../../assets/home-dog-poses.png'), width: 1774, height: 887 };
const idleSheet = { source: require('../../../assets/home-dog-idle.png'), width: 1254, height: 1254 };

const poses = {
  idle: { sheet: idleSheet, x: 124, y: 57, width: 1026, height: 1109 },
  happy: { sheet: poseSheet, x: 948, y: 85, width: 826, height: 731 },
  resting: { sheet: poseSheet, x: 72, y: 132, width: 776, height: 680 },
};

type HomeDogProps = {
  mood: keyof typeof poses;
  active: boolean;
  size?: number;
};

export function HomeDog({ mood, active, size = 80 }: HomeDogProps) {
  const sceneWidth = size;
  const sceneHeight = Math.round(size * 0.9);
  const [progress] = useState(() => new Animated.Value(0));
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let mounted = true;
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    }).catch(() => {});

    return () => {
      mounted = false;
      listener?.remove();
    };
  }, []);

  useEffect(() => {
    progress.setValue(0);
    if (!active || reduceMotion || mood === 'idle') return;

    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: mood === 'happy' ? 1100 : 1400,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [active, mood, progress, reduceMotion]);

  const resting = mood === 'resting';
  const crop = poses[mood];
  const scale = Math.min((sceneWidth - 2) / crop.width, (sceneHeight - 6) / crop.height);
  const translateY = progress.interpolate({
    inputRange: [0, 0.22, 0.42, 0.64, 0.82, 1],
    outputRange: resting ? [0, 1.5, 2, 1, 0.5, 0] : [0, -5, 0, -3, 0, 0],
  });
  const rotate = progress.interpolate({
    inputRange: [0, 0.22, 0.42, 0.64, 0.82, 1],
    outputRange: resting ? ['0deg', '0deg', '-2deg', '-1deg', '0deg', '0deg'] : ['0deg', '-4deg', '2deg', '-3deg', '1deg', '0deg'],
  });

  return (
    <View style={[styles.scene, { width: sceneWidth, height: sceneHeight }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Animated.View style={[styles.crop, { width: crop.width * scale, height: crop.height * scale, transform: [{ translateY }, { rotate }] }]}>
        <Image
          source={crop.sheet.source}
          resizeMode="stretch"
          style={[styles.image, { width: crop.sheet.width * scale, height: crop.sheet.height * scale, left: -crop.x * scale, top: -crop.y * scale }]}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { alignItems: 'center', justifyContent: 'center' },
  crop: { overflow: 'hidden' },
  image: { position: 'absolute' },
});
