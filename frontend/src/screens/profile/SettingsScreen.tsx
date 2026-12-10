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
import { colors, radius, spacing, typography } from '../../theme';
import { confirmAction, notify } from '../../utils/dialog';

export function SettingsScreen({ navigation, showAdmin }: ProfileScreenProps<'SettingsHome'> & { showAdmin: boolean }) {
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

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
      <View style={styles.group}>
        <SettingsRow
          icon="person-circle-outline"
          title="프로필"
          description="내 프로필과 반려견 관리"
          onPress={() => navigation.navigate('ProfileHome', { section: 'account' })}
        />
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>내 활동</Text>
        <View style={styles.group}>
          <SettingsRow icon="calendar-clear-outline" title="산책 기록" onPress={() => rootNavigation.navigate('WalkHistory')} />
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
  separated?: boolean;
  destructive?: boolean;
  onPress: () => void;
};

function SettingsRow({ icon, title, description, separated, destructive, onPress }: SettingsRowProps) {
  return (
    <Pressable
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, separated && styles.separated, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={21} color={destructive ? colors.danger : colors.inkSoft} />
      <View style={styles.copy}>
        <Text style={[styles.title, destructive && styles.danger]}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <Ionicons name="chevron-forward-outline" size={16} color={colors.inkFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionTitle: { ...typography.label, color: colors.inkSoft, fontSize: 13, lineHeight: 18, paddingLeft: spacing.xs },
  group: { backgroundColor: colors.white, borderColor: colors.line, borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.md, minHeight: 52, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  separated: { borderTopColor: colors.line, borderTopWidth: 1 },
  pressed: { backgroundColor: colors.ivorySoft },
  copy: { flex: 1, gap: 2 },
  title: { ...typography.body, color: colors.ink, fontWeight: '600' },
  description: { ...typography.label, color: colors.inkSoft, fontWeight: '400' },
  danger: { color: colors.danger },
});
