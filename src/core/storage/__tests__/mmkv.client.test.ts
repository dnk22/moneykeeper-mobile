const TEST_KEY = 'fixture:sample';
const TEST_CONFIG = { id: 'money-keeper-storage', encryptionKey: 'fixture-key' };
const nativeCause = () => new Error('synthetic native detail');

let client: typeof import('../mmkv/mmkv.client');
let stored: Map<string, string | number>;
let native: ReturnType<typeof makeNativeFixture>;
const mockCreateMMKV = jest.fn();
const mockLoadSDK = jest.fn();

function makeNativeFixture() {
  return {
    getString: jest.fn((key: string) => {
      const value = stored.get(key);
      return typeof value === 'string' ? value : undefined;
    }),
    contains: jest.fn((key: string) => stored.has(key)),
    set: jest.fn((key: string, value: string) => {
      stored.set(key, value);
    }),
    remove: jest.fn((key: string) => stored.delete(key)),
  };
}

beforeEach(() => {
  jest.resetModules();
  stored = new Map();
  native = makeNativeFixture();
  mockCreateMMKV.mockReset().mockReturnValue(native);
  mockLoadSDK.mockReset();
  jest.doMock('react-native-mmkv', () => {
    mockLoadSDK();
    return { createMMKV: mockCreateMMKV };
  });
  jest.doMock('../mmkv/mmkv.config', () => ({ getMMKVConfiguration: () => TEST_CONFIG }));
  client = jest.requireActual<typeof import('../mmkv/mmkv.client')>('../mmkv/mmkv.client');
});

function assertFailure(operation: () => unknown, expected: object) {
  expect(operation).toThrow(expect.objectContaining({ name: 'StorageError', ...expected }));
}

it('loads the native module lazily and initializes just once with the unchanged config', () => {
  expect(mockLoadSDK).not.toHaveBeenCalled();
  expect(mockCreateMMKV).not.toHaveBeenCalled();
  expect(client.getItem(TEST_KEY)).toBeUndefined();
  expect(mockLoadSDK).toHaveBeenCalledTimes(1);
  expect(mockCreateMMKV).toHaveBeenCalledTimes(1);
  expect(mockCreateMMKV).toHaveBeenCalledWith(TEST_CONFIG);
  expect(client.containsItem(TEST_KEY)).toBe(false);
  client.setItem(TEST_KEY, '');
  native.contains.mockClear();
  expect(client.getItem(TEST_KEY)).toBe('');
  expect(native.contains).not.toHaveBeenCalled();
  expect(client.containsItem(TEST_KEY)).toBe(true);
  expect(mockCreateMMKV).toHaveBeenCalledTimes(1);
});

it('preserves an initialization failure and does not retry with other settings', () => {
  const cause = nativeCause();
  mockCreateMMKV.mockImplementationOnce(() => {
    throw cause;
  });

  const failure = { code: 'INITIALIZATION_FAILED', operation: 'initialize', cause };
  assertFailure(() => client.getItem(TEST_KEY), failure);
  assertFailure(() => client.setItem(TEST_KEY, 'fixture-value'), failure);
  expect(mockCreateMMKV).toHaveBeenCalledTimes(1);
  expect(native.set).not.toHaveBeenCalled();
});

it('normalizes errors raised while the native module evaluates', () => {
  const cause = nativeCause();
  mockLoadSDK.mockImplementationOnce(() => {
    throw cause;
  });

  assertFailure(() => client.getItem(TEST_KEY), {
    code: 'INITIALIZATION_FAILED',
    operation: 'initialize',
    cause,
  });
  expect(mockCreateMMKV).not.toHaveBeenCalled();
});

it('does not turn a present unreadable or non-string value into missing data', () => {
  stored.set(TEST_KEY, 42);

  assertFailure(() => client.getItem(TEST_KEY), { code: 'INVALID_DATA', operation: 'read' });
  expect(stored.get(TEST_KEY)).toBe(42);
});

it('normalizes failures from both the value read and key presence check', () => {
  const cause = nativeCause();
  native.getString.mockImplementationOnce(() => {
    throw cause;
  });
  assertFailure(() => client.getItem(TEST_KEY), { code: 'READ_FAILED', operation: 'read', cause });

  native.contains.mockImplementation(() => {
    throw cause;
  });
  assertFailure(() => client.getItem(TEST_KEY), { code: 'READ_FAILED', operation: 'read', cause });
  assertFailure(() => client.containsItem(TEST_KEY), {
    code: 'READ_FAILED',
    operation: 'contains',
    cause,
  });
});

it('keeps the original write failure as a cause without exposing it in the public message', () => {
  const cause = nativeCause();
  native.set.mockImplementationOnce(() => {
    throw cause;
  });

  assertFailure(() => client.setItem(TEST_KEY, 'fixture-value'), {
    code: 'WRITE_FAILED',
    operation: 'write',
    cause,
    message: 'Stored data could not be written.',
  });
});

it('only removes the requested key and treats an already missing key as normal', () => {
  stored.set(TEST_KEY, 'fixture-value').set('unrelated', 'keep');
  expect(client.removeItem(TEST_KEY)).toBeUndefined();
  expect(client.removeItem(TEST_KEY)).toBeUndefined();
  expect(stored).toEqual(new Map([['unrelated', 'keep']]));
});

it('rejects when native remove returns false and the requested key is still present', () => {
  stored.set(TEST_KEY, 'fixture-value');
  native.remove.mockReturnValueOnce(false);

  assertFailure(() => client.removeItem(TEST_KEY), {
    code: 'REMOVE_FAILED',
    operation: 'remove',
  });
  expect(stored.has(TEST_KEY)).toBe(true);
});

it('does not misreport a thrown remove as successful absence', () => {
  const cause = nativeCause();
  native.remove.mockImplementationOnce(() => {
    throw cause;
  });

  assertFailure(() => client.removeItem(TEST_KEY), {
    code: 'REMOVE_FAILED',
    operation: 'remove',
    cause,
  });
  expect(native.contains).not.toHaveBeenCalled();
});
