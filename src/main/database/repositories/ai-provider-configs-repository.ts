import type { DatabaseSync } from 'node:sqlite';
import type { AiProviderConfig, UpdateAiProviderConfigInput } from '@shared/contracts/ai';
import { bool, int, nowIso, nullableText, type Row } from '../sql';

export const DEFAULT_TIMEOUT_SECONDS = 180;

function normalizeKey(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

export function defaultProviderConfig(providerId: string): AiProviderConfig {
  return {
    providerId,
    model: null,
    apiKey: null,
    baseUrl: null,
    timeoutSeconds: DEFAULT_TIMEOUT_SECONDS,
    enabled: true,
    updatedAt: null,
  };
}

/** One row per provider that has been configured; others use defaults. */
export class AiProviderConfigsRepository {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  get(providerId: string): AiProviderConfig {
    const row = this.#db
      .prepare('SELECT * FROM ai_provider_configs WHERE provider_id = ?')
      .get(providerId);
    return row ? this.#toConfig(row) : defaultProviderConfig(providerId);
  }

  /** Insert-or-update; fields left out keep their current value. */
  upsert(input: UpdateAiProviderConfigInput): AiProviderConfig {
    const current = this.get(input.providerId);
    const next: AiProviderConfig = {
      providerId: input.providerId,
      model: input.model === undefined ? current.model : input.model,
      apiKey:
        input.apiKey === undefined || input.apiKey === ''
          ? current.apiKey
          : normalizeKey(input.apiKey),
      baseUrl:
        input.baseUrl === undefined || input.baseUrl === ''
          ? current.baseUrl
          : normalizeKey(input.baseUrl),
      timeoutSeconds: input.timeoutSeconds ?? current.timeoutSeconds,
      enabled: input.enabled ?? current.enabled,
      updatedAt: nowIso(),
    };
    this.#db
      .prepare(
        `INSERT INTO ai_provider_configs (provider_id, model, api_key, base_url, timeout_seconds, enabled, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (provider_id) DO UPDATE SET
           model = excluded.model,
           api_key = excluded.api_key,
           base_url = excluded.base_url,
           timeout_seconds = excluded.timeout_seconds,
           enabled = excluded.enabled,
           updated_at = excluded.updated_at`,
      )
      .run(
        next.providerId,
        next.model,
        next.apiKey,
        next.baseUrl,
        next.timeoutSeconds,
        next.enabled ? 1 : 0,
        next.updatedAt,
      );
    return next;
  }

  #toConfig(row: Row): AiProviderConfig {
    return {
      providerId: nullableText(row, 'provider_id') ?? '',
      model: nullableText(row, 'model'),
      apiKey: nullableText(row, 'api_key'),
      baseUrl: nullableText(row, 'base_url'),
      timeoutSeconds: int(row, 'timeout_seconds'),
      enabled: bool(row, 'enabled'),
      updatedAt: nullableText(row, 'updated_at'),
    };
  }
}
