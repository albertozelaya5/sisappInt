import type { DatabaseSync } from 'node:sqlite';
import { DEFAULT_VOICE_CONFIG, voiceConfigSchema, type VoiceConfig } from '@shared/contracts/voice';

/**
 * Voice settings persisted in the `settings` table under `voice.*` keys (same table the
 * SettingsRepository uses; unknown keys are ignored by it). `get()` returns the API keys
 * (used by main); `getAll()` masks them (never returned to the renderer).
 */
export class VoiceSettingsRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  /** Internal config, including API keys. */
  get(): VoiceConfig {
    return this.#parse(false);
  }

  /** Public config with API keys masked as undefined. */
  getAll(): VoiceConfig {
    return this.#parse(true);
  }

  update(patch: Partial<VoiceConfig>): VoiceConfig {
    const upsert = this.#db.prepare(`
      INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);
    const now = new Date().toISOString();
    for (const [key, keyName] of KEYS) {
      const value = patch[key];
      if (value === undefined) continue;
      upsert.run(keyName, JSON.stringify(value), now);
    }
    return this.getAll();
  }

  #parse(maskKeys: boolean): VoiceConfig {
    const config: VoiceConfig = { ...DEFAULT_VOICE_CONFIG };
    const select = this.#db.prepare('SELECT value FROM settings WHERE key = ?');
    for (const [key, keyName] of KEYS) {
      const row = select.get(keyName) as { value: string } | undefined;
      if (!row || typeof row.value !== 'string') continue;
      try {
        const parsed = voiceConfigSchema.shape[key].safeParse(JSON.parse(row.value));
        if (parsed.success) Object.assign(config, { [key]: parsed.data });
      } catch {
        // Corrupt JSON: keep the default for this key.
      }
    }
    return maskKeys ? { ...config, sttApiKey: undefined, ttsApiKey: undefined } : config;
  }
}

const KEYS: readonly (readonly [keyof VoiceConfig, string])[] = [
  ['sttProvider', 'voice.sttProvider'],
  ['sttBaseUrl', 'voice.sttBaseUrl'],
  ['sttModel', 'voice.sttModel'],
  ['sttBinary', 'voice.sttBinary'],
  ['sttModelPath', 'voice.sttModelPath'],
  ['sttApiKey', 'voice.sttApiKey'],
  ['ttsProvider', 'voice.ttsProvider'],
  ['ttsBaseUrl', 'voice.ttsBaseUrl'],
  ['ttsBinary', 'voice.ttsBinary'],
  ['ttsModel', 'voice.ttsModel'],
  ['ttsVoice', 'voice.ttsVoice'],
  ['ttsApiKey', 'voice.ttsApiKey'],
  ['language', 'voice.language'],
  ['silenceThresholdMs', 'voice.silenceThresholdMs'],
];
