import { isEqual } from 'lodash';
import { COLOR_SCHEME } from 'resources/theme/constants';
import { isPlainRecord } from 'core/storage/zustand.adapter';
import defaults from '../constants/settings.defaults';
import type { TSettings } from '../types/settings.types';

const stringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const arrayReaders: Record<string, (value: unknown[]) => unknown[] | undefined> = {
  homeWidgetOrder: (rows) => {
    const keys = new Set(defaults.appearance.homeWidgetOrder.map((widget) => widget.key));
    if (
      !rows.every(
        (row): row is Record<string, unknown> =>
          isPlainRecord(row) &&
          typeof row.key === 'string' &&
          keys.has(row.key) &&
          typeof row.label === 'string' &&
          typeof row.isActive === 'boolean',
      )
    ) {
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

export function mergeSettings(current: TSettings, patch: unknown): TSettings {
  // Only the known settings shape and validated replacements can reach the result.
  return mergeGroup(current, settingsShape, patch) as TSettings;
}

export function withoutPin(settings: TSettings) {
  const { biometricEnabled } = settings.security;
  return { ...settings, security: { biometricEnabled } };
}
