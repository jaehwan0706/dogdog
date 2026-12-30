import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef } from 'react';

// 다른 화면에서 돌아오면 다시 불러온다 (첫 진입은 useAsyncData 가 처리)
export function useReloadOnFocus(reload: () => Promise<void>) {
  const focusedOnce = useRef(false);
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) void reloadRef.current();
      focusedOnce.current = true;
    }, []),
  );
}
