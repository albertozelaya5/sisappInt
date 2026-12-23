import { existsSync } from 'node:fs';
import { toDescriptorConfig } from '@shared/contracts/ai';
import type { VoiceConfig } from '@shared/contracts/voice';
import type { AiProviderRegistry } from '../ai/ai-provider-registry';
import type { AssistantService } from '../assistant/assistant-service';
import type { EvaluationService } from '../assistant/evaluation-service';
import type { VoiceService } from '../voice/voice-service';
import type { VoiceSettingsRepository } from '../voice/voice-settings';
import type { WhisperInstaller } from '../voice/whisper-installer';
import type { DatabaseHandle } from '../database/database';
import type { AiProviderConfigsRepository } from '../database/repositories/ai-provider-configs-repository';
import type { CodingProblemsRepository } from '../database/repositories/coding-problems-repository';
import type { SavedQuestionsRepository } from '../database/repositories/saved-questions-repository';
import type { ConversationsRepository } from '../database/repositories/conversations-repository';
import type { FeedbackRepository } from '../database/repositories/feedback-repository';
import type { InterviewSessionsRepository } from '../database/repositories/interview-sessions-repository';
import type { SettingsRepository } from '../database/repositories/settings-repository';
import type { StatsRepository } from '../database/repositories/stats-repository';
import { getAppInfo } from '../desktop/app-info';
import { IpcHandlerError } from './error-mapping';
import type { IpcHandlers } from './register-ipc';

export interface MainServices {
  database: DatabaseHandle;
  settings: SettingsRepository;
  providerConfigs: AiProviderConfigsRepository;
  conversations: ConversationsRepository;
  interviewSessions: InterviewSessionsRepository;
  codingProblems: CodingProblemsRepository;
  savedQuestions: SavedQuestionsRepository;
  feedback: FeedbackRepository;
  stats: StatsRepository;
  evaluation: EvaluationService;
  voice: VoiceService;
  voiceSettings: VoiceSettingsRepository;
  whisper: WhisperInstaller;
  aiProviders: AiProviderRegistry;
  assistant: AssistantService;
}

/**
 * Thin adapters: payloads are validated before these run, and repository errors
 * (not found, constraint violations, busy database) are mapped in register-ipc.
 */
export function createIpcHandlers(s: MainServices): IpcHandlers {
  return {
    'app:get-info': () => getAppInfo(s.database.sqliteVersion),

    'settings:get': () => s.settings.getAll(),
    'settings:update': (patch) => s.settings.update(patch),

    'ai:list-providers': (input) => s.aiProviders.describeAll(s.providerConfigs, input?.refresh),
    'ai:update-config': (input) => {
      const provider = s.aiProviders.get(input.providerId);
      if (!provider) throw new IpcHandlerError('NOT_FOUND', 'That AI provider does not exist.');
      if (input.model && !provider.models.some((model) => model.id === input.model)) {
        throw new IpcHandlerError(
          'VALIDATION_ERROR',
          `${provider.label} has no model “${input.model}”.`,
        );
      }
      return toDescriptorConfig(s.providerConfigs.upsert(input));
    },

    'assistant:send': (input) => s.assistant.send(input),

    'conversations:list': (input) => s.conversations.list(input),
    'conversations:get': ({ id }) => s.conversations.get(id),
    'conversations:rename': ({ id, title }) => s.conversations.rename(id, title),
    'conversations:delete': ({ id }) => ({ deleted: s.conversations.delete(id) }),

    'interviews:list': (input) => s.interviewSessions.list(input),
    'interviews:get': ({ id }) => s.interviewSessions.get(id),
    'interviews:create': (input) => s.interviewSessions.create(input),
    'interviews:update': (input) => s.interviewSessions.update(input),
    'interviews:delete': ({ id }) => ({ deleted: s.interviewSessions.delete(id) }),
    'interviews:review-answer': (input) => s.evaluation.reviewAnswer(input),

    'voice:transcribe': async (input) => {
      const whisper = s.whisper.status();
      const config = s.voiceSettings.get();
      // The installer keeps its files in the app's data folder: use them when the user
      // has not typed explicit paths (or when Settings still holds older paths).
      if (config.sttProvider === 'local' && (!config.sttBinary || !config.sttModelPath)) {
        const patched: VoiceConfig = {
          ...config,
          sttBinary: config.sttBinary === '' ? (whisper.binaryPath ?? '') : config.sttBinary,
          sttModelPath:
            config.sttModelPath === '' ? (whisper.modelPath ?? '') : config.sttModelPath,
        };
        return {
          text: await s.voice.transcribe(
            Buffer.from(input.audio, 'base64'),
            input.language,
            patched,
          ),
        };
      }
      return {
        text: await s.voice.transcribe(Buffer.from(input.audio, 'base64'), input.language),
      };
    },
    'voice:classify-question': (input) => s.voice.classifyQuestion(input),
    'voice:speak': async (input) => ({ dataUrl: await s.voice.synthesize(input.text) }),
    'voice:get-config': () => {
      const whisper = s.whisper.status();
      const config = s.voiceSettings.getAll();
      if (config.sttProvider !== 'local') return config;
      return {
        ...config,
        sttBinary: config.sttBinary === '' ? (whisper.binaryPath ?? '') : config.sttBinary,
        sttModelPath: config.sttModelPath === '' ? (whisper.modelPath ?? '') : config.sttModelPath,
      };
    },
    'voice:update-config': (patch) => s.voiceSettings.update(patch),
    'voice:readiness': () => {
      const whisper = s.whisper.status();
      const config = s.voiceSettings.get();
      if (config.sttProvider === 'openai') {
        return config.sttApiKey
          ? { ready: true, sttProvider: 'openai' as const, whisper }
          : {
              ready: false,
              sttProvider: 'openai' as const,
              reason:
                'Add the API key for your OpenAI-compatible speech-to-text provider in Settings → Voice.',
              whisper,
            };
      }
      const binary = config.sttBinary || whisper.binaryPath;
      const model = config.sttModelPath || whisper.modelPath;
      const ready = Boolean(binary && model && existsSync(binary) && existsSync(model));
      return ready
        ? { ready: true, sttProvider: 'local' as const, whisper }
        : {
            ready: false,
            sttProvider: 'local' as const,
            reason: 'Whisper is not installed yet. Download it once to transcribe on this PC.',
            whisper,
          };
    },
    'voice:install-whisper': (input) => s.whisper.install(input.model),

    'problems:list': (input) => s.codingProblems.list(input),
    'problems:get': ({ id }) => s.codingProblems.get(id),
    'problems:create': (input) => s.codingProblems.create(input),
    'problems:update': (input) => s.codingProblems.update(input),
    'problems:delete': ({ id }) => ({ deleted: s.codingProblems.delete(id) }),

    'feedback:list': ({ interviewSessionId }) => s.feedback.listForSession(interviewSessionId),
    'feedback:create': (input) => s.feedback.create(input),
    'feedback:delete': ({ id }) => ({ deleted: s.feedback.delete(id) }),

    'stats:get': () => s.stats.get(),

    'saved-questions:list': (input) => s.savedQuestions.list(input),
    'saved-questions:get': ({ id }) => s.savedQuestions.get(id),
    'saved-questions:create': (input) => s.savedQuestions.create(input),
    'saved-questions:update': (input) => s.savedQuestions.update(input),
    'saved-questions:delete': ({ id }) => ({ deleted: s.savedQuestions.delete(id) }),
  };
}
