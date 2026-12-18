import { useCallback, useEffect, useState } from 'react';

export const LOW_CONNECTIVITY_KEY = 'medaster.lowConnectivity';

interface NetworkInformationLike {
  effectiveType?: string;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

function readConnection(): NetworkInformationLike | undefined {
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
}

/**
 * Tracks device connectivity so the app can degrade gracefully on slow or
 * offline networks. `lowConnectivity` is true when offline, on a 2G-class
 * connection, or when the user has turned the mode on manually.
 */
export function useLowConnectivity() {
  const [online, setOnline] = useState(true);
  const [slow, setSlow] = useState(false);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined') setOnline(navigator.onLine);
    try {
      setManual(window.localStorage.getItem(LOW_CONNECTIVITY_KEY) === '1');
    } catch {
      /* storage unavailable — ignore */
    }

    const connection = readConnection();
    const updateSlow = () => {
      const type = connection?.effectiveType;
      setSlow(type === 'slow-2g' || type === '2g');
    };
    updateSlow();
    connection?.addEventListener?.('change', updateSlow);

    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    return () => {
      connection?.removeEventListener?.('change', updateSlow);
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const setManualMode = useCallback((value: boolean) => {
    setManual(value);
    try {
      window.localStorage.setItem(LOW_CONNECTIVITY_KEY, value ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, []);

  return {
    online,
    slow,
    manual,
    lowConnectivity: !online || slow || manual,
    setManualMode,
  };
}
