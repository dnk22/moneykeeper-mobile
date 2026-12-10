import type { RecordStatus } from '../schema/record.schema';

// Preserve the local record and queued payload contracts during the storage cutover.
export function columnNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value || 0 : null;
}

export function columnBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (value === 0 || value === 1) return Boolean(value);
  return null;
}

export function columnText(value: unknown, trim = false): string | null {
  if (typeof value !== 'string') return null;
  return trim ? value.trim() : value;
}

export function columnDate(value: unknown): number | null {
  if (
    !value ||
    !(value instanceof Date || typeof value === 'number' || typeof value === 'string')
  ) {
    return null;
  }
  return columnNumber(new Date(value).getTime());
}

export function updatedSyncMetadata(
  previous: { _status: RecordStatus; _changed: string },
  previousValues: Readonly<Record<string, unknown>>,
  patch: Readonly<Record<string, unknown>>,
  orderedColumns: string[],
) {
  const changed = new Set(previous._changed ? previous._changed.split(',') : []);
  let status = previous._status;
  for (const field of orderedColumns) {
    if (Object.hasOwn(patch, field) && previousValues[field] !== patch[field]) {
      changed.add(field);
      if (status !== 'created') status = 'updated';
    }
  }
  return { _status: status, _changed: [...changed].join(',') };
}
