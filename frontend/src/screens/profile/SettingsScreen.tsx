import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { authService } from '../../api/auth/authService';
import { userService } from '../../api/user/userService';
import { Screen } from '../../components/Screen';
import type { ProfileScreenProps } from '../../navigation/ProfileNavigator';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { walkReminder } from '../../store/walkReminder';
import { useAuthSession } from '../../store/authStore';
import { useDogs } from '../../store/dogStore';
import { colors, radius, spacing, typography } from '../../theme';
import { confirmAction, notify } from '../../utils/dialog';

export function SettingsScreen({ navigation, showAdmin }: ProfileScreenProps<'SettingsHome'> & { showAdmin: boolean }) {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const session = useAuthSession();
  const { dogs } = useDogs();

  const withdraw = () =>
    confirmAction({
      title: '정말 탈퇴할까요?',
      message: '반려견·산책 기록·사진 핀이 모두 삭제되고 되돌릴 수 없어요. 작성한 글과 댓글은 "탈퇴회원" 이름으로 남아요.',
      confirmText: '탈퇴하기',
      destructive: true,
      onConfirm: () => userService.withdraw().catch((e: Error) => notify('탈퇴하지 못했어요', e.message)),
    });

  return (
    <Screen title="설정">
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>프로필 관리</Text>
        <View style={styles.group}>
          <SettingsRow icon="person-outline" title="내 프로필" badge="보호자" description={session?.user.nickname ? `${session.user.nickname} · 내 정보 관리` : '내 정보 관리'} featured onPress={() => navigation.navigate('ProfileHome', { section: 'account' })} />
          <SettingsRow icon="paw-outline" title="반려견 프로필" description={dogs?.length ? `${dogs.map(d => d.name).join(', ')} · 프로필 관리` : '반려견 추가 및 정보 관리'} featured separated onPress={() => navigation.navigate('ProfileHome', { section: 'dogs' })} />
        </View>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>활동 및 기록</Text>
        <View style={styles.group}>
          <SettingsRow icon="heart-outline" title="건강 관리" description="반려견 건강 캘린더 및 기록" onPress={() => navigation.navigate('DogHealth')} />
          <SettingsRow icon="calendar-clear-outline" title="산책 기록" separated onPress={() => rootNavigation.navigate('WalkHistory')} />
          <SettingsRow icon="images-outline" title="사진 핀" separated onPress={() => rootNavigation.navigate('PhotoPins')} />
          <SettingsRow icon="star-outline" title="즐겨찾는 장소" separated onPress={() => rootNavigation.navigate('FavoriteFacilities')} />
          <SettingsRow icon="document-text-outline" title="내가 쓴 글" separated onPress={() => navigation.navigate('MyPosts')} />
          {walkReminder.supported ? <SettingsRow icon="notifications-outline" title="알림 설정" separated onPress={() => navigation.navigate('WalkReminder')} /> : null}
        </View>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>계정</Text>
        <View style={styles.group}>
          <SettingsRow icon="ban-outline" title="차단한 사용자" onPress={() => navigation.navigate('BlockedUsers')} />
          <SettingsRow icon="location-outline" title="위치정보 이용 동의" separated onPress={() => navigation.navigate('LocationSettings')} />
          <SettingsRow icon="log-out-outline" title="로그아웃" separated onPress={() => authService.logout()} />
          <SettingsRow icon="trash-outline" title="회원 탈퇴" separated destructive onPress={withdraw} />
        </View>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>정보</Text>
        <View style={styles.group}>
          <SettingsRow icon="shield-outline" title="개인정보처리방침" onPress={() => navigation.navigate('LegalDocument', { doc: 'privacy' })} />
          <SettingsRow icon="information-circle-outline" title="계정 삭제 안내" separated onPress={() => navigation.navigate('LegalDocument', { doc: 'account-deletion' })} />
        </View>
      </View>

      {showAdmin ? (
        <View style={styles.group}>
          <SettingsRow icon="shield-checkmark-outline" title="관리자" onPress={() => navigation.navigate('AdminHome')} />
        </View>
      ) : null}
    </Screen>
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
});
