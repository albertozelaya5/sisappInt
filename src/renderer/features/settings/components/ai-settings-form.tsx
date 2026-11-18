import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ErrorState } from '@renderer/components/error-state';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import { FieldError, Label } from '@renderer/components/ui/label';
import { cn } from '@renderer/lib/utils';
import type { AiProviderDescriptor } from '@shared/contracts/ai';
import { appSettingsSchema, type AppSettings } from '@shared/contracts/settings';
import { useUpdateSettings } from '../settings-queries';

const aiSchema = appSettingsSchema.pick({ aiProviderId: true, claudeCodeModel: true });
type AiValues = Pick<AppSettings, 'aiProviderId' | 'claudeCodeModel'>;

const STATE_LABEL: Record<AiProviderDescriptor['state'], string> = {
  ready: 'Ready',
  'signed-out': 'Signed out',
  'not-installed': 'Not installed',
  error: 'Error',
};

interface AiSettingsFormProps {
  settings: AppSettings;
  providers: AiProviderDescriptor[];
}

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
        'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors hover:bg-accent/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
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

export function AiSettingsForm({ settings, providers }: AiSettingsFormProps) {
  const updateSettings = useUpdateSettings();
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<AiValues>({
    resolver: zodResolver(aiSchema),
    defaultValues: {
      aiProviderId: settings.aiProviderId,
      claudeCodeModel: settings.claudeCodeModel,
    },
  });
  const providerId = useWatch({ control, name: 'aiProviderId' });
  const model = useWatch({ control, name: 'claudeCodeModel' });
  const claudeCode = providers.find((provider) => provider.id === 'claude-code');

  const onSubmit = handleSubmit(async (values) => {
    const saved = await updateSettings.mutateAsync(values);
    reset({ aiProviderId: saved.aiProviderId, claudeCodeModel: saved.claudeCodeModel });
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        onSubmit(event).catch(() => undefined);
      }}
    >
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Provider and model</CardTitle>
            <CardDescription>
              No API keys: Interview Copilot uses tools you already have on this computer.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-6">
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Provider</legend>
            {providers.map((provider) => (
              <OptionCard
                key={provider.id}
                value={provider.id}
                checked={providerId === provider.id}
                title={provider.label}
                description={provider.description}
                badge={
                  <Badge variant={provider.state === 'ready' ? 'success' : 'warning'}>
                    {STATE_LABEL[provider.state]}
                  </Badge>
                }
                {...register('aiProviderId')}
              />
            ))}
            <FieldError>{errors.aiProviderId?.message}</FieldError>
          </fieldset>

          {providerId === 'claude-code' && claudeCode && (
            <fieldset className="grid gap-2">
              <legend className="mb-2 text-sm font-medium">Claude model</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {claudeCode.models.map((option) => (
                  <OptionCard
                    key={option.id}
                    value={option.id}
                    checked={model === option.id}
                    title={option.label}
                    description={option.description}
                    {...register('claudeCodeModel')}
                  />
                ))}
              </div>
              <Label className="mt-1 text-xs font-normal text-muted-foreground">
                Only models included in your Claude plan are offered, so there are no extra charges.
              </Label>
            </fieldset>
          )}

          {updateSettings.isError && <ErrorState error={updateSettings.error} title="Not saved" />}
        </CardContent>
        <CardFooter className="justify-end">
          {updateSettings.isSuccess && !isDirty && (
            <span className="mr-auto inline-flex items-center gap-1.5 text-sm text-success">
              <Check className="size-4" aria-hidden /> Saved
            </span>
          )}
          <Button
            variant="ghost"
            disabled={!isDirty || isSubmitting}
            onClick={() => {
              reset();
            }}
          >
            Discard
          </Button>
          <Button type="submit" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
