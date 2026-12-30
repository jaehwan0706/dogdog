import { DefaultTheme, NavigationContainer, type NavigatorScreenParams } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeScreen } from '../screens/HomeScreen';
import { MapScreen } from '../screens/map/MapScreen';
import { WalkScreen } from '../screens/walk/WalkScreen';
import { WalkResultScreen } from '../screens/walk/WalkResultScreen';
import { WalkHistoryScreen } from '../screens/walk/WalkHistoryScreen';
import { FavoriteFacilitiesScreen } from '../screens/map/FavoriteFacilitiesScreen';
import { PhotoPinListScreen } from '../screens/map/PhotoPinListScreen';
import { WalkTimeScreen } from '../screens/course/WalkTimeScreen';
import { CourseScreen } from '../screens/course/CourseScreen';
import { CourseMapScreen } from '../screens/course/CourseMapScreen';
import type { CourseType } from '../types/course';
import { CommunityNavigator, type CommunityStackParamList } from './CommunityNavigator';
import { documentTitle } from './screenTitles';
import { navigationRef, openPendingPost } from './navigationRef';
import { ShopNavigator } from './ShopNavigator';
import { ProfileNavigator, type ProfileStackParamList } from './ProfileNavigator';
import { colors, radius, typography } from '../theme';

export type RootTabParamList = {
  홈: undefined;
  // walkId: 지도에 띄울 지난 산책, pinId: 지도에서 열 사진 핀 (사진 핀 목록의 '지도에서 보기')
  지도: { walkId?: number; pinId?: number } | undefined;
  커뮤니티: NavigatorScreenParams<CommunityStackParamList> | undefined;
  마켓: undefined;
  설정: NavigatorScreenParams<ProfileStackParamList> | undefined;
};

// 탭 위에 전체 화면으로 띄우는 화면: 산책 중(하단 탭 없이) → 산책 결과, 산책 기록 목록
// 산책 화면에 띄우는 코스 안내
export type WalkGuide = {
  title: string;
  // 왕복 예상 거리·시간
  distanceMeters: number;
  estimatedMinutes: number;
  path: { latitude: number; longitude: number }[];
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<RootTabParamList> | undefined;
  // guide: 코스 추천에서 고른 코스 (지도에 안내선으로 표시). 없으면 안내선 없이 기록만
  Walk: { guide?: WalkGuide } | undefined;
  WalkResult: { walkId: number };
  WalkHistory: { pickForMap?: true; dogId?: number } | undefined;
  PhotoPins: undefined;
  FavoriteFacilities: undefined;
  WalkTime: undefined;
  // minutes: 목표 산책 시간 (추천 시간대의 권장 시간). 없으면 평소 산책 시간
  Course: { minutes?: number } | undefined;
  CourseMap: { guide: WalkGuide; destination: { latitude: number; longitude: number }; type: CourseType; address: string | null; estimated: boolean };
};

export type RootScreenProps<Name extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, Name>;

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<RootTabParamList>();

const tabIcons = {
  홈: 'home-outline',
  지도: 'map-outline',
  커뮤니티: 'chatbubbles-outline',
  마켓: 'bag-handle-outline',
  설정: 'settings-outline',
} as const;

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.ivory,
    border: colors.line,
    card: colors.white,
    primary: colors.orange,
    text: colors.ink,
  },
};

function MainTabs() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.orange,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarLabelStyle: styles.tabLabel,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: [styles.tabBar, { height: 60 + insets.bottom }],
        tabBarIcon: ({ color, focused }) => (
          <View style={[styles.tabIcon, focused && styles.tabIconActive]}>
            <Ionicons name={tabIcons[route.name]} size={21} color={color} />
          </View>
        ),
      })}
    >
      <Tab.Screen name="홈" component={HomeScreen} />
      <Tab.Screen name="지도" component={MapScreen} />
      <Tab.Screen name="커뮤니티" component={CommunityNavigator} />
      <Tab.Screen name="마켓" component={ShopNavigator} />
      <Tab.Screen name="설정" component={ProfileNavigator} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer documentTitle={{ formatter: (_, route) => documentTitle(route?.name) }} ref={navigationRef} onReady={openPendingPost} theme={navigationTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={MainTabs} />
        {/* 산책 중에는 옆으로 밀어서 닫히지 않게 함 (나가기는 화면 안의 버튼으로만) */}
        <Stack.Screen name="Walk" component={WalkScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="WalkResult" component={WalkResultScreen} />
        <Stack.Screen name="WalkHistory" component={WalkHistoryScreen} />
        <Stack.Screen name="PhotoPins" component={PhotoPinListScreen} />
        <Stack.Screen name="FavoriteFacilities" component={FavoriteFacilitiesScreen} />
        <Stack.Screen name="WalkTime" component={WalkTimeScreen} />
        <Stack.Screen name="Course" component={CourseScreen} />
        <Stack.Screen name="CourseMap" component={CourseMapScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabBar: { backgroundColor: colors.white, borderTopColor: colors.line, elevation: 0 },
  tabLabel: { ...typography.caption, fontWeight: '600', marginBottom: 5 },
  tabIcon: { alignItems: 'center', borderRadius: radius.pill, height: 28, justifyContent: 'center', width: 42 },
  tabIconActive: { backgroundColor: colors.orangeSoft },
});
