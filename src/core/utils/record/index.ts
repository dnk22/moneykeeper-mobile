export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function isRecordKey(key: string) {
  return key !== '__proto__' && key !== 'constructor' && key !== 'prototype';
}
