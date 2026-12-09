/**
 * Find object in array with @param
 * Return value, if @param id is valid string
 *
 * @param id is string
 */

export function findObjectInArrayById<T extends { id: string }>(array: T[], id: string) {
  const idIndex = array.map((x) => x.id).indexOf(id);
  return {
    idx: idIndex,
    value: array[idIndex],
  };
}

export function getKeyByValue(obj?: Record<string, string>, value?: any): string {
  const keys = Object.keys(obj || {}) as Array<keyof Record<string, string>>;
  for (const key of keys) {
    if (obj?.[key] === value) {
      return key;
    }
  }
  return '';
}

export const sortDataByKey = (property: string) => (a: any, b: any) => {
  const valueA = typeof a[property] === 'string' ? a[property].toLowerCase() : a[property];
  const valueB = typeof b[property] === 'string' ? b[property].toLowerCase() : b[property];

  if (valueA == null) return 1;
  if (valueB == null) return -1;

  if (typeof valueA === 'number' && typeof valueB === 'number') {
    return valueA - valueB;
  }

  return String(valueA).localeCompare(String(valueB));
};

export function normalizeText(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
