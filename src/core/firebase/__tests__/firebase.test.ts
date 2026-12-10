import { getApp } from '@react-native-firebase/app';
import * as auth from '@react-native-firebase/auth';
import * as database from '@react-native-firebase/database';
import { FB_PATH } from '../database/database.paths';
import * as client from '../database/database.client';
import { onAuthStateChanged, sendPasswordResetEmail, signOut } from '../auth/auth.client';
import { getDefaultFirebaseApp } from '../app/app';
import { FirebaseError } from '../shared/firebase.error';
import { convertDataToFb } from '../shared/firebase.payload';
import { readSessionData } from '../shared/firebase.timeout';

jest.mock('@react-native-firebase/app', () => ({ getApp: jest.fn() }));
jest.mock('@react-native-firebase/auth', () => ({
  getAuth: jest.fn(),
  onAuthStateChanged: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock('@react-native-firebase/database', () => ({
  getDatabase: jest.fn(),
  ref: jest.fn(),
  get: jest.fn(),
  set: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
  onValue: jest.fn(),
}));

const mocked = jest.mocked;
const app = { name: '[DEFAULT]' } as ReturnType<typeof getApp>;
const db = {} as ReturnType<typeof database.getDatabase>;
const reference = { key: 'synthetic' } as ReturnType<typeof database.ref>;
const uid = 'synthetic-a';
const user = (id: string) =>
  ({ uid: id } as NonNullable<ReturnType<typeof auth.getAuth>['currentUser']>);
let currentUser: ReturnType<typeof auth.getAuth>['currentUser'] = user(uid);
let emitIdentity: (active: typeof currentUser) => void;
const authClient = {
  get currentUser() {
    return currentUser;
  },
} as ReturnType<typeof auth.getAuth>;
const snapshot = (value: unknown) =>
  ({ val: () => value } as Awaited<ReturnType<typeof database.get>>);

beforeAll(() => {
  mocked(auth.getAuth).mockReturnValue(authClient);
  mocked(auth.onAuthStateChanged).mockImplementation((_auth, observer) => {
    if (typeof observer === 'function') emitIdentity = observer;
    return jest.fn();
  });
  mocked(database.getDatabase).mockReturnValue(db);
  mocked(database.ref).mockReturnValue(reference);
});

beforeEach(() => {
  jest.clearAllMocks();
  currentUser = user(uid);
});

it('loads path constants without SDK initialization, then reports a missing native default app', () => {
  expect(FB_PATH.DEFAULT_DATA_BANKS).toBe('default_data/banks');
  expect(getApp).not.toHaveBeenCalled();
  mocked(getApp).mockImplementationOnce(() => {
    throw { code: 'app/no-app' };
  });
  expect(getDefaultFirebaseApp).toThrow(FirebaseError);
  mocked(getApp).mockReturnValue(app);
  expect(getDefaultFirebaseApp()).toBe(app);
});

it('shares the default app and exposes modular auth operations and unsubscribe', async () => {
  const unsubscribe = jest.fn();
  mocked(auth.onAuthStateChanged).mockReturnValueOnce(unsubscribe);
  const callback = jest.fn();
  onAuthStateChanged(callback)();
  expect(auth.onAuthStateChanged).toHaveBeenCalledWith(authClient, callback);
  expect(unsubscribe).toHaveBeenCalledTimes(1);
  await sendPasswordResetEmail('synthetic@example.test');
  await signOut();
  expect(auth.getAuth).toHaveBeenCalledWith(app);
  expect(auth.sendPasswordResetEmail).toHaveBeenCalledWith(authClient, 'synthetic@example.test');
  expect(auth.signOut).toHaveBeenCalledWith(authClient);
  mocked(database.get).mockResolvedValueOnce(snapshot(null));
  await expect(client.readDefaultData(FB_PATH.DEFAULT_DATA_BANKS)).resolves.toBeNull();
  expect(database.getDatabase).toHaveBeenCalledWith(app);
});

it('distinguishes denied and missing reads without exposing SDK details', async () => {
  const cause = { code: 'database/permission-denied', message: 'private-path' };
  mocked(database.get).mockResolvedValueOnce(snapshot(null)).mockRejectedValueOnce(cause);
  await expect(client.readUserData(uid, 'profile')).resolves.toBeNull();
  await expect(client.readUserData(uid, 'profile')).rejects.toMatchObject({
    code: cause.code,
    service: 'database',
    operation: 'readUser',
    cause,
    message: 'Firebase operation failed.',
  });
});

it('rejects wrong identity, absent identity, and out-of-scope paths before dispatch', async () => {
  await expect(client.setUserData('other', 'profile', {})).rejects.toMatchObject({
    code: 'auth/session-changed',
  });
  await expect(client.setUserData(uid, '../settings', {})).rejects.toMatchObject({
    code: 'database/invalid-path',
  });
  await expect(client.readDefaultData('users/synthetic/profile')).rejects.toMatchObject({
    code: 'database/invalid-path',
  });
  currentUser = null;
  await expect(client.removeUserData(uid, 'profile')).rejects.toMatchObject({
    code: 'auth/no-user',
  });
  expect(database.ref).not.toHaveBeenCalled();
});

it('keeps set, update and delete payloads including an atomic multi-location delete', async () => {
  const payload = convertDataToFb({
    _status: 'updated',
    _changed: 'amount',
    nested: { nil: null, flag: false, count: 0 },
    list: [1, null],
    undefinedValue: undefined,
  });
  const expected = { ...payload, _status: undefined, _changed: undefined };
  await client.setUserData(uid, 'transactions/t1', payload);
  await client.updateUserData(uid, 'transactions/t1', payload);
  await client.removeUserData(uid, 'transactions/t2');
  await client.removeUserLocations(uid, ['transactions/t1', 'transactions/t2']);
  await client.removeUserLocations(uid, { 'accounts/a1': null });
  expect(database.set).toHaveBeenCalledWith(reference, expected);
  expect(database.update).toHaveBeenNthCalledWith(1, reference, expected);
  expect(database.remove).toHaveBeenCalledWith(reference);
  expect(database.ref).toHaveBeenNthCalledWith(4, db, '/');
  expect(database.update).toHaveBeenNthCalledWith(2, reference, {
    [`users/${uid}/transactions/t1`]: null,
    [`users/${uid}/transactions/t2`]: null,
  });
  expect(database.update).toHaveBeenNthCalledWith(3, reference, {
    [`users/${uid}/accounts/a1`]: null,
  });
});

it('ignores an A→B→A stale value and returns the SDK unsubscribe', () => {
  const unsubscribe = jest.fn();
  mocked(database.onValue).mockReturnValueOnce(unsubscribe);
  const onData = jest.fn();
  const onError = jest.fn();
  const stop = client.subscribeToUserData(uid, '', onData, onError);
  const [, deliver, cancel] = mocked(database.onValue).mock.calls[0];
  expect(database.ref).toHaveBeenCalledWith(db, `users/${uid}`);
  deliver(snapshot(null));
  const cancellation: unknown = cancel;
  if (typeof cancellation !== 'function') throw new Error('Expected cancellation callback');
  cancellation(Object.assign(new Error('private'), { code: 'database/permission-denied' }));
  expect(onData).toHaveBeenCalledWith(null);
  expect(onError).toHaveBeenLastCalledWith(
    expect.objectContaining({ code: 'database/permission-denied' }),
  );
  emitIdentity(user('synthetic-b'));
  emitIdentity(user(uid));
  deliver(snapshot({ stale: true }));
  expect(onData).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenLastCalledWith(
    expect.objectContaining({ code: 'auth/session-changed' }),
  );
  stop();
  stop();
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});

it('reports the original read timeout without converting it into missing data', async () => {
  await expect(readSessionData(new Promise(() => {}), 1)).rejects.toMatchObject({
    code: 'session/read-timeout',
  });
});
