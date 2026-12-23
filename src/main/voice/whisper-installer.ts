import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createWriteStream, existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readdir, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { WhisperModel, WhisperStatus } from '@shared/contracts/voice';
import type { VoiceSettingsRepository } from './voice-settings';

const execFileAsync = promisify(execFile);

/** Pinned whisper.cpp build: the newest releases do not always publish Windows binaries. */
const WHISPER_RELEASE = 'v1.9.2';
const BINARY_URL = `https://github.com/ggerganov/whisper.cpp/releases/download/${WHISPER_RELEASE}/whisper-bin-x64.zip`;
const MODEL_FILES: Record<WhisperModel, string> = {
  base: 'ggml-base.bin',
  small: 'ggml-small.bin',
};
const MODEL_URLS: Record<WhisperModel, string> = {
  base: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin?download=true',
  small: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin?download=true',
};

const BINARY_SHARE = 0.06;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'The download failed.';
}

/** Streams a URL to a file, reporting the downloaded ratio (0–1). */
async function download(
  url: string,
  destination: string,
  onProgress: (ratio: number) => void,
): Promise<void> {
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok || !response.body) {
    throw new Error(`The download server returned HTTP ${String(response.status)}.`);
  }
  const total = Number(response.headers.get('content-length') ?? 0);
  let received = 0;
  const file = createWriteStream(destination);
  try {
    for await (const chunk of response.body) {
      const buffer = Buffer.from(chunk);
      received += buffer.length;
      if (!file.write(buffer)) await once(file, 'drain');
      if (total > 0) onProgress(Math.min(1, received / total));
    }
  } finally {
    file.end();
    await once(file, 'close');
  }
}

async function findFile(directory: string, name: string): Promise<string | null> {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const found = await findFile(full, name);
      if (found) return found;
    } else if (entry.name.toLowerCase() === name) {
      return full;
    }
  }
  return null;
}

/**
 * Downloads and manages a local whisper.cpp install (binary + model) inside the app's
 * data folder. Speech recognition then works offline, with no API key.
 */
export class WhisperInstaller {
  readonly #binaryDirectory: string;
  readonly #modelDirectory: string;
  readonly #settings: VoiceSettingsRepository;
  #installing = false;
  #state: WhisperStatus;

  constructor(deps: { dataDir: string; settings: VoiceSettingsRepository }) {
    this.#binaryDirectory = path.join(deps.dataDir, 'bin');
    this.#modelDirectory = path.join(deps.dataDir, 'models');
    this.#settings = deps.settings;
    this.#state = { installed: false, installing: false, stage: 'idle', progress: 0 };
  }

  get binaryPath(): string {
    return path.join(this.#binaryDirectory, 'whisper-cli.exe');
  }

  #modelPath(model: WhisperModel): string {
    return path.join(this.#modelDirectory, MODEL_FILES[model]);
  }

  #installedModel(): { model: WhisperModel; path: string } | null {
    for (const model of ['base', 'small'] as const) {
      const candidate = this.#modelPath(model);
      if (existsSync(candidate)) return { model, path: candidate };
    }
    return null;
  }

  status(): WhisperStatus {
    const binary = this.binaryPath;
    const model = this.#installedModel();
    const installed = existsSync(binary) && model !== null;
    const paths = {
      ...(model ? { model: model.model } : {}),
      ...(existsSync(binary) ? { binaryPath: binary } : {}),
      ...(model ? { modelPath: model.path } : {}),
    };

    if (installed) {
      return { installed: true, installing: false, stage: 'ready', progress: 1, ...paths };
    }
    if (this.#state.stage === 'error') return { ...this.#state, installed: false, ...paths };
    if (this.#installing) return { ...this.#state, installed: false, installing: true, ...paths };
    return { ...this.#state, installed: false, installing: false, ...paths };
  }

  #set(patch: Partial<WhisperStatus>): void {
    this.#state = { ...this.#state, ...patch };
  }

  /** Idempotent: a second call while downloading returns the current status. */
  async install(model: WhisperModel): Promise<WhisperStatus> {
    if (this.#installing) return this.status();
    if (process.platform !== 'win32') {
      return {
        installed: false,
        installing: false,
        stage: 'error',
        progress: 0,
        message:
          'Automatic Whisper setup is only available on Windows. Install whisper.cpp yourself and set the binary and model paths in Settings → Voice.',
      };
    }

    this.#installing = true;
    this.#state = { installed: false, installing: true, stage: 'binary', progress: 0, model };
    let temporary: string | null = null;

    try {
      await mkdir(this.#binaryDirectory, { recursive: true });
      await mkdir(this.#modelDirectory, { recursive: true });
      temporary = await mkdtemp(path.join(tmpdir(), 'ic-whisper-'));

      const zipPath = path.join(temporary, 'whisper-bin-x64.zip');
      await download(BINARY_URL, zipPath, (ratio) => {
        this.#set({ progress: ratio * BINARY_SHARE });
      });

      this.#set({ stage: 'extracting', progress: BINARY_SHARE });
      const extracted = path.join(temporary, 'bin');
      await mkdir(extracted, { recursive: true });
      await execFileAsync('tar', ['-xf', zipPath, '-C', extracted], { timeout: 300_000 });
      const binary = await findFile(extracted, 'whisper-cli.exe');
      if (!binary) throw new Error('The whisper.cpp archive did not contain whisper-cli.exe.');
      await cp(path.dirname(binary), this.#binaryDirectory, { recursive: true, force: true });

      this.#set({ stage: 'model', progress: BINARY_SHARE });
      const modelTarget = this.#modelPath(model);
      const partial = `${modelTarget}.part`;
      await download(MODEL_URLS[model], partial, (ratio) => {
        this.#set({ progress: BINARY_SHARE + ratio * (1 - BINARY_SHARE) });
      });
      await rename(partial, modelTarget);

      this.#settings.update({
        sttProvider: 'local',
        sttBinary: this.binaryPath,
        sttModelPath: modelTarget,
      });
      this.#state = { installed: true, installing: false, stage: 'ready', progress: 1 };
    } catch (error) {
      this.#state = {
        installed: false,
        installing: false,
        stage: 'error',
        progress: 0,
        message: errorMessage(error),
      };
    } finally {
      this.#installing = false;
      if (temporary) await rm(temporary, { recursive: true, force: true }).catch(() => undefined);
    }

    return this.status();
  }
}
