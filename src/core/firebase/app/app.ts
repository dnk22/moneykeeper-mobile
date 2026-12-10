import { getApp } from '@react-native-firebase/app';
import { normalizeFirebaseError } from '../shared/firebase.error';

let defaultApp: ReturnType<typeof getApp> | undefined;

export function getDefaultFirebaseApp() {
  try {
    defaultApp ??= getApp();
    return defaultApp;
  } catch (error) {
    throw normalizeFirebaseError(error, 'app', 'getDefaultApp');
  }
}
