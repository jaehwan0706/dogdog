import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { userService } from '../api/user/userService';
import { useAsyncData } from '../hooks/useAsyncData';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { SettingsScreen } from '../screens/profile/SettingsScreen';
import { DogEditScreen } from '../screens/profile/DogEditScreen';
import { DogHealthScreen } from '../screens/profile/DogHealthScreen';
import { MyPostsScreen } from '../screens/profile/MyPostsScreen';
import { BlockedUsersScreen } from '../screens/profile/BlockedUsersScreen';
import { NicknameEditScreen } from '../screens/profile/NicknameEditScreen';
import { AdminHomeScreen } from '../screens/admin/AdminHomeScreen';
import { AdminInsightsScreen } from '../screens/admin/AdminInsightsScreen';
import { AdminReportsScreen } from '../screens/admin/AdminReportsScreen';
import { AdminUsersScreen } from '../screens/admin/AdminUsersScreen';
import { AdminProductsScreen } from '../screens/admin/AdminProductsScreen';
import { AdminProductEditScreen } from '../screens/admin/AdminProductEditScreen';
import { AdminOrdersScreen } from '../screens/admin/AdminOrdersScreen';
import { LocationSettingsScreen } from '../screens/profile/LocationSettingsScreen';
import { WalkReminderScreen } from '../screens/profile/WalkReminderScreen';
import { LegalDocumentScreen } from '../screens/legal/LegalDocumentScreen';
import type { LegalDocId } from '../legal';

// 설정 탭 내부 이동: 프로필, 반려견 관리, 활동과 계정 설정
export type ProfileStackParamList = {
  SettingsHome: undefined;
  ProfileHome: { section: 'account' | 'dogs' } | undefined;
  DogEdit: { dogId?: number; fromHome?: boolean }; // dogId 가 없으면 새로 추가. fromHome: 저장·뒤로가기 후 홈으로
  DogHealth: { dogId?: number; fromHome?: boolean } | undefined;
  MyPosts: undefined;
  BlockedUsers: undefined;
  NicknameEdit: undefined;
  AdminHome: undefined;
  AdminInsights: undefined;
  AdminReports: undefined;
  AdminUsers: undefined;
  AdminProducts: undefined;
  AdminProductEdit: { productId?: number }; // 없으면 새로 등록
  AdminOrders: undefined;
  LocationSettings: undefined;
  WalkReminder: undefined;
  LegalDocument: { doc: LegalDocId }; // 이용약관, 개인정보처리방침, 계정 삭제 안내
};

export type ProfileScreenProps<Name extends keyof ProfileStackParamList> = NativeStackScreenProps<ProfileStackParamList, Name>;

const Stack = createNativeStackNavigator<ProfileStackParamList>();

export function ProfileNavigator() {
  const me = useAsyncData(userService.getMe, []);

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SettingsHome">
        {(props) => <SettingsScreen {...props} showAdmin={me.data?.role === 'ADMIN'} />}
      </Stack.Screen>
      <Stack.Screen name="ProfileHome">
        {(props) => <ProfileScreen {...props} me={me} />}
      </Stack.Screen>
      <Stack.Screen name="DogEdit" component={DogEditScreen} />
      <Stack.Screen name="DogHealth" component={DogHealthScreen} />
      <Stack.Screen name="MyPosts" component={MyPostsScreen} />
      <Stack.Screen name="BlockedUsers" component={BlockedUsersScreen} />
      <Stack.Screen name="NicknameEdit" component={NicknameEditScreen} />
      <Stack.Screen name="AdminHome" component={AdminHomeScreen} />
      <Stack.Screen name="AdminInsights" component={AdminInsightsScreen} />
      <Stack.Screen name="AdminReports" component={AdminReportsScreen} />
      <Stack.Screen name="AdminUsers" component={AdminUsersScreen} />
      <Stack.Screen name="AdminProducts" component={AdminProductsScreen} />
      <Stack.Screen name="AdminProductEdit" component={AdminProductEditScreen} />
      <Stack.Screen name="AdminOrders" component={AdminOrdersScreen} />
      <Stack.Screen name="LocationSettings" component={LocationSettingsScreen} />
      <Stack.Screen name="WalkReminder" component={WalkReminderScreen} />
      <Stack.Screen name="LegalDocument">
        {({ navigation, route }) => <LegalDocumentScreen doc={route.params.doc} onBack={navigation.goBack} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
