import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppCard } from '../../components/AppCard';
import { Screen } from '../../components/Screen';
import type { ProfileScreenProps } from '../../navigation/ProfileNavigator';
import { colors, radius, spacing, typography } from '../../theme';

const menus: { icon: keyof typeof MaterialCommunityIcons.glyphMap; title: string; body: string; screen: 'AdminInsights' | 'AdminReports' | 'AdminUsers' | 'AdminProducts' }[] = [
  { icon: 'chart-box-outline', title: '사용 현황', body: '가입 뒤 어디까지 이용하는지와 앱 오류를 봐요', screen: 'AdminInsights' },
  { icon: 'alarm-light-outline', title: '신고·게시글 관리', body: '신고를 검토하고 전체 게시글을 숨기거나 삭제해요', screen: 'AdminReports' },
  { icon: 'account-multiple-outline', title: '회원 관리', body: '회원을 검색하고 이용정지·해제해요', screen: 'AdminUsers' },
  { icon: 'package-variant', title: '상품 관리', body: '마켓 상품의 사진과 쿠팡 링크를 등록·수정해요', screen: 'AdminProducts' },
];

// 마이페이지에서 ADMIN 계정에만 보이는 관리자 메뉴. 실제 권한 검사는 서버(/admin/**)가 한다.
export function AdminHomeScreen({ navigation }: ProfileScreenProps<'AdminHome'>) {
  return (
    <Screen title="관리자" subtitle="댕산책 운영 도구" onBack={navigation.goBack}>
      {menus.map((menu) => (
        <Pressable key={menu.screen} accessibilityRole="button" onPress={() => navigation.navigate(menu.screen)}>
          <AppCard>
            <View style={styles.row}>
              <View style={styles.icon}><MaterialCommunityIcons name={menu.icon} size={22} color={colors.inkSoft} /></View>
              <View style={styles.flex}>
                <Text style={styles.title}>{menu.title}</Text>
                <Text style={styles.body}>{menu.body}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={21} color={colors.inkFaint} />
            </View>
          </AppCard>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  icon: { alignItems: 'center', backgroundColor: colors.ivorySoft, borderRadius: radius.md, height: 44, justifyContent: 'center', width: 44 },
  flex: { flex: 1 },
  title: { color: colors.ink, ...typography.heading },
  body: { color: colors.inkSoft, marginTop: 2, ...typography.caption },
});
