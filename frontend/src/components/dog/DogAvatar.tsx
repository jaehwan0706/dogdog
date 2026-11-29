import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { dogStore } from '../../store/dogStore';
import { colors, radius } from '../../theme';
import type { Dog } from '../../types/dog';

type DogAvatarProps = {
  dog?: Pick<Dog, 'id' | 'profileImageUrl'>;
  previewUri?: string;
  size: number;
  iconSize: number;
};

export function DogAvatar({ dog, previewUri, size, iconSize }: DogAvatarProps) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const uri = previewUri ?? dog?.profileImageUrl;

  const onImageError = () => {
    if (!uri) return;
    setFailedUri(uri);
    const expires = uri.match(/\/files\/dog-profiles\/[^?]+\?expires=(\d+)&signature=/)?.[1];
    if (dog && !previewUri && expires && Date.now() >= Number(expires) * 1000) {
      void dogStore.refreshPhoto(dog.id, uri).catch(() => {});
    }
  };

  return (
    <View style={[styles.avatar, { width: size, height: size }]}>
      <Ionicons name="heart-outline" size={iconSize} color={colors.inkSoft} />
      {uri && uri !== failedUri ? <Image source={{ uri }} style={styles.image} resizeMode="cover" onError={onImageError} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, justifyContent: 'center', overflow: 'hidden' },
  image: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
});
