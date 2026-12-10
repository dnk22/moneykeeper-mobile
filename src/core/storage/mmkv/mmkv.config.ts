// The existing React Native/Babel lookup does not need Node process types.
declare const process: { readonly env: { readonly MMKV_ENCRYPTION_KEY?: string } };

// Preserve the installed file identity and existing static key source. Do not
// substitute or generate a key when the build has not provided one.
export const getMMKVConfiguration = () => ({
  id: 'money-keeper-storage',
  encryptionKey: process.env.MMKV_ENCRYPTION_KEY,
});
