const ID_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ID_LENGTH = 16;

// Local row IDs keep their previous Firebase-safe format. Explicit remote IDs
// take precedence at callers. This is an identifier, not an auth secret.
export const createLocalRecordId = (): string => {
  const environment: object = globalThis;
  const crypto = 'crypto' in environment ? environment.crypto : undefined;
  if (
    typeof crypto !== 'object' ||
    crypto === null ||
    !('getRandomValues' in crypto) ||
    typeof crypto.getRandomValues !== 'function'
  ) {
    return Array.from(
      { length: ID_LENGTH },
      () => ID_ALPHABET[Math.floor(Math.random() * ID_ALPHABET.length)],
    ).join('');
  }

  const bytes = new Uint8Array(24);
  let result = '';
  while (result.length < ID_LENGTH) {
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      // 248 is a multiple of 62. Discard the tail to avoid modulo bias.
      if (byte < 248) {
        result += ID_ALPHABET[byte % ID_ALPHABET.length];
        if (result.length === ID_LENGTH) {
          return result;
        }
      }
    }
  }
  return result;
};
