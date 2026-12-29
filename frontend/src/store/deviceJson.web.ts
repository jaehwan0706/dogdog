// 웹은 localStorage 를 쓴다. 저장이 막힌 브라우저에서는 저장 없이 동작한다
const key = (name: string) => `dangsanchaek.${name}`;

export const deviceJson = {
  read<T>(name: string): T | null {
    try {
      const raw = window.localStorage.getItem(key(name));
      return raw ? JSON.parse(raw) as T : null;
    } catch {
      return null;
    }
  },
  write(name: string, value: unknown) {
    try {
      window.localStorage.setItem(key(name), JSON.stringify(value));
    } catch {
      // 저장소 사용 불가
    }
  },
  remove(name: string) {
    try {
      window.localStorage.removeItem(key(name));
    } catch {
      // 저장소 사용 불가
    }
  },
};
