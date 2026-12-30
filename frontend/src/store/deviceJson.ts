import { Directory, File, Paths } from 'expo-file-system';

// 작은 JSON 값을 기기에 바로(동기) 저장한다. 앱이 갑자기 꺼져도 남아 있어야 하는 값에 쓴다
const dir = () => new Directory(Paths.document, 'app-state');
const file = (name: string) => new File(dir(), `${name}.json`);

export const deviceJson = {
  read<T>(name: string): T | null {
    try {
      const target = file(name);
      return target.exists ? JSON.parse(target.textSync()) as T : null;
    } catch {
      return null;
    }
  },
  write(name: string, value: unknown) {
    try {
      dir().create({ intermediates: true, idempotent: true });
      file(name).writeSync(JSON.stringify(value));
    } catch (e) {
      console.warn('[deviceJson] 저장 실패', name, e);
    }
  },
  remove(name: string) {
    try {
      const target = file(name);
      if (target.exists) target.delete();
    } catch {
      // 이미 없거나 지울 수 없음
    }
  },
};
