import { ipcContracts, type IpcArgs, type IpcOutput } from '@shared/ipc/contracts';
import type { IpcChannel } from '@shared/ipc/channels';
import type { IpcResult } from '@shared/ipc/result';
import { AiProviderRegistry } from '../ai/ai-provider-registry';
import { EchoProvider } from '../ai/providers/echo-provider';
import { openDatabase } from '../database/database';
import { toIpcError } from '../ipc/error-mapping';
import { createIpcHandlers } from '../ipc/handlers';
import { createMainServices } from '../services';
import { FakeProvider } from './fake-provider';

/**
 * A fresh in-memory database with every migration applied, the real services, and an
 * `invoke` that runs the same validate → handle → validate → map-errors path as IPC.
 */
export function createTestApp() {
  const database = openDatabase(':memory:');
  const services = createMainServices(database, {
    claudeCodeWorkdir: '',
    aiProviders: new AiProviderRegistry().register(new EchoProvider()).register(new FakeProvider()),
  });
  const handlers = createIpcHandlers(services);

  async function invoke<C extends IpcChannel>(
    channel: C,
    ...args: IpcArgs<C>
  ): Promise<IpcResult<IpcOutput<C>>> {
    const contract = ipcContracts[channel];
    const input = contract.input.safeParse(args[0]);
    if (!input.success) {
      return { ok: false, error: { code: 'VALIDATION_ERROR', message: input.error.message } };
    }
    try {
      const handler = handlers[channel] as (payload: unknown) => unknown;
      const output: unknown = await handler(input.data);
      return { ok: true, data: contract.output.parse(output) as IpcOutput<C> };
    } catch (error) {
      const mapped = toIpcError(error);
      if (mapped) return { ok: false, error: mapped };
      throw error;
    }
  }

  /** Like `invoke`, but returns the data and fails the test on an error result. */
  async function call<C extends IpcChannel>(
    channel: C,
    ...args: IpcArgs<C>
  ): Promise<IpcOutput<C>> {
    const result = await invoke(channel, ...args);
    if (!result.ok)
      throw new Error(`${channel} failed: ${result.error.code} ${result.error.message}`);
    return result.data;
  }

  const close = () => {
    database.close();
  };

  return { database, db: database.db, services, invoke, call, close };
}
