import { useEffect, useRef, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, type ScrollViewProps } from 'react-native';

// 입력칸과 키보드 사이에 남길 간격, 긴 입력칸이 화면 위로 밀려 나가지 않게 남길 높이
const GAP = 24;
const TOP_MARGIN = 80;

// 키보드가 입력칸을 가리지 않는 세로 스크롤. 키보드 높이만큼 화면을 줄이고, 가려진 입력칸이 보이도록 스크롤한다.
// Android 는 화면을 끝까지 쓰는 방식(edge-to-edge)이라 시스템이 화면을 줄여 주지 않으므로 iOS 와 똑같이 처리한다
export function KeyboardAwareScrollView({ children, onScroll, ...props }: ScrollViewProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reveal = () => {
    if (timer.current) clearTimeout(timer.current);
    // 화면이 줄어든 뒤의 위치를 재야 하므로 잠깐 기다린다
    timer.current = setTimeout(() => {
      // 웹은 화면 키보드 이벤트가 없어 keyboardTop 이 항상 null 이다 (브라우저가 알아서 스크롤)
      if (keyboardTop.current === null) return;
      const input = TextInput.State.currentlyFocusedInput();
      if (!input) return;
      input.measureInWindow((_x, y, _width, height) => {
        if (keyboardTop.current === null) return;
        const hidden = Math.min(y + height + GAP - keyboardTop.current, y - TOP_MARGIN);
        if (hidden > 0) scroll.current?.scrollTo({ y: offset.current + hidden, animated: true });
      });
    }, 120);
  };

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      reveal();
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
    });
    return () => {
      shown.remove();
      hidden.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    // 키보드가 떠 있는 채로 다른 입력칸을 누르면 키보드 이벤트가 오지 않으므로 포커스도 함께 본다
    <KeyboardAvoidingView behavior="padding" onFocus={reveal} style={styles.fill}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        {...props}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
          onScroll?.(event);
        }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
