import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { CheckboxField, FormCard } from '@renderer/components/form-card';
import { Input, Select } from '@renderer/components/ui/input';
import { FieldError, FieldHint, Label } from '@renderer/components/ui/label';
import {
  CAPTURE_FORMATS,
  CAPTURE_SOURCES,
  screenCapturePreferencesSchema,
  type ScreenCapturePreferences,
} from '@shared/contracts/screen-capture';
import { useUpdateSettings } from '../settings-queries';

const SOURCE_LABELS: Record<ScreenCapturePreferences['source'], string> = {
  region: 'Selected region',
  window: 'A window',
  screen: 'Entire screen',
};

/** Nested object setting (`settings.screenCapture`) edited as one form. */
export function ScreenCaptureForm({ preferences }: { preferences: ScreenCapturePreferences }) {
  const updateSettings = useUpdateSettings();
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ScreenCapturePreferences>({
    resolver: zodResolver(screenCapturePreferencesSchema),
    defaultValues: preferences,
  });
  const format = useWatch({ control, name: 'format' });

  const onSubmit = handleSubmit(async (values) => {
    const saved = await updateSettings.mutateAsync({ screenCapture: values });
    reset(saved.screenCapture);
  });

  return (
    <FormCard
      title="Screen Analyzer capture"
      description="Used when image input arrives. Every capture is started by you."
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
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="capture-source">Capture</Label>
          <Select id="capture-source" {...register('source')}>
            {CAPTURE_SOURCES.map((source) => (
              <option key={source} value={source}>
                {SOURCE_LABELS[source]}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="capture-format">Image format</Label>
          <Select id="capture-format" {...register('format')}>
            {CAPTURE_FORMATS.map((value) => (
              <option key={value} value={value}>
                {value.toUpperCase()}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="capture-quality">JPEG quality</Label>
          <Input
            id="capture-quality"
            type="number"
            min={50}
            max={100}
            disabled={format !== 'jpeg'}
            aria-invalid={errors.jpegQuality ? true : undefined}
            {...register('jpegQuality', { valueAsNumber: true })}
          />
          <FieldError>{errors.jpegQuality?.message}</FieldError>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="capture-width">Max width (px)</Label>
          <Input
            id="capture-width"
            type="number"
            min={640}
            max={3840}
            step={10}
            aria-invalid={errors.maxWidth ? true : undefined}
            {...register('maxWidth', { valueAsNumber: true })}
          />
          <FieldError>{errors.maxWidth?.message}</FieldError>
          <FieldHint>Larger images are scaled down.</FieldHint>
        </div>
      </div>
      <CheckboxField
        label="Ask before sending"
        description="Preview each capture before it goes to the assistant."
        {...register('confirmBeforeSending')}
      />
      <CheckboxField
        label="Keep captures in history"
        description="Off: images are discarded after analysis."
        {...register('keepInHistory')}
      />
    </FormCard>
  );
}
