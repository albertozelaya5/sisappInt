import type { AiCompletionRequest, AiCompletionResult, AiModelOption } from '@shared/contracts/ai';
import type { AiCompletionOptions, AiProvider, AiProviderStatus } from './ai-provider';
import { AiProviderError } from './ai-provider';
import type { AiProviderConfigsRepository } from '../database/repositories/ai-provider-configs-repository';

/** Default base URL; users can override per provider in Settings → AI. */
const DEFAULT_BASE_URL = 'http://localhost:11434';

/**
 * Local Ollama provider: discovers models via GET {base}/api/tags, replies via Ollama's
 * OpenAI-compatible POST {base}/v1/chat/completions. No API key — status is `not-installed`
 * when Ollama is unreachable.
 */
export class OllamaProvider implements AiProvider {
  readonly id = 'ollama';
  readonly label = 'Ollama (local)';
  readonly kind = 'local' as const;
  readonly description = 'Runs models locally with Ollama — install it and `ollama pull` a model.';
  readonly defaultModel = '';
  readonly #configs: AiProviderConfigsRepository | null;

  #models: AiModelOption[] = [];
  #lastCheck = 0;
  #lastStatus: AiProviderStatus | null = null;

  constructor(options?: { configs?: AiProviderConfigsRepository }) {
    this.#configs = options?.configs ?? null;
  }

  get models(): readonly AiModelOption[] {
    return this.#models;
  }

  get baseUrl(): string {
    return this.#configs?.get('ollama').baseUrl?.replace(/\/$/, '') ?? DEFAULT_BASE_URL;
  }

  async getStatus(refresh = false): Promise<AiProviderStatus> {
    const now = Date.now();
    if (!refresh && this.#lastCheck > 0 && now - this.#lastCheck < 120_000 && this.#lastStatus) {
      return this.#lastStatus;
    }
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`);
      if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
      const data = (await response.json()) as {
        models?: { name?: string; model?: string }[];
      };
      this.#models = (data.models ?? [])
        .map((model) => model.name ?? model.model ?? '')
        .filter((name) => name !== '')
        .map((name) => ({ id: name, label: name, description: '' }));
      this.#lastStatus = { state: 'ready', detail: `Connected to ${this.baseUrl}` };
    } catch {
      this.#models = [];
      this.#lastStatus = {
        state: 'not-installed',
        detail: 'Ollama is not reachable. Install it or start `ollama serve`.',
      };
    }
    this.#lastCheck = now;
    return this.#lastStatus;
  }

  async complete(
    request: AiCompletionRequest,
    options?: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    const model = options?.model ?? this.defaultModel;
    if (!model)
      throw new AiProviderError(
        'No Ollama model is selected yet — run `ollama list` after pulling one.',
      );
    const messages: { role: string; content: string }[] = [...request.messages];
    if (request.system) messages.unshift({ role: 'system', content: request.system });
    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.2,
        ...(options?.timeoutMs ? { timeout: options.timeoutMs } : {}),
      }),
      ...(options?.signal ? { signal: options.signal } : {}),
    });
    if (!response.ok) throw new AiProviderError(`Ollama returned HTTP ${String(response.status)}.`);
    const data: unknown = await response.json();
    const text = getTextOf(data, ['choices', '0', 'message', 'content']);
    if (!text) throw new AiProviderError('Ollama returned an empty response.');
    return { providerId: this.id, model, text };
  }
}

function getTextOf(data: unknown, path: string[]): string | undefined {
  let value: unknown = data;
  for (const key of path) {
    if (typeof value !== 'object' || value === null) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return typeof value === 'string' ? value : undefined;
}
