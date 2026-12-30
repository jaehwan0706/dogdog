import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { authService } from '../../api/auth/authService';
import { userService } from '../../api/user/userService';
import { Screen } from '../../components/Screen';
import { APP_VERSION, CONTACT_EMAIL } from '../../constants/app';
import type { ProfileScreenProps } from '../../navigation/ProfileNavigator';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { useAuthSession } from '../../store/authStore';
import { useDogs } from '../../store/dogStore';
import { colors, radius, spacing, typography } from '../../theme';
import { confirmAction, notify } from '../../utils/dialog';

export function SettingsScreen({ navigation, showAdmin }: ProfileScreenProps<'SettingsHome'> & { showAdmin: boolean }) {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const session = useAuthSession();
  const { dogs } = useDogs();

  // 탈퇴 전에 지워지는 것과 남는 것을 알려 주고 확인받는다 (자세한 내용은 '계정 삭제 안내')
  const withdraw = () =>
    confirmAction({
      title: '정말 탈퇴할까요?',
      message: [
        '탈퇴하면 바로 삭제되고 되돌릴 수 없어요.',
        '· 계정 정보, 반려견 정보와 사진',
        '· 산책 기록, 건강 기록, 사진 핀, 즐겨찾는 장소',
        '',
        '작성한 글과 댓글은 "탈퇴회원" 이름으로 남아요. 지우고 싶다면 탈퇴 전에 직접 삭제해 주세요.',
      ].join('\n'),
      confirmText: '탈퇴하기',
      destructive: true,
      onConfirm: () => userService.withdraw().catch((e: Error) => notify('탈퇴하지 못했어요', e.message)),
    });

  const contact = () =>
    Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`[댕산책] 문의 (앱 ${APP_VERSION})`)}`)
      .catch(() => notify('메일 앱을 열지 못했어요', `${CONTACT_EMAIL} 로 문의해 주세요.`));

  return (
    <Screen title="설정">
      <View style={styles.group}>
        <SettingsRow icon="person-outline" title="내 프로필" badge="보호자" description={session?.user.nickname ? `${session.user.nickname} · 내 정보 관리` : '내 정보 관리'} featured onPress={() => navigation.navigate('ProfileHome', { section: 'account' })} />
        <SettingsRow icon="paw-outline" title="반려견 프로필" description={dogs?.length ? `${dogs.map(d => d.name).join(', ')} · 프로필 관리` : '반려견 추가 및 정보 관리'} featured separated onPress={() => navigation.navigate('ProfileHome', { section: 'dogs' })} />
      </View>

      {/* 관리자에게만 보인다. 운영할 때 바로 찾도록 프로필 바로 아래에 둔다 */}
      {showAdmin ? (
        <Pressable
          accessibilityHint="신고·사용자·상품·주문 관리"
          accessibilityLabel="운영 관리"
          accessibilityRole="button"
          onPress={() => navigation.navigate('AdminHome')}
          style={({ pressed }) => [styles.admin, pressed && styles.adminPressed]}
        >
          <Ionicons name="shield-checkmark" size={22} color={colors.white} />
          <View style={styles.copy}>
            <Text style={styles.adminTitle}>운영 관리</Text>
            <Text style={styles.adminDescription}>신고 · 사용자 · 상품 · 주문 관리</Text>
          </View>
          <Ionicons name="chevron-forward-outline" size={16} color={colors.white} />
        </Pressable>
      ) : null}

      <Section title="반려견">
        <SettingsRow icon="heart-outline" title="건강 관리" description="반려견 건강 캘린더 및 기록" onPress={() => navigation.navigate('DogHealth')} />
      </Section>

      <Section title="내 활동">
        <SettingsRow icon="calendar-clear-outline" title="산책 기록" onPress={() => rootNavigation.navigate('WalkHistory')} />
        <SettingsRow icon="images-outline" title="사진 핀" separated onPress={() => rootNavigation.navigate('PhotoPins')} />
        <SettingsRow icon="star-outline" title="즐겨찾는 장소" separated onPress={() => rootNavigation.navigate('FavoriteFacilities')} />
        <SettingsRow icon="document-text-outline" title="내가 쓴 글" separated onPress={() => navigation.navigate('MyPosts')} />
      </Section>

      <Section title="설정">
        <SettingsRow icon="notifications-outline" title="알림 설정" description="산책 시간 · 생일 · 댓글 · 참여 신청" onPress={() => navigation.navigate('WalkReminder')} />
        <SettingsRow icon="location-outline" title="위치정보 이용 동의" separated onPress={() => navigation.navigate('LocationSettings')} />
        <SettingsRow icon="ban-outline" title="차단한 사용자" separated onPress={() => navigation.navigate('BlockedUsers')} />
      </Section>

      <Section title="정보">
        <SettingsRow icon="document-outline" title="이용약관" onPress={() => navigation.navigate('LegalDocument', { doc: 'terms' })} />
        <SettingsRow icon="shield-outline" title="개인정보처리방침" separated onPress={() => navigation.navigate('LegalDocument', { doc: 'privacy' })} />
        <SettingsRow icon="map-outline" title="위치기반서비스 이용약관" separated onPress={() => navigation.navigate('LegalDocument', { doc: 'location-terms' })} />
        <SettingsRow icon="information-circle-outline" title="계정 삭제 안내" separated onPress={() => navigation.navigate('LegalDocument', { doc: 'account-deletion' })} />
        <SettingsRow icon="mail-outline" title="문의하기" description={CONTACT_EMAIL} separated onPress={contact} />
      </Section>

      <View style={styles.group}>
        <SettingsRow icon="log-out-outline" title="로그아웃" onPress={() => authService.logout()} />
      </View>
      <Pressable accessibilityRole="button" hitSlop={8} onPress={withdraw} style={({ pressed }) => [styles.withdraw, pressed && styles.withdrawPressed]}>
        <Text style={styles.withdrawText}>회원 탈퇴</Text>
      </Pressable>
      <Text style={styles.version}>댕산책 버전 {APP_VERSION}</Text>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

type SettingsRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  badge?: string;
  featured?: boolean;
  separated?: boolean;
  destructive?: boolean;
  onPress: () => void;
};

function SettingsRow({ icon, title, description, badge, featured, separated, destructive, onPress }: SettingsRowProps) {
  return (
    <Pressable
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, separated && styles.separated, pressed && styles.pressed]}
    >
      <View style={featured && styles.iconBadge}><Ionicons name={icon} size={featured ? 25 : 22} color={destructive ? colors.danger : featured ? colors.orange : colors.inkSoft} /></View>
      <View style={styles.copy}>
        <View style={styles.titleRow}><Text style={[styles.title, destructive && styles.danger]}>{title}</Text>{badge ? <Text style={styles.badge}>{badge}</Text> : null}</View>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <Ionicons name="chevron-forward-outline" size={16} color={colors.inkFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, marginBottom: spacing.xs },
  sectionTitle: { ...typography.label, color: colors.inkSoft, fontSize: 13, lineHeight: 18, paddingLeft: spacing.xs },
  group: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  separated: { borderTopColor: colors.line, borderTopWidth: 1 },
  pressed: { backgroundColor: colors.ivorySoft },
  copy: { flex: 1, gap: 2 },
  iconBadge: { alignItems: 'center', backgroundColor: colors.orangeSoft, borderRadius: radius.pill, width: 46, height: 46, justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: spacing.xs, rowGap: 3 },
  badge: { ...typography.caption, color: colors.orange, backgroundColor: colors.orangeSoft, borderRadius: radius.sm, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 3, fontWeight: '600' },
  title: { ...typography.body, color: colors.ink, fontWeight: '600' },
  description: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  danger: { color: colors.danger },
  admin: { alignItems: 'center', backgroundColor: colors.ink, borderRadius: radius.lg, flexDirection: 'row', gap: spacing.md, minHeight: 60, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  adminPressed: { opacity: 0.85 },
  adminTitle: { ...typography.body, color: colors.white, fontWeight: '700' },
  adminDescription: { ...typography.caption, color: colors.white, opacity: 0.8 },
  withdraw: { alignSelf: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  withdrawPressed: { opacity: 0.6 },
  withdrawText: { ...typography.label, color: colors.danger, fontSize: 13, lineHeight: 18, textDecorationLine: 'underline' },
  version: { ...typography.caption, color: colors.inkFaint, textAlign: 'center' },
});
