import { z } from 'zod';
import { timestampSchema } from './common';

export const aiProviderKindSchema = z.enum(['local', 'remote']);

export const aiProviderStateSchema = z.enum(['ready', 'not-installed', 'signed-out', 'error']);
export type AiProviderState = z.infer<typeof aiProviderStateSchema>;

export const providerIdSchema = z
  .string()
  .regex(/^[a-z0-9-]{1,64}$/, 'Provider ids are lowercase letters, digits and dashes.');

export const aiModelOptionSchema = z.strictObject({
  id: z.string(),
  label: z.string(),
  description: z.string(),
});

/** Stored per provider in `ai_provider_configs`. */
export const aiProviderConfigSchema = z.strictObject({
  providerId: providerIdSchema,
  /** `null` = the provider's default model. */
  model: z.string().min(1).max(64).nullable(),
  /** API key for API providers; stored in the main process, never sent to the renderer. */
  apiKey: z.string().max(500).nullable(),
  /** Endpoint override (Ollama, Gemini, OpenRouter…); `null` = the provider default. */
  baseUrl: z.string().max(500).nullable(),
  timeoutSeconds: z
    .number()
    .int()
    .min(10, 'Use at least 10 seconds.')
    .max(600, 'Use at most 600 seconds.'),
  enabled: z.boolean(),
  updatedAt: timestampSchema.nullable(),
});

/** The descriptor shape used by `ai:list-providers`: the API key is masked as `hasApiKey`. */
export const aiProviderDescriptorConfigSchema = aiProviderConfigSchema
  .omit({ apiKey: true })
  .extend({ hasApiKey: z.boolean() });
export type AiProviderDescriptorConfig = z.infer<typeof aiProviderDescriptorConfigSchema>;

/** Masks a stored config for IPC output. */
export function toDescriptorConfig(config: AiProviderConfig): AiProviderDescriptorConfig {
  const { apiKey, ...rest } = config;
  return { ...rest, hasApiKey: Boolean(apiKey) };
}

export const updateAiProviderConfigInputSchema = aiProviderConfigSchema
  .pick({ model: true, baseUrl: true, apiKey: true, timeoutSeconds: true, enabled: true })
  .partial()
  .extend({ providerId: providerIdSchema });

export const aiProviderDescriptorSchema = z.strictObject({
  id: providerIdSchema,
  label: z.string(),
  kind: aiProviderKindSchema,
  description: z.string(),
  state: aiProviderStateSchema,
  /** User-facing explanation of `state`, e.g. what to do to fix it. */
  stateDetail: z.string(),
  models: z.array(aiModelOptionSchema),
  defaultModel: z.string(),
  config: aiProviderDescriptorConfigSchema,
});

export type AiProviderDescriptor = z.infer<typeof aiProviderDescriptorSchema>;
export type AiModelOption = z.infer<typeof aiModelOptionSchema>;
export type AiProviderConfig = z.infer<typeof aiProviderConfigSchema>;
export type UpdateAiProviderConfigInput = z.infer<typeof updateAiProviderConfigInputSchema>;

export const listProvidersInputSchema = z
  .strictObject({ refresh: z.boolean().optional() })
  .optional();

export const aiMessageSchema = z.strictObject({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(100_000),
});

export const aiCompletionRequestSchema = z.strictObject({
  system: z.string().max(20_000).optional(),
  messages: z.array(aiMessageSchema).min(1).max(200),
});

export const aiCompletionResultSchema = z.strictObject({
  providerId: z.string(),
  model: z.string(),
  text: z.string(),
});

export type AiMessage = z.infer<typeof aiMessageSchema>;
export type AiCompletionRequest = z.infer<typeof aiCompletionRequestSchema>;
export type AiCompletionResult = z.infer<typeof aiCompletionResultSchema>;
