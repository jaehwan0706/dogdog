import { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';
import { Screen } from '../../components/Screen';
import type { ProfileScreenProps } from '../../navigation/ProfileNavigator';
import { locationConsentStore, useLocationConsent } from '../../store/locationConsentStore';
import { colors, spacing, typography } from '../../theme';
import { confirmAction, notify } from '../../utils/dialog';

// 위치정보 이용 동의 상태 확인·동의·철회, 기기 위치 권한 화면으로 이동
export function LocationSettingsScreen({ navigation }: ProfileScreenProps<'LocationSettings'>) {
  const { status } = useLocationConsent();
  const [loadError, setLoadError] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const load = () => {
    setLoadError(false);
    locationConsentStore.load().catch(() => setLoadError(true));
  };
  useEffect(load, []);

  const withdraw = () =>
    confirmAction({
      title: '위치정보 동의를 철회할까요?',
      message: '아래 정보가 바로 삭제되고 되돌릴 수 없어요.\n\n• 저장된 산책 경로\n• 진행 중인 산책\n• 사진 핀과 사진 전체\n\n끝난 산책의 날짜·거리·시간은 남아요. 다시 동의하기 전까지 산책 기록과 내 위치를 쓸 수 없어요.',
      confirmText: '철회하고 삭제',
      destructive: true,
      onConfirm: async () => {
        setWithdrawing(true);
        try {
          await locationConsentStore.withdraw();
          notify('위치정보 동의를 철회했어요', '저장된 산책 경로와 사진 핀을 삭제했어요.');
        } catch (e) {
          notify('철회하지 못했어요', e instanceof Error ? e.message : undefined);
        } finally {
          setWithdrawing(false);
        }
      },
    });

  const label = loadError ? '확인하지 못했어요' : status === 'agreed' ? '동의함' : status === 'notAgreed' ? '동의하지 않음' : '확인 중…';

  return (
    <Screen title="위치정보 이용 동의" onBack={navigation.goBack}>
      <AppCard>
        <View style={styles.card}>
          <Text style={styles.status}>{label}</Text>
          <Text style={styles.body}>이 계정에만 적용돼요. 동의해야 산책 기록, 내 위치, 사진 핀, 주변 안내를 쓸 수 있어요.</Text>
        </View>
      </AppCard>
      <AppButton label="위치기반서비스 이용약관" variant="ghost" onPress={() => navigation.navigate('LegalDocument', { doc: 'location-terms' })} />
      <AppButton label="개인위치정보 수집·이용 동의" variant="ghost" onPress={() => navigation.navigate('LegalDocument', { doc: 'location-consent' })} />
      {Platform.OS !== 'web' ? <AppButton label="기기 설정에서 위치 권한 바꾸기" variant="secondary" onPress={() => Linking.openSettings()} /> : null}
      {loadError ? <AppButton label="다시 시도" variant="secondary" onPress={load} /> : null}
      {status === 'notAgreed' ? <AppButton label="동의하기" onPress={() => locationConsentStore.require()} /> : null}
      {status === 'agreed' ? <AppButton label={withdrawing ? '철회하는 중…' : '위치정보 이용 동의 철회'} variant="ghost" disabled={withdrawing} onPress={withdraw} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  status: { ...typography.heading, color: colors.ink },
  body: { ...typography.body, color: colors.inkSoft },
});
