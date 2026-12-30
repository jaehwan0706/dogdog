import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { regionService } from '../../api/region/regionService';
import { AppButton } from '../../components/AppButton';
import { LoadState } from '../../components/LoadState';
import { Screen } from '../../components/Screen';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useMyRegion } from '../../hooks/useMyRegion';
import type { CommunityScreenProps } from '../../navigation/CommunityNavigator';
import { colors, radius, spacing, typography } from '../../theme';
import { REGION_RADIUS_PRESETS_KM, type RegionOption } from '../../types/community';

// 동네 설정: 현재 위치로 인증하거나, 시/도 → 시/군/구 → 동 순서로 직접 고른다
export function RegionPickerScreen({ navigation }: CommunityScreenProps<'RegionPicker'>) {
  const myRegion = useMyRegion();
  const [sido, setSido] = useState<string | null>(null);
  const [sigungu, setSigungu] = useState<string | null>(null);
  const options = useAsyncData(() => regionService.getRegionOptions(sido ?? undefined, sigungu ?? undefined), [sido, sigungu]);

  const fromLocation = async () => {
    if (await myRegion.setFromCurrentLocation() === 'done') navigation.goBack();
  };

  const select = async (item: RegionOption) => {
    if (!sido) setSido(item.name);
    else if (!sigungu) setSigungu(item.name);
    else if (await myRegion.setByCode(item.code)) navigation.goBack();
  };

  const stepBack = () => {
    if (sigungu) setSigungu(null);
    else if (sido) setSido(null);
    else navigation.goBack();
  };

  const current = myRegion.region
    ? `${myRegion.region.sigungu} ${myRegion.region.dong}${myRegion.verified ? '' : ' (직접 선택)'}`
    : undefined;
  const step = !sido ? '시/도를 골라 주세요' : !sigungu ? '시/군/구를 골라 주세요' : '동네를 골라 주세요';

  return (
    <Screen title="동네 설정" subtitle={current ? `지금 내 동네: ${current}` : undefined} onBack={stepBack}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>현재 위치로 인증</Text>
        <Text style={styles.cardText}>지금 있는 곳의 동네로 설정해요. 위치 좌표는 저장하지 않아요.</Text>
        <AppButton icon="navigate-outline" disabled={myRegion.setting} label={myRegion.setting ? '동네 확인 중…' : '현재 위치로 설정'} onPress={fromLocation} />
      </View>
      {myRegion.settingError ? <Text style={styles.error}>{myRegion.settingError}</Text> : null}

      {myRegion.region ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>동네 범위</Text>
          <Text style={styles.cardText}>당근마켓처럼, 설정한 거리 안의 다른 동네 글도 함께 볼 수 있어요.</Text>
          <View style={styles.radiusRow}>
            {REGION_RADIUS_PRESETS_KM.map((km) => {
              const active = myRegion.radiusKm === km;
              return (
                <Pressable
                  key={km}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`반경 ${km}km`}
                  disabled={myRegion.radiusSaving}
                  onPress={() => { void myRegion.setRadius(km); }}
                  style={({ pressed }) => [styles.radiusChip, active && styles.radiusChipActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.radiusChipText, active && styles.radiusChipTextActive]}>{km}km</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>직접 선택 · {step}</Text>
        {sido ? (
          <Pressable accessibilityRole="button" accessibilityLabel="이전 단계로" onPress={stepBack} style={styles.crumb}>
            <Ionicons name="chevron-back" size={16} color={colors.orange} />
            <Text style={styles.crumbText}>{[sido, sigungu].filter(Boolean).join(' › ')}</Text>
          </Pressable>
        ) : null}
        {options.loading || options.error ? (
          <LoadState loading={options.loading} error={options.error} onRetry={options.reload} />
        ) : (
          <View style={styles.group}>
            {(options.data?.items ?? []).map((item, i) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.name}
                disabled={myRegion.setting}
                key={item.code + item.name}
                onPress={() => { void select(item); }}
                style={({ pressed }) => [styles.row, i > 0 && styles.separated, pressed && styles.pressed]}
              >
                <Text style={styles.rowText}>{item.name}</Text>
                <Ionicons name={sigungu ? 'checkmark-circle-outline' : 'chevron-forward-outline'} size={18} color={colors.inkFaint} />
              </Pressable>
            ))}
          </View>
        )}
        <Text style={styles.note}>직접 고른 동네는 위치 인증 없이 설정돼요. 이미 쓴 글의 동네는 바뀌지 않아요.</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, gap: spacing.sm, padding: spacing.lg },
  cardTitle: { ...typography.body, color: colors.ink, fontWeight: '700' },
  cardText: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  radiusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  radiusChip: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.pill, borderWidth: 1, minHeight: 40, paddingHorizontal: spacing.md },
  radiusChipActive: { backgroundColor: colors.orange, borderColor: colors.orange },
  radiusChipText: { ...typography.label, color: colors.inkSoft, fontWeight: '700' },
  radiusChipTextActive: { color: colors.white },
  error: { ...typography.label, color: colors.danger },
  section: { gap: spacing.sm },
  sectionTitle: { ...typography.label, color: colors.inkSoft, fontSize: 13, lineHeight: 18, paddingLeft: spacing.xs },
  crumb: { alignItems: 'center', alignSelf: 'flex-start', flexDirection: 'row', gap: 2, minHeight: 32 },
  crumbText: { ...typography.label, color: colors.orange, fontWeight: '600' },
  group: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  row: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 50, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  separated: { borderTopColor: colors.line, borderTopWidth: 1 },
  pressed: { backgroundColor: colors.ivorySoft },
  rowText: { ...typography.body, color: colors.ink },
  note: { ...typography.caption, color: colors.inkSoft, paddingHorizontal: spacing.xs },
});
