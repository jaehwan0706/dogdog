import { Screen } from '../../components/Screen';
import { SwitchAccountButton } from '../../components/SwitchAccountButton';
import { DogForm } from './DogForm';

export function DogOnboardingScreen({ continuesToNickname }: { continuesToNickname: boolean }) {
  return (
    <Screen title="반려견을 소개해주세요" subtitle="산책 기록과 추천을 우리 아이에게 맞춰드릴게요.">
      <DogForm submitLabel={continuesToNickname ? '등록하고 다음' : '등록하고 시작하기'} onSaved={() => {}} />
      <SwitchAccountButton />
    </Screen>
  );
}
