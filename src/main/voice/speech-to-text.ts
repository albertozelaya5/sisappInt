import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { VoiceConfig } from '@shared/contracts/voice';
import { AiProviderError } from '../ai/ai-provider';

const execFileAsync = promisify(execFile);

/** Speech-to-text provider interface. */
export interface SpeechToTextProvider {
  transcribe(audio: Buffer, language?: string): Promise<string>;
}

/**
 * OpenAI-compatible Whisper endpoint: POST {baseUrl}/audio/transcriptions.
 * Works against the real OpenAI API or any compatible server (Groq, AssemblyAI…).
 */
export class OpenAIWhisperProvider implements SpeechToTextProvider {
  readonly #config: Pick<VoiceConfig, 'sttProvider' | 'sttBaseUrl' | 'sttModel' | 'sttApiKey'>;

  constructor(config: Pick<VoiceConfig, 'sttProvider' | 'sttBaseUrl' | 'sttModel' | 'sttApiKey'>) {
    this.#config = config;
  }

  async transcribe(audio: Buffer, language?: string): Promise<string> {
    if (!this.#config.sttApiKey) {
      throw new AiProviderError(
        'Set an OpenAI-compatible API key in Settings → Voice to use the OpenAI STT provider.',
      );
    }
    const form = new FormData();
    form.append('file', new File([new Uint8Array(audio)], 'recording.wav', { type: 'audio/wav' }));
    form.append('model', this.#config.sttModel);
    if (language && language !== 'auto') form.append('language', language);
    const response = await fetch(
      `${this.#config.sttBaseUrl.replace(/\/$/, '')}/audio/transcriptions`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.#config.sttApiKey}` },
        body: form,
      },
    );
    if (!response.ok) {
      throw new AiProviderError(
        `The STT provider returned HTTP ${String(response.status)} (${response.statusText}). Check the base URL, API key and model.`,
      );
    }
    const data: unknown = await response.json();
    return typeof data === 'object' &&
      data !== null &&
      typeof (data as { text?: unknown }).text === 'string'
      ? (data as { text: string }).text
      : '';
  }
}

/**
 * Local whisper.cpp provider: spawns the binary (`whisper-cli` or `main`) with the
 * user-provided model file and reads the transcription from stdout (or the `.txt` it writes).
 */
export class LocalWhisperProvider implements SpeechToTextProvider {
  readonly #config: Pick<VoiceConfig, 'sttProvider' | 'sttBinary' | 'sttModelPath'>;

  constructor(config: Pick<VoiceConfig, 'sttProvider' | 'sttBinary' | 'sttModelPath'>) {
    this.#config = config;
  }

  async transcribe(audio: Buffer, language?: string): Promise<string> {
    const binary = this.#config.sttBinary || findOnPath(['whisper-cli', 'main', 'whisper']);
    if (!binary || !this.#config.sttModelPath) {
      throw new AiProviderError(
        'Local Whisper is not configured. Set the whisper.cpp binary and model path in Settings → Voice, or use the OpenAI STT provider.',
      );
    }
    const dir = await mkdtemp(path.join(tmpdir(), 'ic-voice-'));
    const audioPath = path.join(dir, 'recording.wav');
    await writeFile(audioPath, audio);
    try {
      const args = [
        // No timestamps: stdout is the plain transcript.
        '-nt',
        '-m',
        this.#config.sttModelPath,
        '-f',
        audioPath,
        '-l',
        language && language !== 'auto' ? language : 'auto',
      ];
      const { stdout } = await execFileAsync(binary, args, {
        timeout: 300_000,
        maxBuffer: 16 * 1024 * 1024,
      });
      const text = stdout.trim();
      if (text) return text;
      // Some builds write a sibling .txt; whisper.cpp's -otxt writes `recording.txt`.
      const txtPath = audioPath.replace(/\.wav$/, '.txt');
      try {
        return (await readFile(txtPath, 'utf-8')).trim();
      } catch {
        try {
          return (await readFile(`${audioPath}.txt`, 'utf-8')).trim();
        } catch {
          return '';
        }
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}

/** Finds a binary on PATH (auto-detect whisper.cpp / espeak-ng). */
export function findOnPath(names: readonly string[]): string | null {
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    if (!dir) continue;
    for (const name of names) {
      const candidate = path.join(dir, name);
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

export function createSpeechToTextProvider(config: VoiceConfig): SpeechToTextProvider {
  if (config.sttProvider === 'local') return new LocalWhisperProvider(config);
  return new OpenAIWhisperProvider(config);
}
