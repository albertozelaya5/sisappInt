export type IpcErrorCode =
  | 'VALIDATION_ERROR'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  /** Unique constraint: a record with the same value already exists. */
  | 'CONFLICT'
  | 'PROVIDER_ERROR'
  /** The database is locked by another operation; safe to retry. */
  | 'DATABASE_BUSY'
  | 'DATABASE_ERROR'
  | 'INTERNAL_ERROR';

/** Codes worth retrying automatically; every other failure needs the user. */
export const RETRYABLE_ERROR_CODES: ReadonlySet<IpcErrorCode> = new Set<IpcErrorCode>([
  'DATABASE_BUSY',
  'INTERNAL_ERROR',
]);

export interface IpcErrorPayload {
  code: IpcErrorCode;
  message: string;
  /** Human-readable validation issues, e.g. `message: Too long`. */
  issues?: string[];
}

/**
 * Errors thrown inside `ipcMain.handle` lose their shape when they cross the bridge,
 * so handlers always resolve with this envelope instead.
 */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcErrorPayload };
