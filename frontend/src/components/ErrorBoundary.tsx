import { Component, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme';
import { reportError } from '../utils/errorReporter';
import { AppButton } from './AppButton';

// 화면을 그리다 오류가 나면 빈 화면 대신 다시 시작할 수 있는 안내를 보여준다
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    reportError(error, true);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.screen}>
        <Text accessibilityRole="header" style={styles.title}>화면을 표시하지 못했어요</Text>
        <Text style={styles.body}>다시 열어도 같은 문제가 생기면 앱을 완전히 닫았다가 켜 주세요. 산책 중이었다면 이어서 기록할 수 있어요.</Text>
        <AppButton label="다시 열기" onPress={() => this.setState({ failed: false })} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.ivory, flex: 1, gap: spacing.lg, justifyContent: 'center', padding: spacing.xl },
  title: { ...typography.title, color: colors.ink, textAlign: 'center' },
  body: { ...typography.body, color: colors.inkSoft, textAlign: 'center' },
});
