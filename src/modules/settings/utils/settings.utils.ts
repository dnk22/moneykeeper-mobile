import { isEqual } from 'lodash';
import { COLOR_SCHEME } from 'resources/theme/constants';
import { isPlainRecord } from 'core/utils/record';
import defaults from '../constants/settings.defaults';
import type { TSettings } from '../types/settings.types';

const stringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const isWidgetEntry = (row: unknown): row is { key: string; label: string; isActive: boolean } =>
  isPlainRecord(row) &&
  typeof row.key === 'string' &&
  typeof row.label === 'string' &&
  typeof row.isActive === 'boolean';

const arrayReaders: Record<string, (value: unknown[]) => unknown[] | undefined> = {
  homeWidgetOrder: (rows) => {
    const keys = new Set(defaults.appearance.homeWidgetOrder.map((widget) => widget.key));
    if (!rows.every(isWidgetEntry) || !rows.every((row) => keys.has(row.key))) {
      return undefined;
    }
    return rows.map((row) => ({ key: row.key, label: row.label, isActive: row.isActive }));
  },
  sortOrder: (rows) => (rows.every(stringArray) ? rows.map((row) => [...row]) : undefined),
  sortOrderInGroup: (groups) => {
    if (
      !groups.every(
        (group): group is { key: string; value: string[] }[] =>
          Array.isArray(group) &&
          group.every(
            (row) => isPlainRecord(row) && typeof row.key === 'string' && stringArray(row.value),
          ),
      )
    ) {
      return undefined;
    }
    return groups.map((group) => group.map((row) => ({ key: row.key, value: [...row.value] })));
  },
};

const options: Record<string, readonly (string | number)[]> = {
  orderBy: ['categoryName', 'lastUseAt', 'useCount'],
  quickSelectBy: ['lastUseAt', 'useCount'],
  color: Object.values(COLOR_SCHEME),
};

function mergeGroup(
  current: Record<string, unknown>,
  shape: Record<string, unknown>,
  patch: unknown,
) {
  if (!isPlainRecord(patch)) return current;
  let result = current;
  for (const [key, sample] of Object.entries(shape)) {
    const value = patch[key];
    if (value === undefined || value === current[key]) continue;

    let next: unknown;
    if (isPlainRecord(sample)) {
      const branch = current[key];
      if (isPlainRecord(branch)) next = mergeGroup(branch, sample, value);
    } else if (Array.isArray(sample)) {
      if (Array.isArray(value)) {
        const parsed = arrayReaders[key]?.(value);
        if (parsed && !isEqual(parsed, current[key])) next = parsed;
      }
    } else if (
      typeof value === typeof sample &&
      (typeof value !== 'number' || Number.isFinite(value)) &&
      (!options[key] || options[key].some((option) => option === value))
    ) {
      next = value;
    }

    if (next !== undefined && next !== current[key]) {
      if (result === current) result = { ...current };
      result[key] = next;
    }
  }
  return result;
}

const settingsShape = { ...defaults, categories: { ...defaults.categories, isGridView: false } };

function isStoredGroup(shape: Record<string, unknown>, value: unknown): boolean {
  if (!isPlainRecord(value)) return false;
  return Object.entries(shape).every(([key, sample]) => {
    if (!Object.hasOwn(value, key)) return true; // A valid v1 snapshot may omit newly added fields.
    const field = value[key];
    if (isPlainRecord(sample)) return isStoredGroup(sample, field);
    if (Array.isArray(sample)) {
      if (!Array.isArray(field)) return false;
      if (key === 'homeWidgetOrder') return field.every(isWidgetEntry);
      return arrayReaders[key]?.(field) !== undefined;
    }
    // Older choices can be ignored by merge. A malformed known field protects the original bytes.
    return typeof field === typeof sample && (typeof field !== 'number' || Number.isFinite(field));
  });
}

export function isStoredSettingsPatch(value: unknown): boolean {
  return isStoredGroup(settingsShape, value);
}

export function mergeSettings(current: TSettings, patch: unknown): TSettings {
  // Only the known settings shape and validated replacements can reach the result.
  return mergeGroup(current, settingsShape, patch) as TSettings;
}

export function withoutPin(settings: TSettings) {
  const { biometricEnabled } = settings.security;
  return { ...settings, security: { biometricEnabled } };
}
