import type { AiProviderRegistry } from '../ai/ai-provider-registry';
import { AssistantError, type AssistantService } from '../assistant/assistant-service';
import type { DatabaseHandle } from '../database/database';
import type { SessionsRepository } from '../database/repositories/sessions-repository';
import type { SettingsRepository } from '../database/repositories/settings-repository';
import { getAppInfo } from '../desktop/app-info';
import { IpcHandlerError, type IpcHandlers } from './register-ipc';

export interface MainServices {
  database: DatabaseHandle;
  settings: SettingsRepository;
  sessions: SessionsRepository;
  aiProviders: AiProviderRegistry;
  assistant: AssistantService;
}

/** Thin adapters: validation happens before these run, business logic lives in the services. */
export function createIpcHandlers(services: MainServices): IpcHandlers {
  return {
    'app:get-info': () => getAppInfo(services.database.sqliteVersion),

    'settings:get': () => services.settings.getAll(),

    'settings:update': (patch) => {
      if (patch.aiProviderId !== undefined && !services.aiProviders.has(patch.aiProviderId)) {
        throw new IpcHandlerError(
          'VALIDATION_ERROR',
          `Unknown AI provider "${patch.aiProviderId}".`,
        );
      }
      return services.settings.update(patch);
    },

    'ai:list-providers': (input) => services.aiProviders.describeAll(input?.refresh ?? false),

    'assistant:send': async (input) => {
      try {
        return await services.assistant.send(input);
      } catch (error) {
        if (error instanceof AssistantError) {
          throw new IpcHandlerError(
            error.kind === 'not-found' ? 'NOT_FOUND' : 'PROVIDER_ERROR',
            error.message,
          );
        }
        throw error;
      }
    },

    'sessions:list': (input) => services.sessions.list(input ?? {}),

    'sessions:get': ({ id }) => {
      const session = services.sessions.get(id);
      if (!session) throw new IpcHandlerError('NOT_FOUND', 'That session no longer exists.');
      return session;
    },

    'sessions:delete': ({ id }) => ({ deleted: services.sessions.delete(id) }),

    'stats:get': () => services.sessions.stats(),
  };
}
