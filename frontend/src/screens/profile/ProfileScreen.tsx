import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppCard } from '../../components/AppCard';
import { Screen } from '../../components/Screen';
import { DogAvatar } from '../../components/dog/DogAvatar';
import { LoadState } from '../../components/shop/ShopParts';
import type { useAsyncData } from '../../hooks/useAsyncData';
import type { ProfileScreenProps } from '../../navigation/ProfileNavigator';
import { useAuthSession } from '../../store/authStore';
import { useDogs } from '../../store/dogStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { User } from '../../types/auth';
import { dogSummary } from '../../utils/format';

const providerLabel = { LOCAL: '이메일', KAKAO: '카카오', GOOGLE: 'Google', NAVER: '네이버', APPLE: 'Apple' } as const;

const sections = [
  { key: 'account', label: '내 프로필' },
  { key: 'dogs', label: '반려견' },
] as const;

type ProfileProps = ProfileScreenProps<'ProfileHome'> & {
  me: Pick<ReturnType<typeof useAsyncData<User>>, 'data' | 'loading' | 'error' | 'reload'>;
};

export function ProfileScreen({ navigation, route, me }: ProfileProps) {
  const session = useAuthSession();
  const { dogs } = useDogs();
  const section = route.params?.section ?? 'account';

  return (
    <Screen title="프로필" onBack={navigation.goBack}>
      <View accessibilityRole="tablist" style={styles.switcher}>
        {sections.map(({ key, label }) => {
          const selected = section === key;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => navigation.setParams({ section: key })}
              style={[styles.segment, selected && styles.segmentSelected]}
            >
              <Text style={[styles.segmentLabel, selected && styles.segmentLabelSelected]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {section === 'account' ? (
        me.data ? (
          <Pressable accessibilityLabel="닉네임 변경" accessibilityRole="button" onPress={() => navigation.navigate('NicknameEdit')} style={({ pressed }) => pressed && styles.pressed}>
            <AppCard>
              <View style={styles.profileRow}>
                <View style={styles.avatar}><Ionicons name="person-outline" size={24} color={colors.inkSoft} /></View>
                <View style={styles.copy}>
                  {/* 닉네임을 바꾸면 세션이 바로 바뀌므로 세션 값을 먼저 보여준다 */}
                  <Text style={styles.name}>{session?.user.nickname ?? me.data.nickname}</Text>
                  <Text style={styles.meta}>{me.data.email}</Text>
                  <Text style={styles.meta}>{providerLabel[me.data.provider]} 로그인</Text>
                </View>
                <Ionicons name="create-outline" size={21} color={colors.inkSoft} />
              </View>
            </AppCard>
          </Pressable>
        ) : (
          <AppCard><LoadState loading={me.loading} error={me.error} onRetry={me.reload} /></AppCard>
        )
      ) : (
        <>
          <View style={styles.sectionRow}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>등록한 반려견</Text>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate('DogEdit', {})} style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
              <Ionicons name="add-outline" size={17} color={colors.orange} />
              <Text style={styles.addLabel}>반려견 추가</Text>
            </Pressable>
          </View>
          {(dogs ?? []).map((dog) => (
            <Pressable key={dog.id} accessibilityRole="button" accessibilityLabel={`${dog.name} 프로필 수정`} onPress={() => navigation.navigate('DogEdit', { dogId: dog.id })} style={({ pressed }) => pressed && styles.pressed}>
              <AppCard>
                <View style={styles.profileRow}>
                  <DogAvatar dog={dog} size={52} iconSize={24} />
                  <View style={styles.copy}>
                    <Text style={styles.name}>{dog.name}</Text>
                    <Text style={styles.meta}>{dogSummary(dog)}</Text>
                  </View>
                  <Ionicons name="create-outline" size={21} color={colors.inkSoft} />
                </View>
              </AppCard>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  switcher: { backgroundColor: colors.ivorySoft, borderRadius: radius.md, flexDirection: 'row', gap: spacing.xs, padding: spacing.xs },
  segment: { alignItems: 'center', borderRadius: radius.sm, flex: 1, justifyContent: 'center', minHeight: 44, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  segmentSelected: { backgroundColor: colors.white },
  segmentLabel: { ...typography.body, color: colors.inkSoft, fontWeight: '600', textAlign: 'center' },
  segmentLabelSelected: { color: colors.orange, fontWeight: '700' },
  profileRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  avatar: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.pill, height: 52, justifyContent: 'center', overflow: 'hidden', width: 52 },
  copy: { flex: 1, gap: 2 },
  name: { ...typography.heading, color: colors.ink },
  meta: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  sectionRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  sectionTitle: { ...typography.heading, color: colors.ink, flexShrink: 1 },
  add: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs, minHeight: 44, paddingHorizontal: spacing.xs },
  addLabel: { ...typography.label, color: colors.orange },
  pressed: { opacity: 0.75 },
});
