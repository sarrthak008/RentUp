import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

export function useAsyncData<T>(loader: () => Promise<T>) {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const mountedRef = useRef(true);
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) setLoading(true);
    setRefreshing(true);
    try {
      const result = await loaderRef.current();
      if (mountedRef.current) {
        setData(result);
        setError(null);
      }
    } catch (caught) {
      if (mountedRef.current) {
        setError(caught instanceof Error ? caught.message : 'Something went wrong.');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      void refresh();
      return () => {
        mountedRef.current = false;
      };
    }, [refresh])
  );

  return { data, loading, refreshing, error, refresh, setData };
}
