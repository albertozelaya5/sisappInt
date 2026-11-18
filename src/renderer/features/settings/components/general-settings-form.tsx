import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { ErrorState } from '@renderer/components/error-state';
import { Button } from '@renderer/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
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
    <form
      noValidate
      onSubmit={(event) => {
        onSubmit(event).catch(() => undefined);
      }}
    >
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Profile and appearance</CardTitle>
            <CardDescription>Saved on this device.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-5">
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
