import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import type { Coordinate } from '../hooks/useCurrentLocation';
import { colors } from '../theme';
import { onAccountReset } from './accountState';

// 화면을 끄거나 다른 앱을 써도 이어지는 산책 위치 기록. 산책을 시작할 때 켜고 끝내면 바로 끈다.
// '항상 허용' 권한은 쓰지 않는다: 앱을 보고 있을 때 시작하므로 '앱 사용 중 허용'만으로 이어진다
// (iOS 는 상태 표시줄의 위치 표시, Android 는 산책 중 알림으로 기록 중임을 계속 보여준다).
const TASK = 'dangsanchaek.walk-location';

let listener: ((locations: Coordinate[]) => void) | null = null;

// 작업은 앱이 켜질 때 바로 등록돼 있어야 해서 화면이 아니라 여기(App.tsx 가 불러옴)서 등록한다
TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error || !data?.locations) return;
  listener?.(data.locations.map(({ coords, timestamp }) => ({
    latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp,
  })));
});

// 켜기·끄기가 겹쳐도 마지막에 부른 대로 끝나도록 차례로 처리한다
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(action: () => Promise<T>): Promise<T> {
  const result = queue.then(action);
  queue = result.catch(() => {});
  return result;
}

async function stopTask() {
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
}

export const walkTracking = {
  // 화면을 꺼도 이어지면 true. Expo Go 처럼 지원하지 않는 환경이면 false (화면이 켜져 있을 때만 기록)
  start(onLocations: (locations: Coordinate[]) => void): Promise<boolean> {
    listener = onLocations;
    return enqueue(async () => {
      if (listener !== onLocations) return false;
      try {
        await Location.startLocationUpdatesAsync(TASK, {
          accuracy: Location.Accuracy.High,
          distanceInterval: 3,
          timeInterval: 1000,
          activityType: Location.ActivityType.Fitness,
          pausesUpdatesAutomatically: false,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: '산책을 기록하고 있어요',
            notificationBody: '화면을 꺼도 이어져요. 산책을 종료하면 멈춰요.',
            notificationColor: colors.orange,
            killServiceOnDestroy: true,
          },
        });
        return true;
      } catch (e) {
        if (__DEV__) console.warn('[walkTracking] 화면을 끈 동안의 기록을 켤 수 없습니다.', e);
        return false;
      }
    });
  },
  stop(): Promise<void> {
    listener = null;
    return enqueue(() => stopTask().catch((e) => console.warn('[walkTracking] 멈추지 못했습니다.', e)));
  },
};

onAccountReset(() => { walkTracking.stop(); });
