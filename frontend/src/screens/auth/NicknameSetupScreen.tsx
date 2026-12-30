import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { AGE_CHECK_LABEL, CheckRow } from '../../components/CheckRow';
import { NicknameForm } from '../../components/NicknameForm';
import { Screen } from '../../components/Screen';
import { SwitchAccountButton } from '../../components/SwitchAccountButton';
import { useAuthSession } from '../../store/authStore';
import { colors, typography } from '../../theme';

// 신규 가입자는 반려견을 등록한 뒤 보호자 닉네임을 정한다.
export function NicknameSetupScreen() {
  const session = useAuthSession();
  const current = session?.user.nickname ?? '';

  const [ageOk, setAgeOk] = useState(false);

  return (
    <Screen title="보호자 닉네임을 정해 주세요" subtitle="커뮤니티에서 다른 보호자에게 보이는 이름이에요.">
      <CheckRow label={AGE_CHECK_LABEL} checked={ageOk} onChange={setAgeOk} />
      <NicknameForm initialNickname={current} submitLabel="이 닉네임으로 시작하기" saveUnchanged disabled={!ageOk} />
      <Text style={styles.hint}>닉네임은 나중에 설정의 프로필에서도 바꿀 수 있어요.</Text>
      <SwitchAccountButton />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.inkSoft, textAlign: 'center', ...typography.caption },
});
