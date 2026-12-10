import { getSecureItem, removeSecureItem, setSecureItem } from '../keychain/keychain.client';
import { StorageError } from '../shared/storage.error';

type ServiceOptions = { service: string };

const mockRead = jest.fn<Promise<unknown>, [ServiceOptions]>();
const mockWrite = jest.fn<Promise<unknown>, [string, string, ServiceOptions]>();
const mockRemove = jest.fn<Promise<unknown>, [ServiceOptions]>();

// Mock the native boundary's runtime results, not the declared storage enum.
// Keychain 10.0.0 on iOS emits "keychain", which is not in that enum.
jest.mock('react-native-keychain', () => ({
  getGenericPassword: (...args: [ServiceOptions]) => mockRead(...args),
  setGenericPassword: (...args: [string, string, ServiceOptions]) => mockWrite(...args),
  resetGenericPassword: (...args: [ServiceOptions]) => mockRemove(...args),
}));

const service = 'synthetic-keychain-service';
const result = { service, storage: 'keychain' };
const value = 'synthetic-value';

beforeEach(() => {
  mockRead.mockReset();
  mockWrite.mockReset();
  mockRemove.mockReset();
});

it('reads an unchanged string from the requested service with default options', async () => {
  mockRead.mockResolvedValue({ ...result, username: 'username', password: value });

  await expect(getSecureItem(service)).resolves.toBe(value);
  expect(mockRead).toHaveBeenCalledWith({ service });
});

it('returns undefined only for the SDK not-found result', async () => {
  mockRead.mockResolvedValue(false);

  await expect(getSecureItem(service)).resolves.toBeUndefined();
});

it('preserves an existing empty string rather than treating it as missing', async () => {
  mockRead.mockResolvedValue({ ...result, username: 'username', password: '' });

  await expect(getSecureItem(service)).resolves.toBe('');
});

it.each([
  { ...result, username: 'username' },
  { ...result, username: 'username', password: 42 },
  { ...result, service: 'different-service', password: value },
  null,
  undefined,
])('rejects malformed read acknowledgments', async (credentials) => {
  mockRead.mockResolvedValue(credentials);

  await expect(getSecureItem(service)).rejects.toMatchObject({
    code: 'INVALID_DATA',
    operation: 'read',
  });
});

it('writes the unchanged username and string with only the service option', async () => {
  mockWrite.mockResolvedValue(result);

  await expect(setSecureItem(service, value)).resolves.toBeUndefined();
  expect(mockWrite).toHaveBeenCalledWith('username', value, { service });
  expect(mockRead).not.toHaveBeenCalled();
});

it.each([false, true, null, { ...result, service: 'different-service' }])(
  'rejects an unverified write result',
  async (acknowledgment) => {
    mockWrite.mockResolvedValue(acknowledgment);

    await expect(setSecureItem(service, value)).rejects.toMatchObject({
      code: 'WRITE_FAILED',
      operation: 'write',
    });
  },
);

it('accepts verified reset success, including when the native item was absent', async () => {
  mockRemove.mockResolvedValue(true);

  await expect(removeSecureItem(service)).resolves.toBeUndefined();
  expect(mockRemove).toHaveBeenCalledWith({ service });
  expect(mockRead).not.toHaveBeenCalled();
});

it.each([false, null, undefined])('rejects an unverified reset result', async (acknowledgment) => {
  mockRemove.mockResolvedValue(acknowledgment);

  await expect(removeSecureItem(service)).rejects.toMatchObject({
    code: 'REMOVE_FAILED',
    operation: 'remove',
  });
});

it.each([
  ['read', 'READ_FAILED', mockRead, () => getSecureItem(service)],
  ['write', 'WRITE_FAILED', mockWrite, () => setSecureItem(service, value)],
  ['remove', 'REMOVE_FAILED', mockRemove, () => removeSecureItem(service)],
] as const)(
  'wraps a rejected SDK %s without exposing its message',
  async (operation, code, call, invoke) => {
    const cause = new Error('synthetic private diagnostic');
    call.mockRejectedValue(cause);

    const resultPromise = invoke();
    await expect(resultPromise).rejects.toBeInstanceOf(StorageError);
    await expect(resultPromise).rejects.toMatchObject({ code, operation, cause });
    await expect(resultPromise).rejects.not.toThrow(cause.message);
  },
);
