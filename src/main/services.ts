import { tmpdir } from 'node:os';
import path from 'node:path';
import { createAiProviderRegistry, type AiProviderRegistry } from './ai/ai-provider-registry';
import { AssistantService } from './assistant/assistant-service';
import { EvaluationService } from './assistant/evaluation-service';
import { VoiceService } from './voice/voice-service';
import { VoiceSettingsRepository } from './voice/voice-settings';
import { WhisperInstaller } from './voice/whisper-installer';
import type { DatabaseHandle } from './database/database';
import { AiProviderConfigsRepository } from './database/repositories/ai-provider-configs-repository';
import { CodingProblemsRepository } from './database/repositories/coding-problems-repository';
import { ConversationsRepository } from './database/repositories/conversations-repository';
import { FeedbackRepository } from './database/repositories/feedback-repository';
import { InterviewSessionsRepository } from './database/repositories/interview-sessions-repository';
import { SettingsRepository } from './database/repositories/settings-repository';
import { StatsRepository } from './database/repositories/stats-repository';
import { SavedQuestionsRepository } from './database/repositories/saved-questions-repository';
import type { MainServices } from './ipc/handlers';

/**
 * Wires repositories and services. No Electron imports, so tests build the exact same
 * graph on an in-memory database.
 */
export function createMainServices(
  database: DatabaseHandle,
  options: {
    claudeCodeWorkdir: string;
    /** Folder for downloaded voice models; defaults to a temp folder (tests). */
    voiceDataDir?: string;
    aiProviders?: AiProviderRegistry;
  },
): MainServices {
  const { db } = database;
  const settings = new SettingsRepository(db);
  const providerConfigs = new AiProviderConfigsRepository(db);
  const conversations = new ConversationsRepository(db);
  const interviewSessions = new InterviewSessionsRepository(db);
  const aiProviders =
    options.aiProviders ??
    createAiProviderRegistry({
      claudeCodeWorkdir: options.claudeCodeWorkdir,
      providerConfigs,
    });

  const voiceSettings = new VoiceSettingsRepository(db);

  return {
    database,
    settings,
    providerConfigs,
    conversations,
    interviewSessions,
    codingProblems: new CodingProblemsRepository(db),
    savedQuestions: new SavedQuestionsRepository(db),
    feedback: new FeedbackRepository(db),
    stats: new StatsRepository(db),
    evaluation: new EvaluationService({
      providers: aiProviders,
      providerConfigs,
      interviewSessions,
    }),
    voiceSettings,
    whisper: new WhisperInstaller({
      dataDir: options.voiceDataDir ?? path.join(tmpdir(), 'sisappInt-voice'),
      settings: voiceSettings,
    }),
    voice: new VoiceService({ settings: voiceSettings, providers: aiProviders, providerConfigs }),
    aiProviders,
    assistant: new AssistantService({
      providers: aiProviders,
      providerConfigs,
      conversations,
      interviewSessions,
      settings,
    }),
  };
}
