import type { AiProviderDescriptor } from '@shared/contracts/ai';
import type { AiProvider } from './ai-provider';
import { ClaudeCodeProvider } from './providers/claude-code-provider';
import { EchoProvider } from './providers/echo-provider';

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

  async describeAll(refresh = false): Promise<AiProviderDescriptor[]> {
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
        };
      }),
    );
  }
}

export function createAiProviderRegistry(options: {
  claudeCodeWorkdir: string;
}): AiProviderRegistry {
  return new AiProviderRegistry()
    .register(new ClaudeCodeProvider(options.claudeCodeWorkdir))
    .register(new EchoProvider());
}
