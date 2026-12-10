/** Existing bank/contact LIKE behavior: non-alphanumeric characters match a single character. */
export function sanitizeSearchPattern(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, '_');
}
