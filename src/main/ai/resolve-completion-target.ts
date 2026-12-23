import { AiProviderError, type AiProvider } from './ai-provider';
import type { AiProviderConfig, AiModelOption } from '@shared/contracts/ai';
import type { AiProviderConfigsRepository } from '../database/repositories/ai-provider-configs-repository';
import type { AiProviderRegistry } from './ai-provider-registry';

export interface ResolvedCompletionTarget {
  provider: AiProvider;
  config: AiProviderConfig;
  model: AiModelOption;
}

/**
 * Shared by every AI service (docs/PHASE-4-PLAN.md D5). Throws the user-facing error when the
 * provider is missing or disabled; async status checks stay per-caller.
 */
export function resolveCompletionTarget(input: {
  providerId: string;
  providers: AiProviderRegistry;
  providerConfigs: AiProviderConfigsRepository;
}): ResolvedCompletionTarget {
  const provider = input.providers.get(input.providerId);
  if (!provider) {
    throw new AiProviderError(
      'That AI provider is not available. Choose another in Settings → AI.',
    );
  }
  const config = input.providerConfigs.get(provider.id);
  if (!config.enabled) {
    throw new AiProviderError(`${provider.label} is turned off in Settings → AI.`);
  }
  const selected = provider.models.some((model) => model.id === config.model)
    ? (config.model ?? provider.defaultModel)
    : provider.defaultModel;
  const model = provider.models.find((option) => option.id === selected);
  if (!model) {
    throw new AiProviderError(`${provider.label} has no model “${selected}”.`);
  }
  return { provider, config, model };
}
