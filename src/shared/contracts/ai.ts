import { z } from 'zod';

export const aiProviderKindSchema = z.enum(['local', 'remote']);

export const aiProviderStateSchema = z.enum(['ready', 'not-installed', 'signed-out', 'error']);
export type AiProviderState = z.infer<typeof aiProviderStateSchema>;

export const aiModelOptionSchema = z.strictObject({
  id: z.string(),
  label: z.string(),
  description: z.string(),
});

export const aiProviderDescriptorSchema = z.strictObject({
  id: z.string(),
  label: z.string(),
  kind: aiProviderKindSchema,
  description: z.string(),
  state: aiProviderStateSchema,
  /** User-facing explanation of `state`, e.g. what to do to fix it. */
  stateDetail: z.string(),
  models: z.array(aiModelOptionSchema),
});

export type AiProviderDescriptor = z.infer<typeof aiProviderDescriptorSchema>;
export type AiModelOption = z.infer<typeof aiModelOptionSchema>;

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
