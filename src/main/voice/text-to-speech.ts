import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { VoiceConfig } from '@shared/contracts/voice';
import { AiProviderError } from '../ai/ai-provider';
import { findOnPath } from './speech-to-text';

const execFileAsync = promisify(execFile);

/** Text-to-speech provider interface. Returns an audio `data:` URL for playback. */
export interface TextToSpeechProvider {
  synthesize(text: string): Promise<{ dataUrl: string }>;
}

/** Local espeak-ng/espeak provider: synthesizes to a WAV file in a temp dir. */
export class EspeakNgProvider implements TextToSpeechProvider {
  readonly #config: Pick<VoiceConfig, 'ttsProvider' | 'ttsBinary' | 'ttsVoice'>;

  constructor(config: Pick<VoiceConfig, 'ttsProvider' | 'ttsBinary' | 'ttsVoice'>) {
    this.#config = config;
  }

  async synthesize(text: string): Promise<{ dataUrl: string }> {
    const binary = this.#config.ttsBinary || findOnPath(['espeak-ng', 'espeak']);
    if (!binary) {
      throw new AiProviderError(
        'espeak-ng is not installed. Install it or choose the OpenAI TTS provider in Settings → Voice.',
      );
    }
    const dir = await mkdtemp(path.join(tmpdir(), 'ic-tts-'));
    const wavPath = path.join(dir, 'speech.wav');
    try {
      await execFileAsync(binary, ['-v', this.#config.ttsVoice, '-w', wavPath, text], {
        timeout: 120_000,
      });
      const buffer = await readFile(wavPath);
      return { dataUrl: `data:audio/wav;base64,${buffer.toString('base64')}` };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}

/** OpenAI audio speech endpoint: POST {baseUrl}/audio/speech. */
export class OpenAITTSProvider implements TextToSpeechProvider {
  readonly #config: Pick<
    VoiceConfig,
    'ttsProvider' | 'ttsBaseUrl' | 'ttsModel' | 'ttsVoice' | 'ttsApiKey'
  >;

  constructor(
    config: Pick<VoiceConfig, 'ttsProvider' | 'ttsBaseUrl' | 'ttsModel' | 'ttsVoice' | 'ttsApiKey'>,
  ) {
    this.#config = config;
  }

  async synthesize(text: string): Promise<{ dataUrl: string }> {
    if (!this.#config.ttsApiKey) {
      throw new AiProviderError(
        'Set an API key in Settings → Voice to use the OpenAI TTS provider.',
      );
    }
    const response = await fetch(`${this.#config.ttsBaseUrl.replace(/\/$/, '')}/audio/speech`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.#config.ttsApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.#config.ttsModel,
        voice: this.#config.ttsVoice,
        input: text,
        response_format: 'wav',
      }),
    });
    if (!response.ok) {
      throw new AiProviderError(
        `The TTS provider returned HTTP ${String(response.status)} (${response.statusText}). Check the base URL and model.`,
      );
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    return { dataUrl: `data:audio/wav;base64,${buffer.toString('base64')}` };
  }
}

export function createTextToSpeechProvider(config: VoiceConfig): TextToSpeechProvider {
  if (config.ttsProvider === 'openai') return new OpenAITTSProvider(config);
  return new EspeakNgProvider(config);
}
