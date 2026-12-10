let authFailureHandler: (() => void) | undefined;

export function setAuthFailureHandler(handler: () => void): void {
  authFailureHandler = handler;
}

export function notifyAuthFailure(): void {
  authFailureHandler?.();
}
