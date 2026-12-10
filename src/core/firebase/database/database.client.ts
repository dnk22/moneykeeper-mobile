import {
  get,
  getDatabase,
  onValue,
  ref,
  remove,
  set,
  update,
} from '@react-native-firebase/database';
import { getDefaultFirebaseApp } from '../app/app';
import { captureFirebaseSession } from '../auth/auth.client';
import { FirebaseError, normalizeFirebaseError } from '../shared/firebase.error';
import { FB_PATH } from './database.paths';
import type { DeletePaths } from './database.types';

let database: ReturnType<typeof getDatabase> | undefined;

function reference(path: string) {
  // Both native SDKs default to disabled disk persistence.
  database ??= getDatabase(getDefaultFirebaseApp());
  return ref(database, path);
}

function validPath(path: string): string {
  if (
    path.split('/').some((segment) => !segment || /[.#$\[\]\u0000-\u001f\u007f]/u.test(segment))
  ) {
    throw new FirebaseError('database/invalid-path', 'Invalid Firebase data path.');
  }
  return path;
}

function userPath(uid: string, path: string, allowRoot = false): string {
  if (uid.includes('/'))
    throw new FirebaseError('database/invalid-path', 'Invalid Firebase user path.');
  const root = `${FB_PATH.USERS}/${validPath(uid)}`;
  return allowRoot && !path ? root : `${root}/${validPath(path)}`;
}

async function runDatabase<T>(operation: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw normalizeFirebaseError(error, 'database', operation);
  }
}

export function readDefaultData<T>(path: string): Promise<T | null> {
  return runDatabase('readDefault', async () => {
    if (!path.startsWith('default_data/')) {
      throw new FirebaseError('database/invalid-path', 'Invalid default data path.');
    }
    const snapshot = await get(reference(validPath(path)));
    return snapshot.val() as T | null;
  });
}

export function readUserData<T>(uid: string, path: string): Promise<T | null> {
  return runDatabase('readUser', async () => {
    const assertSession = captureFirebaseSession(uid);
    const snapshot = await get(reference(userPath(uid, path)));
    assertSession();
    return snapshot.val() as T | null;
  });
}

export function setUserData(uid: string, path: string, value: unknown): Promise<void> {
  return runDatabase('setUser', () => {
    captureFirebaseSession(uid);
    return set(reference(userPath(uid, path)), value);
  });
}

export function updateUserData(uid: string, path: string, values: object): Promise<void> {
  return runDatabase('updateUser', () => {
    captureFirebaseSession(uid);
    Object.keys(values).forEach(validPath);
    return update(reference(userPath(uid, path)), values);
  });
}

export function removeUserData(uid: string, path: string): Promise<void> {
  return runDatabase('removeUser', () => {
    captureFirebaseSession(uid);
    return remove(reference(userPath(uid, path)));
  });
}

export function removeUserLocations(uid: string, paths: DeletePaths): Promise<void> {
  return runDatabase('removeUserLocations', () => {
    captureFirebaseSession(uid);
    const entries = Array.isArray(paths) ? paths : Object.keys(paths);
    return update(
      reference('/'),
      Object.fromEntries(entries.map((path) => [userPath(uid, path), null])),
    );
  });
}

export function subscribeToUserData<T>(
  uid: string,
  path: string,
  onData: (value: T | null) => void,
  onError: (error: FirebaseError) => void,
): () => void {
  const assertSession = captureFirebaseSession(uid);
  let subscribed = true;
  const handleError = (error: unknown) => {
    if (subscribed) onError(normalizeFirebaseError(error, 'database', 'subscribe'));
  };
  try {
    const unsubscribe = onValue(
      reference(userPath(uid, path, true)),
      (snapshot) => {
        if (!subscribed) return;
        try {
          assertSession();
        } catch (error) {
          handleError(error);
          return;
        }
        onData(snapshot.val() as T | null);
      },
      handleError,
    );
    return () => {
      if (!subscribed) return;
      subscribed = false;
      unsubscribe();
    };
  } catch (error) {
    throw normalizeFirebaseError(error, 'database', 'subscribe');
  }
}
