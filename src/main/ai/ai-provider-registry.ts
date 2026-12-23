import type { AiProviderDescriptor } from '@shared/contracts/ai';
import { toDescriptorConfig } from '@shared/contracts/ai';
import type { AiProviderConfigsRepository } from '../database/repositories/ai-provider-configs-repository';
import type { AiProvider } from './ai-provider';
import {
  ANTHROPIC_MODELS,
  AnthropicProvider,
  GEMINI_MODELS,
  OPENAI_MODELS,
  OPENROUTER_MODELS,
  OpenAIHttpProvider,
} from './api-providers';
import { ClaudeCodeProvider } from './providers/claude-code-provider';
import { EchoProvider } from './providers/echo-provider';
import { OllamaProvider } from './ollama-provider';

export class AiProviderRegistry {
  readonly #providers = new Map<string, AiProvider>();

  register(provider: AiProvider): this {
    if (this.#providers.has(provider.id)) {
      throw new Error(`AI provider "${provider.id}" is already registered`);
    }
    this.#providers.set(provider.id, provider);
    return this;
  }

  has(id: string): boolean {
    return this.#providers.has(id);
  }

  get(id: string): AiProvider | undefined {
    return this.#providers.get(id);
  }

  /** Provider metadata + live status + the stored config, for the renderer. */
  async describeAll(
    configs: AiProviderConfigsRepository,
    refresh = false,
  ): Promise<AiProviderDescriptor[]> {
    return Promise.all(
      [...this.#providers.values()].map(async (provider) => {
        const status = await provider.getStatus(refresh);
        return {
          id: provider.id,
          label: provider.label,
          kind: provider.kind,
          description: provider.description,
          state: status.state,
          stateDetail: status.detail,
          models: [...provider.models],
          defaultModel: provider.defaultModel,
          config: toDescriptorConfig(configs.get(provider.id)),
        };
      }),
    );
  }
}

export function createAiProviderRegistry(options: {
  claudeCodeWorkdir: string;
  providerConfigs: AiProviderConfigsRepository;
}): AiProviderRegistry {
  const { providerConfigs } = options;
  return new AiProviderRegistry()
    .register(new ClaudeCodeProvider(options.claudeCodeWorkdir))
    .register(new EchoProvider())
    .register(
      new OpenAIHttpProvider({
        id: 'openai',
        label: 'OpenAI',
        description:
          'OpenAI Chat Completions API — GPT and o-series models. Default endpoint: https://api.openai.com/v1.',
        models: OPENAI_MODELS,
        defaultModel: 'gpt-4o',
        configs: providerConfigs,
      }),
    )
    .register(
      new OpenAIHttpProvider({
        id: 'gemini',
        label: 'Google Gemini',
        description:
          'Gemini via Google’s OpenAI-compatible endpoint — strong at reasoning and long context.',
        models: GEMINI_MODELS,
        defaultModel: 'gemini-2.5-flash',
        configs: providerConfigs,
        defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      }),
    )
    .register(
      new OpenAIHttpProvider({
        id: 'openrouter',
        label: 'OpenRouter',
        description: 'One API to many models — OpenAI, Anthropic and Google through a single key.',
        models: OPENROUTER_MODELS,
        defaultModel: 'openai/gpt-4o',
        configs: providerConfigs,
        defaultBaseUrl: 'https://openrouter.ai/api/v1',
      }),
    )
    .register(
      new AnthropicProvider({
        models: ANTHROPIC_MODELS,
        defaultModel: 'claude-sonnet-4-5',
        configs: providerConfigs,
      }),
    )
    .register(new OllamaProvider({ configs: providerConfigs }));
}
