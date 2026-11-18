import type { SendMessageInput, SendMessageOutput } from '@shared/contracts/sessions';
import { AiProviderError } from '../ai/ai-provider';
import type { AiProviderRegistry } from '../ai/ai-provider-registry';
import type { SessionsRepository } from '../database/repositories/sessions-repository';
import type { SettingsRepository } from '../database/repositories/settings-repository';
import { buildSystemPrompt } from './module-prompts';

/** How many earlier messages are sent back to the model as context. */
const CONTEXT_MESSAGES = 20;

export class AssistantError extends Error {
  readonly kind: 'not-found' | 'provider';

  constructor(kind: AssistantError['kind'], message: string) {
    super(message);
    this.name = 'AssistantError';
    this.kind = kind;
  }
}

/** Runs one conversational turn: context → provider → persisted exchange. */
export class AssistantService {
  readonly #providers: AiProviderRegistry;
  readonly #sessions: SessionsRepository;
  readonly #settings: SettingsRepository;

  constructor(deps: {
    providers: AiProviderRegistry;
    sessions: SessionsRepository;
    settings: SettingsRepository;
  }) {
    this.#providers = deps.providers;
    this.#sessions = deps.sessions;
    this.#settings = deps.settings;
  }

  async send(input: SendMessageInput): Promise<SendMessageOutput> {
    const settings = this.#settings.getAll();
    const provider = this.#providers.get(settings.aiProviderId);
    if (!provider) {
      throw new AssistantError(
        'provider',
        'No AI provider is selected. Choose one in Settings → AI.',
      );
    }

    // An existing session keeps its own module, whatever page the message came from.
    let module = input.module;
    if (input.sessionId) {
      const existing = this.#sessions.moduleOf(input.sessionId);
      if (!existing) throw new AssistantError('not-found', 'That session no longer exists.');
      module = existing;
    }

    const status = await provider.getStatus();
    if (status.state !== 'ready') throw new AssistantError('provider', status.detail);

    const history = input.sessionId
      ? this.#sessions.recentMessages(input.sessionId, CONTEXT_MESSAGES)
      : [];
    const userCreatedAt = new Date().toISOString();
    const startedAt = performance.now();

    let reply;
    try {
      reply = await provider.complete(
        {
          system: buildSystemPrompt(module, settings.displayName),
          messages: [
            ...history.map(({ role, content }) => ({ role, content })),
            { role: 'user', content: input.content },
          ],
        },
        { model: settings.claudeCodeModel },
      );
    } catch (error) {
      if (error instanceof AiProviderError) throw new AssistantError('provider', error.message);
      throw error;
    }

    return this.#sessions.appendExchange({
      sessionId: input.sessionId,
      module,
      user: {
        content: input.content,
        createdAt: userCreatedAt,
        providerId: null,
        model: null,
        durationMs: null,
      },
      assistant: {
        content: reply.text,
        createdAt: new Date().toISOString(),
        providerId: reply.providerId,
        model: reply.model,
        durationMs: Math.round(performance.now() - startedAt),
      },
    });
  }
}
