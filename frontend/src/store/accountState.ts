// 로그아웃·탈퇴·계정 전환 때 화면 밖(전역·기기)에 남은 이전 계정의 상태를 지운다.
// 계정에 딸린 상태를 새로 만들면 그 파일에서 onAccountReset 으로 지우는 방법을 등록한다.
// (여기서 각 store 를 불러오면 authStore 와 서로 불러오게 되어 앱이 켜지지 않으므로, 반대로 등록받는다)
const resets: (() => void)[] = [];

export function onAccountReset(reset: () => void) {
  resets.push(reset);
}

export function resetAccountState() {
  resets.forEach((reset) => reset());
}
