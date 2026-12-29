import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { adminService } from '../../api/admin/adminService';
import { AppCard } from '../../components/AppCard';
import { FilterChips } from '../../components/FilterChips';
import { LoadState } from '../../components/LoadState';
import { Screen } from '../../components/Screen';
import { useAsyncData } from '../../hooks/useAsyncData';
import type { ProfileScreenProps } from '../../navigation/ProfileNavigator';
import { colors, radius, spacing, typography } from '../../theme';

const periods = [
  { value: '7', label: '7일' },
  { value: '30', label: '30일' },
  { value: '90', label: '90일' },
];

const formatDate = (value: string) => value.slice(0, 10).replaceAll('-', '.');

// 새로 가입한 회원이 어디까지 이용했는지와 앱에서 난 오류. 숫자만 보여주고 회원을 특정하지 않는다
export function AdminInsightsScreen({ navigation }: ProfileScreenProps<'AdminInsights'>) {
  const [days, setDays] = useState<string | undefined>('30');
  const usage = useAsyncData(() => adminService.getUsage(Number(days)), [days]);
  const errors = useAsyncData(() => adminService.getClientErrors(), []);
  const data = usage.data;
  const active = data ? data.signups - data.withdrawn : 0;

  return (
    <Screen title="사용 현황" onBack={navigation.goBack}>
      <FilterChips options={periods} value={days} onChange={setDays} />
      {data && !usage.error && !usage.loading ? (
        <AppCard>
          <View style={styles.list}>
            <Text accessibilityRole="header" style={styles.heading}>최근 {data.days}일 가입 {data.signups}명</Text>
            {data.withdrawn > 0 && <Text style={styles.meta}>탈퇴한 {data.withdrawn}명은 아래 숫자에서 뺐어요.</Text>}
            <Step label="반려견 등록" count={data.dogRegistered} total={active} />
            <Step label="첫 산책 완료" count={data.walkCompleted} total={active} />
            <Step label="7~13일 뒤 재방문" count={data.returned} total={data.returnEligible} />
            <Text style={styles.meta}>
              {data.visitTrackedFrom
                ? `재방문은 가입 후 14일이 지난 회원만 세요. 방문 기록은 ${formatDate(data.visitTrackedFrom)}부터 있어요.`
                : '재방문은 방문 기록이 쌓이면 볼 수 있어요.'}
            </Text>
          </View>
        </AppCard>
      ) : <LoadState loading={usage.loading} error={usage.error} onRetry={usage.reload} />}

      <Text accessibilityRole="header" style={styles.section}>앱 오류</Text>
      {errors.data && errors.data.length > 0 && !errors.error
        ? errors.data.map((error) => (
            <AppCard key={error.id}>
              <View style={styles.list}>
                <Text numberOfLines={3} style={styles.heading}>{error.message}</Text>
                <Text style={styles.meta}>
                  {error.fatal ? '앱이 멈춤 · ' : ''}{error.occurrences}번 · {error.platform} {error.appVersion}{error.screen ? ` · ${error.screen}` : ''} · 마지막 {formatDate(error.lastSeenAt)}
                </Text>
                {error.stack ? <Text numberOfLines={4} style={styles.stack}>{error.stack}</Text> : null}
              </View>
            </AppCard>
          ))
        : <LoadState loading={errors.loading} error={errors.error} empty emptyText="모인 오류가 없어요" onRetry={errors.reload} />}
    </Screen>
  );
}

function Step({ label, count, total }: { label: string; count: number; total: number }) {
  // 대상이 없으면 0% 가 아니라 '아직 없음'. 0% 로 적으면 아무도 안 한 것처럼 읽힌다
  const percent = total > 0 ? Math.round((count / total) * 100) : null;
  return (
    <View style={styles.step} accessible accessibilityLabel={percent === null ? `${label}, 대상 회원 없음` : `${label}, ${total}명 중 ${count}명, ${percent}퍼센트`}>
      <View style={styles.stepRow}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.label}>{percent === null ? '대상 없음' : `${count}/${total}명 · ${percent}%`}</Text>
      </View>
      <View style={styles.track}><View style={[styles.bar, { width: `${percent ?? 0}%` }]} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  heading: { ...typography.heading, color: colors.ink },
  section: { ...typography.heading, color: colors.ink, marginTop: spacing.md },
  meta: { ...typography.caption, color: colors.inkSoft },
  label: { ...typography.label, color: colors.ink },
  stack: { ...typography.caption, color: colors.inkSoft },
  step: { gap: spacing.xs },
  stepRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, justifyContent: 'space-between' },
  track: { backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 8, overflow: 'hidden' },
  bar: { backgroundColor: colors.orange, borderRadius: radius.pill, height: 8 },
});
