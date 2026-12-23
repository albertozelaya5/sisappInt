import { z } from 'zod';

export const STT_PROVIDERS = ['openai', 'local'] as const;
export const TTS_PROVIDERS = ['espeak-ng', 'openai'] as const;
export const VOICE_LANGUAGES = ['auto', 'en', 'es', 'pt', 'de', 'fr'] as const;

export const voiceConfigSchema = z.strictObject({
  sttProvider: z.enum(STT_PROVIDERS),
  sttBaseUrl: z.string().min(1).max(500),
  sttModel: z.string().min(1).max(200),
  sttBinary: z.string().max(500),
  sttModelPath: z.string().max(500),
  /** API key for the OpenAI-compatible STT provider (never returned to the renderer). */
  sttApiKey: z.string().max(500).optional(),
  ttsProvider: z.enum(TTS_PROVIDERS),
  ttsBaseUrl: z.string().min(1).max(500),
  ttsBinary: z.string().max(500),
  ttsModel: z.string().min(1).max(100),
  ttsVoice: z.string().min(1).max(100),
  ttsApiKey: z.string().max(500).optional(),
  language: z.enum(VOICE_LANGUAGES),
  /** How long speech must stop for a question to be treated as complete. */
  silenceThresholdMs: z.number().int().min(200).max(3_000),
});
export type VoiceConfig = z.infer<typeof voiceConfigSchema>;

export const WHISPER_MODELS = ['base', 'small'] as const;
export type WhisperModel = (typeof WHISPER_MODELS)[number];

/** Download/ready state of the local Whisper install managed by the app. */
export const whisperStatusSchema = z.strictObject({
  installed: z.boolean(),
  installing: z.boolean(),
  stage: z.enum(['idle', 'binary', 'extracting', 'model', 'ready', 'error']),
  progress: z.number().min(0).max(1),
  message: z.string().optional(),
  model: z.enum(WHISPER_MODELS).optional(),
  binaryPath: z.string().optional(),
  modelPath: z.string().optional(),
});
export type WhisperStatus = z.infer<typeof whisperStatusSchema>;

export const installWhisperInputSchema = z.strictObject({
  model: z.enum(WHISPER_MODELS),
});

/** Whether the Voice workspace can hear the user right now, and why not. */
export const voiceReadinessSchema = z.strictObject({
  ready: z.boolean(),
  sttProvider: z.enum(STT_PROVIDERS),
  reason: z.string().optional(),
  whisper: whisperStatusSchema,
});
export type VoiceReadiness = z.infer<typeof voiceReadinessSchema>;

export const DEFAULT_VOICE_CONFIG: VoiceConfig = {
  sttProvider: 'local',
  sttBaseUrl: 'https://api.openai.com/v1',
  sttModel: 'whisper-1',
  sttBinary: '',
  sttModelPath: '',
  ttsProvider: 'espeak-ng',
  ttsBaseUrl: 'https://api.openai.com/v1',
  ttsBinary: '',
  ttsModel: 'tts-1',
  ttsVoice: 'en-us',
  language: 'auto',
  silenceThresholdMs: 1_500,
};

export const voiceConfigUpdateSchema = voiceConfigSchema
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, 'Send at least one setting.');

export const voiceTranscribeInputSchema = z.strictObject({
  audio: z
    .string()
    .min(1)
    .max(8 * 1024 * 1024),
  language: z.string().max(10).optional(),
});
export const voiceTranscribeOutputSchema = z.strictObject({ text: z.string() });

export const voiceClassifyInputSchema = z.strictObject({
  text: z.string().min(1).max(20_000),
  providerId: z.string().min(1).max(64),
});
export const voiceClassifyOutputSchema = z.strictObject({
  isQuestion: z.boolean(),
  question: z.string(),
});

export const voiceSpeakInputSchema = z.strictObject({ text: z.string().min(1).max(10_000) });
export const voiceSpeakOutputSchema = z.strictObject({ dataUrl: z.string().min(1) });
