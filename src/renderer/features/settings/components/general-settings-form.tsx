import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { FormCard } from '@renderer/components/form-card';
import { Input, Select } from '@renderer/components/ui/input';
import { FieldError, FieldHint, Label } from '@renderer/components/ui/label';
import { appSettingsSchema, THEMES, type AppSettings } from '@shared/contracts/settings';
import { useUpdateSettings } from '../settings-queries';

const generalSchema = appSettingsSchema.pick({ displayName: true, theme: true });
type GeneralValues = Pick<AppSettings, 'displayName' | 'theme'>;

const THEME_LABELS: Record<AppSettings['theme'], string> = {
  dark: 'Dark',
  light: 'Light',
  system: 'Match system',
};

export function GeneralSettingsForm({ settings }: { settings: AppSettings }) {
  const updateSettings = useUpdateSettings();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<GeneralValues>({
    resolver: zodResolver(generalSchema),
    defaultValues: { displayName: settings.displayName, theme: settings.theme },
  });

  const onSubmit = handleSubmit(async (values) => {
    const saved = await updateSettings.mutateAsync(values);
    reset({ displayName: saved.displayName, theme: saved.theme });
  });

  return (
    <FormCard
      title="Profile and appearance"
      description="Stored in the local database."
      onSubmit={(event) => {
        onSubmit(event).catch(() => undefined);
      }}
      onDiscard={() => {
        reset();
      }}
      isDirty={isDirty}
      isSubmitting={isSubmitting}
      saved={updateSettings.isSuccess}
    >
      <div className="grid gap-2">
        <Label htmlFor="displayName">Display name</Label>
        <Input
          id="displayName"
          autoComplete="off"
          placeholder="How the assistant should address you"
          aria-invalid={errors.displayName ? true : undefined}
          {...register('displayName')}
        />
        <FieldError>{errors.displayName?.message}</FieldError>
        <FieldHint>Used in greetings and passed to the assistant.</FieldHint>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="theme">Theme</Label>
        <Select id="theme" {...register('theme')}>
          {THEMES.map((theme) => (
            <option key={theme} value={theme}>
              {THEME_LABELS[theme]}
            </option>
          ))}
        </Select>
      </div>
    </FormCard>
  );
}
