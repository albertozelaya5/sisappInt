import type { SendMessageInput, SendMessageOutput } from '@shared/contracts/conversations';
import { AiProviderError } from '../ai/ai-provider';
import { resolveCompletionTarget } from '../ai/resolve-completion-target';
import type { AiProviderRegistry } from '../ai/ai-provider-registry';
import { NotFoundError } from '../database/errors';
import type { AiProviderConfigsRepository } from '../database/repositories/ai-provider-configs-repository';
import type { ConversationsRepository } from '../database/repositories/conversations-repository';
import type { InterviewSessionsRepository } from '../database/repositories/interview-sessions-repository';
import type { SettingsRepository } from '../database/repositories/settings-repository';
import { buildSystemPrompt } from './prompt-templates';

/** How many earlier messages are sent back to the model as context. */
const CONTEXT_MESSAGES = 20;

/** A provider problem the user can fix (not installed, signed out, usage limit…). */
export class AssistantProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssistantProviderError';
  }
}

interface AssistantDeps {
  providers: AiProviderRegistry;
  providerConfigs: AiProviderConfigsRepository;
  conversations: ConversationsRepository;
  interviewSessions: InterviewSessionsRepository;
  settings: SettingsRepository;
}

/** Runs one conversational turn: context → provider → persisted exchange. */
export class AssistantService {
  readonly #deps: AssistantDeps;

  constructor(deps: AssistantDeps) {
    this.#deps = deps;
  }

  async send(input: SendMessageInput): Promise<SendMessageOutput> {
    const { providers, providerConfigs, conversations, interviewSessions, settings } = this.#deps;

    const target = resolveCompletionTarget({
      providerId: input.providerId,
      providers,
      providerConfigs,
    });

    // An existing conversation keeps its own module, whatever page the message came from.
    let module = input.module;
    if (input.conversationId) {
      const existing = conversations.moduleOf(input.conversationId);
      if (!existing) throw new NotFoundError('conversation');
      module = existing;
    }
    if (input.interviewSessionId && !interviewSessions.exists(input.interviewSessionId)) {
      throw new NotFoundError('practice session');
    }

    const status = await target.provider.getStatus();
    if (status.state !== 'ready') throw new AssistantProviderError(status.detail);
    const history = input.conversationId
      ? conversations.recentMessages(input.conversationId, CONTEXT_MESSAGES)
      : [];
    const userCreatedAt = new Date().toISOString();
    const startedAt = performance.now();

    let reply;
    try {
      reply = await target.provider.complete(
        {
          system: buildSystemPrompt(module, {
            displayName: settings.getAll().displayName,
            depth: input.coachDepth,
            length: input.coachLength,
          }),
          messages: [
            ...history.map(({ role, content }) => ({ role, content })),
            { role: 'user', content: input.content },
          ],
        },
        { model: target.model.id, timeoutMs: target.config.timeoutSeconds * 1000 },
      );
    } catch (error) {
      if (error instanceof AiProviderError) throw new AssistantProviderError(error.message);
      throw error;
    }

    // Only persisted once the reply arrived, so a failed send leaves no half-written turn.
    return conversations.appendExchange({
      conversationId: input.conversationId,
      interviewSessionId: input.conversationId ? undefined : input.interviewSessionId,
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
