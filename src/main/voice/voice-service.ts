import { AssistantProviderError } from '../assistant/assistant-service';
import type { AiProviderRegistry } from '../ai/ai-provider-registry';
import { AiProviderError } from '../ai/ai-provider';
import type { AiProviderConfigsRepository } from '../database/repositories/ai-provider-configs-repository';
import type { VoiceConfig } from '@shared/contracts/voice';
import { createSpeechToTextProvider } from './speech-to-text';
import { createTextToSpeechProvider } from './text-to-speech';
import type { VoiceSettingsRepository } from './voice-settings';

/** Runs the voice flows: STT, TTS and the question classifier. */
export class VoiceService {
  readonly #settings: VoiceSettingsRepository;
  readonly #providers: AiProviderRegistry;
  readonly #providerConfigs: AiProviderConfigsRepository;

  constructor(deps: {
    settings: VoiceSettingsRepository;
    providers: AiProviderRegistry;
    providerConfigs: AiProviderConfigsRepository;
  }) {
    this.#settings = deps.settings;
    this.#providers = deps.providers;
    this.#providerConfigs = deps.providerConfigs;
  }

  /** Transcribes an audio blob into text using the configured STT provider. */
  transcribe(audio: Buffer, language?: string, override?: VoiceConfig): Promise<string> {
    const config = override ?? this.#settings.get();
    if (config.sttProvider === 'openai' && !config.sttApiKey) {
      throw new AiProviderError(
        'Set an OpenAI-compatible API key in Settings → Voice to use the OpenAI STT provider.',
      );
    }
    return createSpeechToTextProvider(config).transcribe(audio, language);
  }

  /** Synthesizes text into an audio `data:` URL using the configured TTS provider. */
  synthesize(text: string): Promise<string> {
    const provider = createTextToSpeechProvider(this.#settings.get());
    return provider.synthesize(text).then((result) => result.dataUrl);
  }

  /**
   * Classifies a transcript fragment: is it a completed question, and what is it?
   * Uses the AI provider registry (the same one the assistant uses).
   */
  async classifyQuestion(input: {
    text: string;
    providerId: string;
  }): Promise<{ isQuestion: boolean; question: string }> {
    const provider = this.#providers.get(input.providerId);
    if (!provider) {
      throw new AssistantProviderError(
        'That AI provider is not available. Choose another in Settings → AI.',
      );
    }
    const config = this.#providerConfigs.get(provider.id);
    if (!config.enabled) {
      throw new AssistantProviderError(`${provider.label} is turned off in Settings → AI.`);
    }
    const status = await provider.getStatus();
    if (status.state !== 'ready') throw new AssistantProviderError(status.detail);
    const modelId = provider.models.some((m) => m.id === config.model)
      ? (config.model ?? provider.defaultModel)
      : provider.defaultModel;
    const model = provider.models.find((m) => m.id === modelId);

    const reply = await provider.complete(
      {
        system:
          'You analyze fragments of spoken transcript. Answer with exactly "YES" or "NO" on the first line. If YES, write the cleaned question on the second line — the user asked something answerable, so rephrase if needed. If NO, leave the second line empty.',
        messages: [
          {
            role: 'user',
            content: `Analyze this transcript fragment and decide if the user finished a question:\n\n"${input.text}"`,
          },
        ],
      },
      model ? { model: model.id } : undefined,
    );

    const lines = reply.text.trim().split('\n');
    const isQuestion = /^yes$/i.test(lines[0] ?? '');
    const question = isQuestion ? (lines[1]?.trim() ?? input.text.trim()) : '';
    return { isQuestion, question };
  }
}
