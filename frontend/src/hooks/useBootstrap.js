import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

export function useBootstrap() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const running = useRef(false);
  const signature = useRef('');
  const reload = useCallback(async () => {
    const seq = ++generation.current;
    running.current = true;
    try {
      const nextData = await api('/bootstrap');
      if (seq === generation.current) {
        const nextSignature = JSON.stringify(nextData);
        // Keep the context reference stable when the server returns the same data.
        if (nextSignature !== signature.current) {
          signature.current = nextSignature;
          setData(nextData);
        }
        setError('');
      }
    } catch (e) {
      if (seq === generation.current) setError(e.message);
    } finally {
      if (seq === generation.current) running.current = false;
    }
  }, []);
  useEffect(() => {
    reload();
    const wake = () => {
      if (document.visibilityState === 'visible' && !running.current) reload();
    };
    const timer = setInterval(wake, 15000);
    window.addEventListener('focus', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [reload]);
  return { data, error, reload };
}
