import type { FirebaseError } from './firebase.error';

export interface FirebaseResponse<T> {
  data: T | null;
  error: FirebaseError | null;
}
