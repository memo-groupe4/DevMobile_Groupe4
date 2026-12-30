// Service réseau : savoir si l'appareil est connecté à Internet
import * as Network from 'expo-network';

export const networkService = {
  async isOnline(): Promise<boolean> {
    try {
      const state = await Network.getNetworkStateAsync();
      return !!state.isConnected && state.isInternetReachable !== false;
    } catch {
      return true;
    }
  },

  async isWifi(): Promise<boolean> {
    try {
      const { type } = await Network.getNetworkStateAsync();
      return type === Network.NetworkStateType.WIFI || type === Network.NetworkStateType.ETHERNET;
    } catch {
      return true;
    }
  },

  /** Appelle « listener » à chaque retour du réseau. */
  onReconnect(listener: () => void) {
    let online = true;
    const subscription = Network.addNetworkStateListener((state) => {
      const next = !!state.isConnected && state.isInternetReachable !== false;
      if (next && !online) listener();
      online = next;
    });
    return () => subscription.remove();
  }
};

// Hook utilisé par les vues pour afficher le bandeau « hors ligne »
export function useOnline(): boolean {
  const state = Network.useNetworkState();
  if (state.isConnected === undefined) return true;
  return !!state.isConnected && state.isInternetReachable !== false;
}
