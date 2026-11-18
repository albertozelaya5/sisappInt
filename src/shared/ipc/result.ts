export type IpcErrorCode =
  'VALIDATION_ERROR' | 'FORBIDDEN' | 'NOT_FOUND' | 'PROVIDER_ERROR' | 'INTERNAL_ERROR';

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
