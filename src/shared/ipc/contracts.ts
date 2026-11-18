import { z } from 'zod';
import { aiProviderDescriptorSchema, listProvidersInputSchema } from '../contracts/ai';
import { appInfoSchema } from '../contracts/app';
import {
  listSessionsInputSchema,
  sendMessageInputSchema,
  sendMessageOutputSchema,
  sessionDetailSchema,
  sessionIdInputSchema,
  sessionSummarySchema,
  usageStatsSchema,
} from '../contracts/sessions';
import { appSettingsSchema, updateSettingsInputSchema } from '../contracts/settings';
import type { IpcChannel } from './channels';

export interface IpcContract {
  input: z.ZodType;
  output: z.ZodType;
}

/**
 * Single source of truth for IPC: the main process validates every payload against
 * `input` and every response against `output`; the renderer derives its types from it.
 * Channels without a payload use `z.undefined()`.
 */
export const ipcContracts = {
  'app:get-info': { input: z.undefined(), output: appInfoSchema },
  'settings:get': { input: z.undefined(), output: appSettingsSchema },
  'settings:update': { input: updateSettingsInputSchema, output: appSettingsSchema },
  'ai:list-providers': {
    input: listProvidersInputSchema,
    output: z.array(aiProviderDescriptorSchema),
  },
  'assistant:send': { input: sendMessageInputSchema, output: sendMessageOutputSchema },
  'sessions:list': { input: listSessionsInputSchema, output: z.array(sessionSummarySchema) },
  'sessions:get': { input: sessionIdInputSchema, output: sessionDetailSchema },
  'sessions:delete': {
    input: sessionIdInputSchema,
    output: z.strictObject({ deleted: z.boolean() }),
  },
  'stats:get': { input: z.undefined(), output: usageStatsSchema },
} as const satisfies Record<IpcChannel, IpcContract>;

type Contracts = typeof ipcContracts;

/** What the caller sends. */
export type IpcInput<C extends IpcChannel> = z.input<Contracts[C]['input']>;
/** What the handler receives after validation. */
export type IpcParsedInput<C extends IpcChannel> = z.output<Contracts[C]['input']>;
/** What the caller receives. */
export type IpcOutput<C extends IpcChannel> = z.output<Contracts[C]['output']>;

/** Argument tuple for invoking a channel: the payload is optional when the schema allows `undefined`. */
export type IpcArgs<C extends IpcChannel> =
  undefined extends IpcInput<C> ? [input?: IpcInput<C>] : [input: IpcInput<C>];
