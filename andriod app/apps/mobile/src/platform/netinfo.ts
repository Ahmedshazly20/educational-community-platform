import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

export function useNetworkStatus(): { isConnected: boolean; isCellular: boolean } {
  const [status, setStatus] = useState<{ isConnected: boolean; isCellular: boolean }>({
    isConnected: true,
    isCellular: false,
  });

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
      const cellular = state.type === 'cellular';
      setStatus({ isConnected: connected, isCellular: cellular });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return status;
}

export async function checkIsOnline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return Boolean(state.isConnected && state.isInternetReachable !== false);
}
