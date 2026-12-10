import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';

// 로딩·오류·재시도 상태를 화면마다 반복하지 않도록 묶은 훅
export function useAsyncData<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const result = await load();
      if (id === requestId.current) setData(result);
    } catch (e) {
      if (id === requestId.current) {
        setError(e instanceof Error ? e.message : '불러오지 못했어요.');
        setNotFound(e instanceof ApiError && e.status === 404);
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    reload();
    return () => { requestId.current += 1; };
  }, [reload]);

  return { data, setData, loading, error, notFound, reload };
}
