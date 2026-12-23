import type { AiCompletionRequest, AiCompletionResult } from '@shared/contracts/ai';
import type { AiCompletionOptions, AiProvider, AiProviderStatus } from '../ai-provider';

/** Offline provider for development and tests: answers with the last user message. */
export class EchoProvider implements AiProvider {
  readonly id = 'echo';
  readonly label = 'Echo (offline test)';
  readonly kind = 'local' as const;
  readonly description =
    'Repeats your last message. Useful to test the app without using your plan.';
  readonly models = [{ id: 'echo-1', label: 'Echo', description: 'No AI involved.' }];
  readonly defaultModel = 'echo-1';

  getStatus(): Promise<AiProviderStatus> {
    return Promise.resolve({ state: 'ready', detail: 'Always available. Not a real AI.' });
  }

  complete(
    request: AiCompletionRequest,
    options?: AiCompletionOptions,
  ): Promise<AiCompletionResult> {
    options?.signal?.throwIfAborted();
    const lastUserMessage = request.messages.findLast((message) => message.role === 'user');

    return Promise.resolve({
      providerId: this.id,
      model: 'echo-1',
      text: lastUserMessage ? `Echo: ${lastUserMessage.content}` : 'Echo: (no user message)',
    });
  }
}
