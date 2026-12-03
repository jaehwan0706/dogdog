import { authService } from '../api/auth/authService';
import { confirmAction } from '../utils/dialog';
import { AppButton } from './AppButton';

// 가입을 마치기 전 화면(반려견 소개·닉네임)에서 로그인 화면으로 돌아가는 버튼. 계정은 지우지 않는다
export function SwitchAccountButton() {
  const confirm = () => confirmAction({
    title: '다른 계정으로 로그인할까요?',
    message: '로그아웃하고 로그인 화면으로 돌아가요. 지금 계정은 지워지지 않아요.',
    confirmText: '로그아웃',
    onConfirm: () => authService.logout(),
  });

  return <AppButton label="다른 계정으로 로그인" variant="ghost" onPress={confirm} />;
}
