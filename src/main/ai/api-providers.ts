import type { AiCompletionRequest, AiCompletionResult, AiModelOption } from '@shared/contracts/ai';
import type { AiCompletionOptions, AiProvider, AiProviderStatus } from './ai-provider';
import { AiProviderError } from './ai-provider';
import type { AiProviderConfigsRepository } from '../database/repositories/ai-provider-configs-repository';

export const OPENAI_MODELS: AiModelOption[] = [
  { id: 'gpt-4o', label: 'GPT-4o', description: 'Strong general-purpose model.' },
  { id: 'gpt-4o-mini', label: 'GPT-4o mini', description: 'Fast and cheap for quick answers.' },
  { id: 'o4-mini', label: 'o4 mini', description: 'Reasoning-oriented, fast.' },
  { id: 'gpt-4.1', label: 'GPT-4.1', description: 'Long context, precise responses.' },
];

export const GEMINI_MODELS: AiModelOption[] = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', description: 'Strong and fast.' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', description: 'Fast.' },
  { id: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro', description: 'Big context.' },
];

export const OPENROUTER_MODELS: AiModelOption[] = [
  { id: 'openai/gpt-4o', label: 'OpenAI · GPT-4o', description: 'GPT-4o via OpenRouter.' },
  {
    id: 'anthropic/claude-sonnet-4.5',
    label: 'Anthropic · Claude Sonnet 4.5',
    description: 'Claude Sonnet via OpenRouter.',
  },
  {
    id: 'google/gemini-2.5-flash',
    label: 'Google · Gemini 2.5 Flash',
    description: 'Gemini via OpenRouter.',
  },
];

export const ANTHROPIC_MODELS: AiModelOption[] = [
  {
    id: 'claude-sonnet-4-5',
    label: 'Claude Sonnet 4.5',
    description: 'Strong general-purpose model.',
  },
  {
    id: 'claude-3-7-sonnet-latest',
    label: 'Claude 3.7 Sonnet',
    description: 'Good balance of speed and quality.',
  },
  {
    id: 'claude-3-5-haiku-20241022',
    label: 'Claude 3.5 Haiku',
    description: 'Fast and cheap.',
  },
];

const DEFAULT_OPENAI_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_ANTHROPIC_BASE_URL = 'https://api.anthropic.com';

function getText(data: unknown, path: string[]): string | undefined {
  let value: unknown = data;
  for (const key of path) {
    if (typeof value !== 'object' || value === null) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return typeof value === 'string' ? value : undefined;
}

function statusError(response: Response): AiProviderError {
  return new AiProviderError(
    `HTTP ${String(response.status)} from the provider. Check the model, base URL and key.`,
  );
}

/** Shared fetch-based request shape for OpenAI-compatible endpoints. */
interface OpenAIHttpOptions {
  id: string;
  label: string;
  description: string;
  models: readonly AiModelOption[];
  defaultModel: string;
  configs: AiProviderConfigsRepository;
}

async function openAIChatCompletions(
  configs: AiProviderConfigsRepository,
  provider: { id: string },
  defaultBaseUrl: string,
  options: OpenAIHttpOptions,
  request: AiCompletionRequest,
  completionOptions?: AiCompletionOptions,
): Promise<AiCompletionResult> {
  const config = configs.get(provider.id);
  if (!config.apiKey) throw new AiProviderError(`Set an API key in Settings → AI.`);
  const model = completionOptions?.model ?? options.defaultModel;
  const messages: { role: string; content: string }[] = [...request.messages];
  if (request.system) messages.unshift({ role: 'system', content: request.system });
  const response = await fetch(`${config.baseUrl ?? defaultBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, temperature: 0.2 }),
    ...(completionOptions?.signal ? { signal: completionOptions.signal } : {}),
  });
  if (!response.ok) throw statusError(response);
  const text = getText(await response.json(), ['choices', '0', 'message', 'content']);
  if (!text) throw new AiProviderError(`${options.label} returned an empty response.`);
  return { providerId: provider.id, model, text };
}

/**
 * OpenAI-compatible chat-completions provider (OpenAI, Gemini's OpenAI-compatible
 * endpoint, OpenRouter…): POST {baseUrl}/chat/completions with a Bearer key.
 * Reads its config live from the provider-configs repository.
 */
export class OpenAIHttpProvider implements AiProvider {
  readonly id: string;
  readonly label: string;
  readonly kind = 'remote' as const;
  readonly description: string;
  readonly models: readonly AiModelOption[];
  readonly defaultModel: string;
  readonly #configs: AiProviderConfigsRepository;
  readonly #defaultBaseUrl: string;

  constructor(options: OpenAIHttpOptions & { defaultBaseUrl?: string }) {
    this.id = options.id;
    this.label = options.label;
    this.description = options.description;
    this.models = options.models;
    this.defaultModel = options.defaultModel;
    this.#configs = options.configs;
    this.#defaultBaseUrl = options.defaultBaseUrl ?? DEFAULT_OPENAI_BASE_URL;
  }

  getStatus(): Promise<AiProviderStatus> {
    if (!this.#configs.get(this.id).apiKey) {
      return Promise.resolve({ state: 'signed-out', detail: 'Set an API key in Settings → AI.' });
    }
    return Promise.resolve({ state: 'ready', detail: 'Connected.' });
  }

  complete(
    request: AiCompletionRequest,
    options?: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    return openAIChatCompletions(
      this.#configs,
      this,
      this.#defaultBaseUrl,
      {
        id: this.id,
        label: this.label,
        description: this.description,
        models: this.models,
        defaultModel: this.defaultModel,
        configs: this.#configs,
      },
      request,
      options,
    );
  }
}

/** Anthropic Messages API provider (POST {base}/v1/messages). */
export class AnthropicProvider implements AiProvider {
  readonly id = 'anthropic';
  readonly label = 'Anthropic';
  readonly kind = 'remote' as const;
  readonly description =
    'Claude models via the Messages API — strong at long context and reasoning.';
  readonly models: readonly AiModelOption[];
  readonly defaultModel: string;
  readonly #configs: AiProviderConfigsRepository;

  constructor(options: {
    models: readonly AiModelOption[];
    defaultModel: string;
    configs: AiProviderConfigsRepository;
  }) {
    this.models = options.models;
    this.defaultModel = options.defaultModel;
    this.#configs = options.configs;
  }

  getStatus(): Promise<AiProviderStatus> {
    if (!this.#configs.get(this.id).apiKey) {
      return Promise.resolve({ state: 'signed-out', detail: 'Set an API key in Settings → AI.' });
    }
    return Promise.resolve({ state: 'ready', detail: 'Connected.' });
  }

  async complete(
    request: AiCompletionRequest,
    options?: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    const config = this.#configs.get('anthropic');
    if (!config.apiKey) throw new AiProviderError('Set an API key in Settings → AI.');
    const model = options?.model ?? this.defaultModel;
    const messages: { role: string; content: string }[] = [...request.messages];
    const response = await fetch(`${config.baseUrl ?? DEFAULT_ANTHROPIC_BASE_URL}/v1/messages`, {
      method: 'POST',
      headers: {
        'x-api-key': config.apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        ...(request.system ? { system: request.system } : {}),
        max_tokens: 4_096,
        ...(options?.signal ? { signal: options.signal } : {}),
      }),
    });
    if (!response.ok) throw statusError(response);
    const text = getText(await response.json(), ['content', '0', 'text']);
    if (!text) throw new AiProviderError('Anthropic returned an empty response.');
    return { providerId: this.id, model, text };
  }
}
