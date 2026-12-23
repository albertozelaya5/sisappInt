import type {
  AiCompletionRequest,
  AiCompletionResult,
  AiModelOption,
  AiProviderDescriptor,
  AiProviderState,
} from '@shared/contracts/ai';

export interface AiProviderStatus {
  state: AiProviderState;
  /** Shown to the user: what the state means and how to fix it. */
  detail: string;
}

export interface AiCompletionOptions {
  model?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}

/** Thrown by providers with a message that is safe and useful to show the user. */
export class AiProviderError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'AiProviderError';
  }
}

/**
 * Contract every AI backend implements (Claude Code CLI, a local model, an API, ...).
 * Providers live only in the main process so credentials never reach the renderer.
 */
export interface AiProvider {
  readonly id: string;
  readonly label: string;
  readonly kind: AiProviderDescriptor['kind'];
  readonly description: string;
  readonly models: readonly AiModelOption[];
  /** Used when the provider's config has no model. Must be one of `models`. */
  readonly defaultModel: string;
  /** Cached by the provider; `refresh` forces a new check. */
  getStatus(refresh?: boolean): Promise<AiProviderStatus>;
  complete(
    request: AiCompletionRequest,
    options?: AiCompletionOptions,
  ): Promise<AiCompletionResult>;
}
