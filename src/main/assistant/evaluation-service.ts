import { behavioralReviewOutputSchema, buildAnswerReviewPrompt } from './evaluation-prompts';
import type { BehavioralReviewOutput } from './evaluation-prompts';
import type { InterviewSession } from '@shared/contracts/interview-sessions';
import type { AiProviderConfigsRepository } from '../database/repositories/ai-provider-configs-repository';
import type { AiProviderRegistry } from '../ai/ai-provider-registry';
import type { InterviewSessionsRepository } from '../database/repositories/interview-sessions-repository';
import { completeStructured } from '../ai/structured';
import { resolveCompletionTarget } from '../ai/resolve-completion-target';
import { AssistantProviderError } from './assistant-service';
import { IpcHandlerError } from '../ipc/error-mapping';

/**
 * Non-chat AI tasks: behavioral answer reviews. Shares provider resolution and
 * structured-output plumbing with the chat pipeline (docs/PHASE-4-PLAN.md D5, D3).
 */
export class EvaluationService {
  readonly #providers: AiProviderRegistry;
  readonly #providerConfigs: AiProviderConfigsRepository;
  readonly #interviewSessions: InterviewSessionsRepository;

  constructor(deps: {
    providers: AiProviderRegistry;
    providerConfigs: AiProviderConfigsRepository;
    interviewSessions: InterviewSessionsRepository;
  }) {
    this.#providers = deps.providers;
    this.#providerConfigs = deps.providerConfigs;
    this.#interviewSessions = deps.interviewSessions;
  }

  /** Reviews one stored STAR answer and stores the review on the session. */
  async reviewAnswer(input: {
    interviewSessionId: string;
    answerIndex: number;
    providerId: string;
  }): Promise<InterviewSession> {
    const session = this.#interviewSessions.get(input.interviewSessionId);
    if (session.details.kind !== 'behavioral') {
      throw new IpcHandlerError('VALIDATION_ERROR', 'Only behavioral sessions can be reviewed.');
    }
    const answers = session.details.answers;
    const answer = answers[input.answerIndex];
    if (!answer) {
      throw new IpcHandlerError(
        'VALIDATION_ERROR',
        `There is no answer at index ${String(input.answerIndex)}.`,
      );
    }

    const target = resolveCompletionTarget({
      providerId: input.providerId,
      providers: this.#providers,
      providerConfigs: this.#providerConfigs,
    });
    const status = await target.provider.getStatus();
    if (status.state !== 'ready') throw new AssistantProviderError(status.detail);

    const review: BehavioralReviewOutput = await completeStructured(
      target,
      buildAnswerReviewPrompt({
        question: answer.question,
        competency: answer.competency,
        answer,
      }),
      behavioralReviewOutputSchema,
      { timeoutMs: target.config.timeoutSeconds * 1000 },
    );

    const nextAnswers = [...answers];
    nextAnswers[input.answerIndex] = {
      ...answer,
      review: {
        scores: {
          situation: review.situation,
          task: review.task,
          action: review.action,
          result: review.result,
        },
        summary: review.summary,
        missing: review.missing,
        strongerVersion: review.strongerVersion,
        providerId: input.providerId,
        model: target.model.id,
        reviewedAt: new Date().toISOString(),
      },
    };

    return this.#interviewSessions.update({
      id: session.id,
      details: { ...session.details, answers: nextAnswers },
    });
  }
}
