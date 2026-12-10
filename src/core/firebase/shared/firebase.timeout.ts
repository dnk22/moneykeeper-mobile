import { FirebaseError } from './firebase.error';

export const PROFILE_READ_TIMEOUT_MS = 30000;

/** Bootstrap reads can remain pending while Realtime Database is offline. */
export async function readSessionData<T>(request: Promise<T>, timeoutMs = 15000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new FirebaseError('session/read-timeout', 'Session data request timed out')),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
