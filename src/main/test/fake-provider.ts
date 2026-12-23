import type { AiProvider, AiProviderStatus } from '../ai/ai-provider';
import type { AiCompletionRequest, AiCompletionResult } from '@shared/contracts/ai';

/**
 * Scripted offline provider for tests: canned replies per message.
 */
export class FakeProvider implements AiProvider {
  readonly id: string;
  readonly label: string;
  readonly kind = 'local' as const;
  readonly description = 'Scripted offline provider for tests. Not a real AI.';
  readonly models = [{ id: 'fake-1', label: 'Fake', description: 'Fake model for tests.' }];
  readonly defaultModel = 'fake-1';

  #replies: string[];

  constructor(options: { id?: string; replies?: string[] } = {}) {
    this.id = options.id ?? 'fake';
    this.label = `Fake (${this.id})`;
    this.#replies = [...(options.replies ?? [])];
  }

  /** Queues more canned replies; used when tests script model output. */
  queue(replies: string[]): void {
    this.#replies.push(...replies);
  }

  getStatus(): Promise<AiProviderStatus> {
    return Promise.resolve({ state: 'ready', detail: 'Fake provider.' });
  }

  complete(request: AiCompletionRequest): Promise<AiCompletionResult> {
    const lastUser = request.messages.findLast((message) => message.role === 'user');
    const reply = this.#replies.shift() ?? `Fake: ${lastUser?.content ?? '(no user message)'}`;
    return Promise.resolve({ providerId: this.id, model: this.defaultModel, text: reply });
  }
}
