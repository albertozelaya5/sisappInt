import type { DatabaseSync } from 'node:sqlite';
import {
  appSettingsSchema,
  DEFAULT_APP_SETTINGS,
  type AppSettingKey,
  type AppSettings,
  type UpdateSettingsInput,
} from '@shared/contracts/settings';

const SETTING_KEYS = Object.keys(DEFAULT_APP_SETTINGS) as AppSettingKey[];

function isSettingKey(value: unknown): value is AppSettingKey {
  return typeof value === 'string' && (SETTING_KEYS as string[]).includes(value);
}

/** Key/value settings stored as JSON. Invalid or unknown stored values fall back to defaults. */
export class SettingsRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  getAll(): AppSettings {
    const settings: AppSettings = { ...DEFAULT_APP_SETTINGS };
    const rows = this.#db.prepare('SELECT key, value FROM settings').all();

    for (const row of rows) {
      const key = row.key;
      const value = row.value;
      if (!isSettingKey(key) || typeof value !== 'string') continue;

      try {
        const parsed = appSettingsSchema.shape[key].safeParse(JSON.parse(value));
        if (parsed.success) Object.assign(settings, { [key]: parsed.data });
      } catch {
        // Corrupt JSON: keep the default for this key.
      }
    }

    return settings;
  }

  update(patch: UpdateSettingsInput): AppSettings {
    const upsert = this.#db.prepare(`
      INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);
    const now = new Date().toISOString();

    this.#db.exec('BEGIN');
    try {
      for (const [key, value] of Object.entries(patch)) {
        if (isSettingKey(key)) upsert.run(key, JSON.stringify(value), now);
      }
      this.#db.exec('COMMIT');
    } catch (error) {
      this.#db.exec('ROLLBACK');
      throw error;
    }

    return this.getAll();
  }
}
