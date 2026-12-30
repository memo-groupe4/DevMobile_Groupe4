// Petits messages d'information (Toast sur Android, alerte sur iOS)
import { Alert, Platform, ToastAndroid } from 'react-native';
import { tr, tx } from '@/i18n';

export function notify(message: string) {
  if (Platform.OS === 'android') ToastAndroid.show(tx(message), ToastAndroid.SHORT);
  else Alert.alert('Mémo', tx(message));
}

// Boîte de dialogue de confirmation
export function confirm(titre: string, message: string, action: string, onConfirm: () => void) {
  Alert.alert(tx(titre), tx(message), [
    { text: tr('Annuler'), style: 'cancel' },
    { text: tx(action), style: 'destructive', onPress: onConfirm }
  ]);
}
