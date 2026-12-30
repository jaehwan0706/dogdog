import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useEffect } from 'react';
import type { ProfileScreenProps, ProfileStackParamList } from '../navigation/ProfileNavigator';
import type { RootTabParamList } from '../navigation/RootNavigator';

// 홈에서 바로 연 설정 탭 화면은 설정 첫 화면이 아니라 홈으로 돌아간다.
// 화면 안의 뒤로 버튼, 안드로이드 뒤로가기, 옆으로 밀기에 모두 적용된다 (탭을 눌러 설정 첫 화면으로 가는 것은 그대로)
export function useReturnHome(navigation: ProfileScreenProps<keyof ProfileStackParamList>['navigation'], fromHome?: boolean) {
  useEffect(() => {
    if (!fromHome) return;
    const tabs = navigation.getParent<BottomTabNavigationProp<RootTabParamList>>();
    return navigation.addListener('beforeRemove', ({ data }) => {
      // 지금 화면이 닫힌 다음에 옮겨야 닫는 동작이 막히지 않는다
      if (data.action.type === 'GO_BACK' || data.action.type === 'POP') setTimeout(() => tabs?.navigate('홈'), 0);
    });
  }, [navigation, fromHome]);
}
