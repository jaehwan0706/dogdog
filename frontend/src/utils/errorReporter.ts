import { Platform } from 'react-native';
import { isMockAuth } from '../api/auth/authService';
import { insightService, type ClientErrorInput } from '../api/insight/insightService';
import { APP_VERSION } from '../constants/app';
import { navigationRef } from '../navigation/navigationRef';
import { authStore } from '../store/authStore';
import { deviceJson } from '../store/deviceJson';

// 앱에서 난 자바스크립트 오류를 기기에 적어 두었다가 로그인한 상태에서 서버로 보낸다.
// 회원 정보·위치·입력한 내용은 넣지 않는다. 서버도 이메일·긴 숫자·주소를 지우고 누가 보냈는지는 저장하지 않는다.
// 네이티브 코드에서 앱이 꺼진 오류는 여기서 잡히지 않는다 (App Store Connect·Play Console 에서 확인)
const KEY = 'client-errors';
const MAX_QUEUE = 10;
// 같은 오류가 반복돼도 앱을 한 번 켠 동안 이만큼만 보낸다
const MAX_PER_SESSION = 5;

const seen = new Set<string>();
let sending = false;

const load = () => deviceJson.read<ClientErrorInput[]>(KEY) ?? [];

export function reportError(error: unknown, fatal = false) {
  const source = error instanceof Error ? error : new Error(String(error));
  const message = `${source.name}: ${source.message}`.slice(0, 2000);
  if (__DEV__ || isMockAuth || seen.has(message) || seen.size >= MAX_PER_SESSION) return;
  seen.add(message);
  const item: ClientErrorInput = {
    message,
    stack: source.stack?.slice(0, 10_000),
    screen: navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined,
    platform: Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web',
    appVersion: APP_VERSION,
    fatal,
  };
  // 앱이 바로 꺼질 수 있어 먼저 기기에 적는다
  deviceJson.write(KEY, [...load(), item].slice(-MAX_QUEUE));
  flushErrors();
}

export async function flushErrors() {
  if (sending || isMockAuth || !authStore.getSession()) return;
  const queued = load();
  if (queued.length === 0) return;
  sending = true;
  try {
    await insightService.sendErrors(queued);
    // 보내는 동안 새로 쌓인 것은 남긴다
    const sent = new Set(queued.map((item) => JSON.stringify(item)));
    const rest = load().filter((item) => !sent.has(JSON.stringify(item)));
    if (rest.length > 0) deviceJson.write(KEY, rest);
    else deviceJson.remove(KEY);
  } catch {
    // 오류 보고 실패는 이용에 영향이 없으므로 다음에 앱을 열 때 다시 보낸다
  } finally {
    sending = false;
  }
}

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = { getGlobalHandler(): GlobalHandler; setGlobalHandler(handler: GlobalHandler): void };

export function installErrorReporter() {
  if (Platform.OS === 'web') {
    window.addEventListener('error', (event) => { if (event.error) reportError(event.error); });
    window.addEventListener('unhandledrejection', (event) => reportError(event.reason));
    return;
  }
  const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (!errorUtils) return;
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    try {
      reportError(error, isFatal === true);
    } finally {
      previous(error, isFatal);
    }
  });
}
