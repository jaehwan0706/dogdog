import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { DogAvatar } from '../../components/dog/DogAvatar';
import { Screen } from '../../components/Screen';
import { SwitchAccountButton } from '../../components/SwitchAccountButton';
import { colors, spacing, typography } from '../../theme';
import type { Dog } from '../../types/dog';
import { DogForm } from './DogForm';

// 서버 DogService의 계정별 등록 한도와 동일하게 온보딩에서도 10마리까지 등록한다.
const MAX_DOGS_PER_USER = 10;

type DogOnboardingProps = {
  dogs: Dog[];
  continuesToNickname: boolean;
  onComplete: () => void;
};

export function DogOnboardingScreen({ dogs, continuesToNickname, onComplete }: DogOnboardingProps) {
  // 이미 등록한 반려견이 있는 상태로 가입을 재개하면 목록을 먼저 보여 준다.
  const [entry, setEntry] = useState<number | null>(() => dogs.length === 0 ? 0 : null);
  const hasRegistered = dogs.length > 0;
  const canAdd = dogs.length < MAX_DOGS_PER_USER;
  const showingForm = entry !== null && canAdd;
  const nextLabel = continuesToNickname ? '다음' : '시작하기';
  const addNext = () => setEntry(current => (current ?? 0) + 1);

  return (
    <Screen
      key={entry ?? 'review'}
      title={showingForm ? (hasRegistered ? '반려견을 더 소개해주세요' : '반려견을 소개해주세요') : '반려견 등록을 마칠까요?'}
      subtitle={showingForm ? '함께 산책할 반려견이 더 있다면 한 마리씩 추가할 수 있어요.' : '등록한 반려견과 함께 시작하거나 다른 반려견을 더 등록할 수 있어요.'}
    >
      {hasRegistered ? (
        <AppCard style={styles.registeredCard}>
          <Text accessibilityRole="header" style={styles.registeredTitle}>등록한 반려견 {dogs.length}마리</Text>
          <View style={styles.dogList}>
            {dogs.map(dog => (
              <View key={dog.id} style={styles.dogChip}>
                <DogAvatar dog={dog} size={32} iconSize={16} />
                <Text numberOfLines={1} style={styles.dogName}>{dog.name}</Text>
              </View>
            ))}
          </View>
        </AppCard>
      ) : null}
      {showingForm ? (
        <DogForm
          key={entry}
          submitLabel={`등록하고 ${nextLabel}`}
          onSaved={onComplete}
          additionalSubmit={dogs.length + 1 < MAX_DOGS_PER_USER ? { label: '등록하고 한 마리 더 추가', onSaved: addNext } : undefined}
          skip={hasRegistered ? { label: `추가 등록 없이 ${nextLabel}`, onPress: onComplete } : undefined}
        />
      ) : (
        <View style={styles.actions}>
          <AppButton label={nextLabel} onPress={onComplete} />
          {canAdd ? <AppButton icon="add-outline" label="반려견 더 등록하기" variant="outline" onPress={addNext} /> : null}
        </View>
      )}
      <SwitchAccountButton />
    </Screen>
  );
}

const styles = StyleSheet.create({
  registeredCard: { gap: spacing.sm },
  registeredTitle: { ...typography.label, color: colors.inkSoft, fontSize: 13 },
  dogList: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  dogChip: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, maxWidth: '100%' },
  dogName: { ...typography.body, color: colors.ink, fontWeight: '600', flexShrink: 1 },
  actions: { gap: spacing.sm },
});
