import type { StateStorage } from 'zustand/middleware';
import { storageService } from './index';

export const zustandStorage: StateStorage = {
  getItem: (name) => storageService.getItem(name) ?? null,
  setItem: (name, value) => storageService.setItem(name, value),
  removeItem: (name) => storageService.removeItem(name),
};

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function isRecordKey(key: string) {
  return key !== '__proto__' && key !== 'constructor' && key !== 'prototype';
}

export function reportHydrationError(_state: unknown, error?: unknown) {
  if (error) console.warn('MoneyKeeper could not hydrate local preferences.');
}
