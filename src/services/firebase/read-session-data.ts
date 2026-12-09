/** Bootstrap reads can remain pending while Realtime Database is offline. */
export async function readSessionData<T>(request: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Session data request timed out')), 15000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
