import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

// 소셜 로그인을 시작한 앱만 로그인을 끝낼 수 있게 하는 확인값.
// 시작할 때는 해시(challenge)만 보내고, 로그인을 마칠 때 원본(verifier)을 보낸다.
export type LoginProof = { verifier: string; challenge: string };

async function createProof(): Promise<LoginProof> {
  const verifier = Array.from(Crypto.getRandomBytes(32), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return { verifier, challenge: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier) };
}

// 웹은 버튼을 누른 직후에 창을 열지 않으면 브라우저가 팝업을 막으므로 미리 만들어 둔다.
// https 나 localhost 가 아닌 개발용 주소에서는 해시를 만들 수 없어 확인값 없이 로그인한다.
const prepareForWeb = () => createProof().catch(() => null);
let prepared = Platform.OS === 'web' ? prepareForWeb() : null;

export function takeLoginProof(): Promise<LoginProof | null> {
  if (!prepared) return createProof();
  const proof = prepared;
  prepared = prepareForWeb();
  return proof;
}
