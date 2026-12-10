import { useCallback, useEffect, useState } from 'react';

export function useToast() {
  const [event, setEvent] = useState({message: ''});
  const setToast = useCallback((value) => setEvent(prev => ({message: typeof value === 'function' ? value(prev.message) : value})), []);
  const notify = setToast;
  useEffect(() => {
    if (!event.message) return;
    const t = setTimeout(() => setToast(''), 4200);
    return () => clearTimeout(t);
  }, [event, setToast]);
  return { toast: event.message, setToast, notify };
}
