import { useCallback, useEffect, useState } from 'react';

/** Loads async data with loading + error states. `fn` must be stable (wrap in useCallback). */
export function useAsync(fn, { immediate = true } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: immediate });

  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fn();
      setState({ data, error: null, loading: false });
      return data;
    } catch (err) {
      setState({ data: null, error: err.message || 'Something went wrong', loading: false });
      return null;
    }
  }, [fn]);

  useEffect(() => {
    if (!immediate) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const data = await fn();
        if (!cancelled) setState({ data, error: null, loading: false });
      } catch (err) {
        if (!cancelled) setState({ data: null, error: err.message || 'Something went wrong', loading: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fn, immediate]);

  return { ...state, reload: run };
}
