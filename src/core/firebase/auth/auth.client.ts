import {
  getAuth,
  onAuthStateChanged as observe,
  signInWithEmailAndPassword as signIn,
  createUserWithEmailAndPassword as createUser,
  signOut as endSession,
  sendPasswordResetEmail as sendReset,
  updateProfile as writeProfile,
} from '@react-native-firebase/auth';
import { getDefaultFirebaseApp } from '../app/app';
import { FirebaseError, normalizeFirebaseError } from '../shared/firebase.error';
import type { User, UpdateProfile } from './auth.types';

let auth: ReturnType<typeof getAuth> | undefined;
let trackedUid: string | null;
let generation = 0;
let tracking = false;

function client() {
  auth ??= getAuth(getDefaultFirebaseApp());
  return auth;
}

function trackUid(uid: string | null) {
  if (trackedUid !== uid) generation++;
  trackedUid = uid;
}

export function getCurrentUser(): User | null {
  return client().currentUser;
}

export function requireCurrentUid(): string {
  const uid = getCurrentUser()?.uid;
  if (!uid) throw new FirebaseError('auth/no-user', 'An active Firebase user is required.');
  return uid;
}

export function captureFirebaseSession(uid: string): () => void {
  if (!tracking) {
    trackUid(getCurrentUser()?.uid ?? null);
    onAuthStateChanged((user) => trackUid(user?.uid ?? null));
    tracking = true;
  }
  const assertUid = () => {
    if (requireCurrentUid() !== uid) {
      throw new FirebaseError('auth/session-changed', 'Firebase identity changed.');
    }
  };
  assertUid();
  trackUid(uid);
  const capturedGeneration = generation;
  return () => {
    assertUid();
    if (capturedGeneration !== generation) {
      throw new FirebaseError('auth/session-changed', 'Firebase identity changed.');
    }
  };
}

export function onAuthStateChanged(callback: (user: User | null) => void): () => void {
  try {
    return observe(client(), callback);
  } catch (error) {
    throw normalizeFirebaseError(error, 'auth', 'observe');
  }
}

async function runAuth<T>(operation: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw normalizeFirebaseError(error, 'auth', operation);
  }
}

export const signInWithEmailAndPassword = (email: string, password: string) =>
  runAuth('signIn', () => signIn(client(), email, password));
export const createUserWithEmailAndPassword = (email: string, password: string) =>
  runAuth('createUser', () => createUser(client(), email, password));
export const signOut = () => runAuth('signOut', () => endSession(client()));
export const sendPasswordResetEmail = (email: string) =>
  runAuth('sendPasswordResetEmail', () => sendReset(client(), email));
export const updateProfile = (user: User, profile: Partial<UpdateProfile>) =>
  runAuth('updateProfile', () => writeProfile(user, profile));
