export class FirebaseError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly service?: 'app' | 'auth' | 'database',
    public readonly operation?: string,
    cause?: unknown,
  ) {
    super(message);
    this.name = 'FirebaseError';
    if (cause !== undefined) Object.defineProperty(this, 'cause', { value: cause });
  }
}

export function normalizeFirebaseError(
  error: unknown,
  service: 'app' | 'auth' | 'database',
  operation: string,
): FirebaseError {
  if (error instanceof FirebaseError) return error;
  const code =
    typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code
      : 'unknown';
  return new FirebaseError(code, 'Firebase operation failed.', service, operation, error);
}
