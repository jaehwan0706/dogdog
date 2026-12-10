import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { CommunityScreen } from '../screens/community/CommunityScreen';
import { PostDetailScreen } from '../screens/community/PostDetailScreen';
import { PostWriteScreen } from '../screens/community/PostWriteScreen';
import { RegionPickerScreen } from '../screens/community/RegionPickerScreen';
import { ReportScreen } from '../screens/community/ReportScreen';
import type { ReportTargetType } from '../types/moderation';

// 커뮤니티 탭 내부 이동: 피드 → 게시글 상세(댓글·좋아요·참여) / 글쓰기
export type CommunityStackParamList = {
  CommunityHome: undefined;
  PostDetail: { postId: number };
  PostWrite: { postId?: number } | undefined; // postId 가 있으면 수정
  Report: { targetType: ReportTargetType; targetId: number; targetLabel: string };
  RegionPicker: undefined; // 동네 설정 (현재 위치 / 직접 선택)
};

export type CommunityScreenProps<Name extends keyof CommunityStackParamList> = NativeStackScreenProps<CommunityStackParamList, Name>;

const Stack = createNativeStackNavigator<CommunityStackParamList>();

export function CommunityNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="CommunityHome" component={CommunityScreen} />
      <Stack.Screen name="PostDetail" component={PostDetailScreen} />
      <Stack.Screen name="PostWrite" component={PostWriteScreen} />
      <Stack.Screen name="Report" component={ReportScreen} />
      <Stack.Screen name="RegionPicker" component={RegionPickerScreen} />
    </Stack.Navigator>
  );
}
