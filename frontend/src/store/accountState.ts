import { dogStore } from './dogStore';
import { lastLocationStorage } from './lastLocationStorage';
import { locationConsentStore } from './locationConsentStore';
import { walkReminder } from './walkReminder';

// 로그아웃·탈퇴·계정 전환 때 화면 밖(전역·기기)에 남은 이전 계정의 상태를 모두 지운다.
// 계정에 딸린 전역 상태를 새로 만들면 여기에 추가한다.
export function resetAccountState() {
  dogStore.reset();
  locationConsentStore.reset();
  lastLocationStorage.clear();
  walkReminder.cancelAll();
}
