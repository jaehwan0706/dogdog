import * as WebBrowser from 'expo-web-browser';
import { notify } from './dialog';

// 약관·안내 같은 웹 문서를 연다. 앱에서는 앱 안 브라우저(iOS Safari 뷰 등), 웹에서는 새 탭으로 열린다.
export async function openPage(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    notify('페이지를 열지 못했어요', '잠시 후 다시 시도해 주세요.');
  }
}
