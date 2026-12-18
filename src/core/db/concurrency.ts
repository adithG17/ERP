export class ConflictError extends Error {
  public readonly statusCode = 409;

  constructor(
    message = "This record was modified by another user. Please refresh and review before saving."
  ) {
    super(message);
    this.name = "ConflictError";
  }
}

export function assertUpdatedRow<T>(rows: T[], conflictMessage?: string): T {
  if (rows.length === 0) {
    throw new ConflictError(conflictMessage);
  }
  return rows[0];
}
