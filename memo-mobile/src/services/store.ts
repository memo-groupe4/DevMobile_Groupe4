// Signal « les données locales ont changé » : les écrans se rechargent sans se connaître.
import { useCallback, useEffect, useRef, useState } from 'react';

const listeners = new Set<() => void>();

export function emitChange() {
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Charge des données locales et les recharge à chaque changement ou nouvelle clé. */
export function useStored<T>(load: () => Promise<T>, initial: T, key: string = '') {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const loader = useRef(load);
  loader.current = load;

  const reload = useCallback(async () => {
    try {
      setData(await loader.current());
    } catch (e) {
      console.warn('Lecture locale impossible', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    return subscribe(reload);
  }, [reload, key]);

  return { data, loading, reload };
}
