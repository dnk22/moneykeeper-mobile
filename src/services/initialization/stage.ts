/** A safe user-facing stage label with the original error retained for debugging. */
export class InitializationStageError extends Error {
  constructor(
    readonly stage: string,
    readonly original: unknown,
  ) {
    super(`Initialization failed: ${stage}`);
    this.name = 'InitializationStageError';
  }
}

export async function withInitializationStage<T>(
  stage: string,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof InitializationStageError) throw error;
    throw new InitializationStageError(stage, error);
  }
}
