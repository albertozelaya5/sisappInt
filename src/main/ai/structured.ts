import type { z } from 'zod';
import type { AiCompletionRequest, AiMessage, AiModelOption } from '@shared/contracts/ai';
import { AiProviderError, type AiProvider } from './ai-provider';

/** Parses a JSON object out of a provider reply: direct, fenced, or bare-object. */
function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const candidates = fenced ? [fenced[1] ?? '', text] : [text];
  for (const candidate of candidates) {
    const trimmed = candidate.trim();
    if (trimmed === '') continue;
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      const start = trimmed.indexOf('{');
      const end = trimmed.lastIndexOf('}');
      if (start >= 0 && end > start) {
        try {
          return JSON.parse(trimmed.slice(start, end + 1)) as unknown;
        } catch {
          // Try the next candidate.
        }
      }
    }
  }
  return undefined;
}

/**
 * Asks the provider for a JSON object validated by `schema` (docs/PHASE-4-PLAN.md D3).
 * One repair retry after parse/validation failures, then an `AiProviderError`.
 */
export async function completeStructured<T extends z.ZodType>(
  target: { provider: AiProvider; model: AiModelOption },
  request: AiCompletionRequest,
  schema: T,
  options: { timeoutMs?: number } = {},
): Promise<z.output<T>> {
  const system = `${request.system ?? ''}\n\nReply with ONLY a JSON object matching the required schema. No prose, no markdown fences, no explanation.`;
  const messages: AiMessage[] = [...request.messages];

  for (const isRetry of [false, true]) {
    if (isRetry) {
      messages.push({
        role: 'user',
        content:
          'Your previous reply was not valid JSON or did not match the required schema. Reply with ONLY the JSON object, nothing else.',
      });
    }
    const text = (
      await target.provider.complete(
        { system, messages },
        {
          model: target.model.id,
          ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
        },
      )
    ).text;
    const result = schema.safeParse(extractJson(text));
    if (result.success) return result.data;
  }
  throw new AiProviderError('The model did not return a valid structured response.');
}
