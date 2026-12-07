import { useState, useEffect, useCallback, useRef } from 'react';

export type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

export interface UseAsyncDataOptions<T> {
  initialData?: T;
  immediate?: boolean;
  refetchOnReconnect?: boolean;
  isEmptyCheck?: (data: T) => boolean;
}

export interface UseAsyncDataResult<T> {
  data: T;
  setData: React.Dispatch<React.SetStateAction<T>>;
  status: AsyncStatus;
  loading: boolean;
  isLoading: boolean;
  isError: boolean;
  isSuccess: boolean;
  isEmpty: boolean;
  error: string | null;
  retry: () => Promise<void>;
  refetch: () => Promise<void>;
}

/**
 * Shared async data hook enforcing explicit loading / error / empty states.
 * Prevents false "No items found" or zeroed KPI totals while loading or on error.
 */
export function useAsyncData<T = any>(
  fetcher: () => Promise<T>,
  deps: React.DependencyList = [],
  options: UseAsyncDataOptions<T> = {}
): UseAsyncDataResult<T> {
  const {
    initialData = null as unknown as T,
    immediate = true,
    refetchOnReconnect = true,
    isEmptyCheck,
  } = options;

  const [data, setData] = useState<T>(initialData);
  const [status, setStatus] = useState<AsyncStatus>(immediate ? 'loading' : 'idle');
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const execute = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setStatus('loading');
    setError(null);
    try {
      const result = await fetcherRef.current();
      if (reqId !== requestIdRef.current) return;
      setData(result);
      setStatus('success');
    } catch (err: any) {
      if (reqId !== requestIdRef.current) return;
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        'Failed to load data';
      setError(msg);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (immediate) {
      execute();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (!refetchOnReconnect) return;
    const onReconnect = () => execute();
    window.addEventListener('app:network-reconnected', onReconnect);
    return () => window.removeEventListener('app:network-reconnected', onReconnect);
  }, [refetchOnReconnect, execute]);

  const isLoading = status === 'loading';
  const isError = status === 'error';
  const isSuccess = status === 'success';
  const isEmpty =
    isSuccess &&
    (isEmptyCheck
      ? isEmptyCheck(data)
      : Array.isArray(data)
      ? data.length === 0
      : data === null || data === undefined);

  return {
    data,
    setData,
    status,
    loading: isLoading,
    isLoading,
    isError,
    isSuccess,
    isEmpty,
    error,
    retry: execute,
    refetch: execute,
  };
}

/**
 * Formats a numeric/currency metric only when loaded and non-nullish;
 * returns '...' while loading and '—' on error or missing data (never false EUR 0,00).
 */
export function formatLoadedMetric<T>(
  value: T | null | undefined,
  {
    loading,
    error,
    formatter,
    fallback = '—',
  }: {
    loading: boolean;
    error?: boolean | string | null;
    formatter: (val: T) => string;
    fallback?: string;
  }
): string {
  if (loading) return '...';
  if (error || value === null || value === undefined) return fallback;
  return formatter(value);
}
