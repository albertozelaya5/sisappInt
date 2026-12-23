import { zodResolver } from '@hookform/resolvers/zod';
import type { ComponentProps, ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { CheckboxField, FormCard } from '@renderer/components/form-card';
import { Badge } from '@renderer/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import { Input } from '@renderer/components/ui/input';
import { FieldError, FieldHint, Label } from '@renderer/components/ui/label';
import { useUpdateProviderConfig } from '@renderer/features/providers/providers-queries';
import { cn } from '@renderer/lib/utils';
import { useAiProviderStore } from '@renderer/stores/ai-provider-store';
import { aiProviderConfigSchema, type AiProviderDescriptor } from '@shared/contracts/ai';

const STATE_LABEL: Record<AiProviderDescriptor['state'], string> = {
  ready: 'Ready',
  'signed-out': 'Signed out',
  'not-installed': 'Not installed',
  error: 'Error',
};

function OptionCard({
  checked,
  title,
  description,
  badge,
  ...input
}: ComponentProps<'input'> & { title: string; description: string; badge?: ReactNode }) {
  return (
    <label
      className={cn(
        'flex items-start gap-3 rounded-lg border p-3.5 transition-colors hover:bg-accent/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
        checked && 'border-primary/60 bg-primary/5',
      )}
    >
      <input type="radio" className="mt-1 accent-[var(--primary)]" checked={checked} {...input} />
      <span className="grid flex-1 gap-0.5">
        <span className="flex items-center justify-between gap-2 text-sm font-medium">
          {title}
          {badge}
        </span>
        <span className="text-[13px] text-muted-foreground">{description}</span>
      </span>
    </label>
  );
}

/** Which provider answers: client state in the ai-provider store, applied immediately. */
export function ProviderPicker({ providers }: { providers: AiProviderDescriptor[] }) {
  const selectedProviderId = useAiProviderStore((state) => state.selectedProviderId);
  const selectProvider = useAiProviderStore((state) => state.selectProvider);

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Provider</CardTitle>
          <CardDescription>
            No API keys: sisappInt uses tools you already have on this computer.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <fieldset className="grid gap-2">
          <legend className="sr-only">AI provider</legend>
          {providers.map((provider) => (
            <OptionCard
              key={provider.id}
              name="provider"
              value={provider.id}
              checked={selectedProviderId === provider.id}
              onChange={() => {
                selectProvider(provider.id);
              }}
              title={provider.label}
              description={provider.description}
              badge={
                <Badge variant={provider.state === 'ready' ? 'success' : 'warning'}>
                  {STATE_LABEL[provider.state]}
                </Badge>
              }
            />
          ))}
        </fieldset>
      </CardContent>
    </Card>
  );
}

const configFormSchema = aiProviderConfigSchema
  .pick({ timeoutSeconds: true, enabled: true })
  .extend({
    model: z.string().min(1),
    apiKey: z.string().max(500).optional(),
    baseUrl: z.string().max(500).optional(),
  });
type ConfigFormValues = z.infer<typeof configFormSchema>;

/** Per-provider options stored in the `ai_provider_configs` table. */
export function ProviderConfigForm({ provider }: { provider: AiProviderDescriptor }) {
  const update = useUpdateProviderConfig();
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ConfigFormValues>({
    resolver: zodResolver(configFormSchema),
    values: {
      model: provider.config.model ?? provider.defaultModel,
      timeoutSeconds: provider.config.timeoutSeconds,
      enabled: provider.config.enabled,
      apiKey: '',
      baseUrl: provider.config.baseUrl ?? '',
    },
  });
  const model = useWatch({ control, name: 'model' });

  const onSubmit = handleSubmit(async (values) => {
    await update.mutateAsync({ providerId: provider.id, ...values });
  });

  return (
    <FormCard
      title={`${provider.label.split(' (')[0] ?? provider.label} settings`}
      description="Saved in the local database for this provider."
      onSubmit={(event) => {
        onSubmit(event).catch(() => undefined);
      }}
      onDiscard={() => {
        reset();
      }}
      isDirty={isDirty}
      isSubmitting={isSubmitting}
      saved={update.isSuccess}
    >
      {provider.models.length > 1 && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Model</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {provider.models.map((option) => (
              <OptionCard
                key={option.id}
                value={option.id}
                checked={model === option.id}
                title={option.label}
                description={option.description}
                {...register('model')}
              />
            ))}
          </div>
          {provider.id === 'claude-code' && (
            <FieldHint>Only models included in your Claude plan are offered.</FieldHint>
          )}
        </fieldset>
      )}
      <div className="grid max-w-xs gap-2">
        <Label htmlFor="provider-timeout">Timeout (seconds)</Label>
        <Input
          id="provider-timeout"
          type="number"
          min={10}
          max={600}
          aria-invalid={errors.timeoutSeconds ? true : undefined}
          {...register('timeoutSeconds', { valueAsNumber: true })}
        />
        <FieldError>{errors.timeoutSeconds?.message}</FieldError>
        <FieldHint>How long to wait for a reply before giving up.</FieldHint>
      </div>
      <CheckboxField
        label="Enabled"
        description="When off, the assistant won’t use this provider."
        {...register('enabled')}
      />
      {provider.id !== 'claude-code' && provider.id !== 'echo' && (
        <>
          <div className="grid max-w-xs gap-2">
            <Label htmlFor="provider-api-key">API key</Label>
            <Input
              id="provider-api-key"
              type="password"
              placeholder={
                provider.config.hasApiKey ? 'Saved — leave empty to keep it' : 'Enter the API key'
              }
              {...register('apiKey')}
            />
            <FieldHint>Stored in this app’s local database — never sent anywhere else.</FieldHint>
          </div>
          <div className="grid max-w-xs gap-2">
            <Label htmlFor="provider-base-url">Base URL (optional)</Label>
            <Input
              id="provider-base-url"
              type="url"
              placeholder="Use the provider default"
              {...register('baseUrl')}
            />
          </div>
        </>
      )}
    </FormCard>
  );
}
