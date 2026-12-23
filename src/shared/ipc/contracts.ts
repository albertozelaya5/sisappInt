import { z } from 'zod';
import {
  aiProviderDescriptorConfigSchema,
  aiProviderDescriptorSchema,
  listProvidersInputSchema,
  updateAiProviderConfigInputSchema,
} from '../contracts/ai';
import { appInfoSchema } from '../contracts/app';
import {
  codingProblemSchema,
  createCodingProblemInputSchema,
  listCodingProblemsInputSchema,
  updateCodingProblemInputSchema,
} from '../contracts/coding-problems';
import { deleteResultSchema, idInputSchema } from '../contracts/common';
import {
  createSavedQuestionInputSchema,
  listSavedQuestionsInputSchema,
  savedQuestionSchema,
  updateSavedQuestionInputSchema,
} from '../contracts/saved-questions';
import {
  conversationDetailSchema,
  conversationSummarySchema,
  listConversationsInputSchema,
  renameConversationInputSchema,
  sendMessageInputSchema,
  sendMessageOutputSchema,
  usageStatsSchema,
} from '../contracts/conversations';
import {
  installWhisperInputSchema,
  voiceClassifyInputSchema,
  voiceClassifyOutputSchema,
  voiceConfigSchema,
  voiceConfigUpdateSchema,
  voiceReadinessSchema,
  voiceSpeakInputSchema,
  voiceSpeakOutputSchema,
  voiceTranscribeInputSchema,
  voiceTranscribeOutputSchema,
  whisperStatusSchema,
} from '../contracts/voice';
import {
  createFeedbackInputSchema,
  interviewFeedbackSchema,
  listFeedbackInputSchema,
} from '../contracts/feedback';
import {
  createInterviewSessionInputSchema,
  interviewSessionSchema,
  listInterviewSessionsInputSchema,
  reviewAnswerInputSchema,
  updateInterviewSessionInputSchema,
} from '../contracts/interview-sessions';
import { appSettingsSchema, updateSettingsInputSchema } from '../contracts/settings';
import type { IpcChannel } from './channels';

export interface IpcContract {
  input: z.ZodType;
  output: z.ZodType;
}

/**
 * Single source of truth for IPC: the main process validates every payload against
 * `input` and every response against `output`; the renderer derives its types from it.
 * Channels without a payload use `z.undefined()`.
 */
export const ipcContracts = {
  'app:get-info': { input: z.undefined(), output: appInfoSchema },

  'settings:get': { input: z.undefined(), output: appSettingsSchema },
  'settings:update': { input: updateSettingsInputSchema, output: appSettingsSchema },

  'ai:list-providers': {
    input: listProvidersInputSchema,
    output: z.array(aiProviderDescriptorSchema),
  },
  'ai:update-config': {
    input: updateAiProviderConfigInputSchema,
    output: aiProviderDescriptorConfigSchema,
  },

  'assistant:send': { input: sendMessageInputSchema, output: sendMessageOutputSchema },

  'voice:transcribe': { input: voiceTranscribeInputSchema, output: voiceTranscribeOutputSchema },
  'voice:classify-question': {
    input: voiceClassifyInputSchema,
    output: voiceClassifyOutputSchema,
  },
  'voice:speak': { input: voiceSpeakInputSchema, output: voiceSpeakOutputSchema },
  'voice:get-config': { input: z.undefined(), output: voiceConfigSchema },
  'voice:update-config': { input: voiceConfigUpdateSchema, output: voiceConfigSchema },
  'voice:readiness': { input: z.undefined(), output: voiceReadinessSchema },
  'voice:install-whisper': { input: installWhisperInputSchema, output: whisperStatusSchema },

  'conversations:list': {
    input: listConversationsInputSchema,
    output: z.array(conversationSummarySchema),
  },
  'conversations:get': { input: idInputSchema, output: conversationDetailSchema },
  'conversations:rename': {
    input: renameConversationInputSchema,
    output: conversationSummarySchema,
  },
  'conversations:delete': { input: idInputSchema, output: deleteResultSchema },

  'interviews:list': {
    input: listInterviewSessionsInputSchema,
    output: z.array(interviewSessionSchema),
  },
  'interviews:get': { input: idInputSchema, output: interviewSessionSchema },
  'interviews:create': { input: createInterviewSessionInputSchema, output: interviewSessionSchema },
  'interviews:update': { input: updateInterviewSessionInputSchema, output: interviewSessionSchema },
  'interviews:delete': { input: idInputSchema, output: deleteResultSchema },
  'interviews:review-answer': {
    input: reviewAnswerInputSchema,
    output: interviewSessionSchema,
  },

  'problems:list': { input: listCodingProblemsInputSchema, output: z.array(codingProblemSchema) },
  'problems:get': { input: idInputSchema, output: codingProblemSchema },
  'problems:create': { input: createCodingProblemInputSchema, output: codingProblemSchema },
  'problems:update': { input: updateCodingProblemInputSchema, output: codingProblemSchema },
  'problems:delete': { input: idInputSchema, output: deleteResultSchema },

  'feedback:list': { input: listFeedbackInputSchema, output: z.array(interviewFeedbackSchema) },
  'feedback:create': { input: createFeedbackInputSchema, output: interviewFeedbackSchema },
  'feedback:delete': { input: idInputSchema, output: deleteResultSchema },

  'stats:get': { input: z.undefined(), output: usageStatsSchema },

  'saved-questions:list': {
    input: listSavedQuestionsInputSchema,
    output: z.array(savedQuestionSchema),
  },
  'saved-questions:get': { input: idInputSchema, output: savedQuestionSchema },
  'saved-questions:create': {
    input: createSavedQuestionInputSchema,
    output: savedQuestionSchema,
  },
  'saved-questions:update': {
    input: updateSavedQuestionInputSchema,
    output: savedQuestionSchema,
  },
  'saved-questions:delete': { input: idInputSchema, output: deleteResultSchema },
} as const satisfies Record<IpcChannel, IpcContract>;

type Contracts = typeof ipcContracts;

/** What the caller sends. */
export type IpcInput<C extends IpcChannel> = z.input<Contracts[C]['input']>;
/** What the handler receives after validation. */
export type IpcParsedInput<C extends IpcChannel> = z.output<Contracts[C]['input']>;
/** What the caller receives. */
export type IpcOutput<C extends IpcChannel> = z.output<Contracts[C]['output']>;

/** Argument tuple for invoking a channel: the payload is optional when the schema allows `undefined`. */
export type IpcArgs<C extends IpcChannel> =
  undefined extends IpcInput<C> ? [input?: IpcInput<C>] : [input: IpcInput<C>];
