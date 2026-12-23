import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useShallow } from 'zustand/react/shallow';
import { CheckboxField, FormCard } from '@renderer/components/form-card';
import { Button } from '@renderer/components/ui/button';
import { Input, Select } from '@renderer/components/ui/input';
import { FieldError, Label } from '@renderer/components/ui/label';
import { toast } from '@renderer/lib/toast';
import { cn } from '@renderer/lib/utils';
import {
  selectAppPreferences,
  useAppPreferencesStore,
} from '@renderer/stores/app-preferences-store';
import { selectOverlayPreferences, useOverlayStore } from '@renderer/stores/overlay-store';
import {
  AI_COACHING_DEPTHS,
  AI_COACHING_LENGTHS,
  appPreferencesSchema,
  CODE_FONT_SIZES,
  DEFAULT_APP_PREFERENCES,
  LINE_NUMBER_MODES,
  type AppPreferences,
} from '@shared/contracts/app-preferences';
import {
  DEFAULT_OVERLAY_PREFERENCES,
  OVERLAY_POSITIONS,
  overlayPreferencesSchema,
  type OverlayPreferences,
} from '@shared/contracts/overlay';

const FONT_SIZE_LABELS: Record<AppPreferences['codeFontSize'], string> = {
  sm: 'Small',
  md: 'Medium',
  lg: 'Large',
};
const LINE_NUMBER_LABELS: Record<AppPreferences['lineNumbers'], string> = {
  auto: 'For longer snippets',
  always: 'Always',
  never: 'Never',
};
const AI_COACHING_DEPTH_LABELS: Record<AppPreferences['aiCoachingDepth'], string> = {
  beginner: 'Fundamentals',
  interview: 'Interview-ready',
  expert: 'Expert level',
};
const AI_COACHING_LENGTH_LABELS: Record<AppPreferences['aiCoachingLength'], string> = {
  brief: 'Brief',
  standard: 'Standard',
  detailed: 'Detailed',
};
const POSITION_LABELS: Record<OverlayPreferences['position'], string> = {
  'top-left': 'Top left',
  'top-right': 'Top right',
  'bottom-left': 'Bottom left',
  'bottom-right': 'Bottom right',
};

/** Renderer-only preferences: RHF + Zod writing to the app-preferences Zustand store. */
export function AppPreferencesForm() {
  const current = useAppPreferencesStore(useShallow(selectAppPreferences));
  const setPreferences = useAppPreferencesStore((state) => state.setPreferences);
  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting, isSubmitSuccessful },
  } = useForm<AppPreferences>({
    resolver: zodResolver(appPreferencesSchema),
    values: current,
  });

  return (
    <FormCard
      title="Editor and chat"
      description="Saved on this device only."
      onSubmit={(event) => {
        void handleSubmit((values) => {
          setPreferences(values);
        })(event);
      }}
      onDiscard={() => {
        reset();
      }}
      isDirty={isDirty}
      isSubmitting={isSubmitting}
      saved={isSubmitSuccessful}
      footerStart={
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setPreferences(DEFAULT_APP_PREFERENCES);
            toast.success('Preferences reset');
          }}
        >
          Reset to defaults
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="code-font-size">Code font size</Label>
          <Select id="code-font-size" {...register('codeFontSize')}>
            {CODE_FONT_SIZES.map((size) => (
              <option key={size} value={size}>
                {FONT_SIZE_LABELS[size]}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="line-numbers">Line numbers</Label>
          <Select id="line-numbers" {...register('lineNumbers')}>
            {LINE_NUMBER_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {LINE_NUMBER_LABELS[mode]}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="ai-coaching-depth">AI answer depth</Label>
          <Select id="ai-coaching-depth" {...register('aiCoachingDepth')}>
            {AI_COACHING_DEPTHS.map((depth) => (
              <option key={depth} value={depth}>
                {AI_COACHING_DEPTH_LABELS[depth]}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="ai-coaching-length">AI answer length</Label>
          <Select id="ai-coaching-length" {...register('aiCoachingLength')}>
            {AI_COACHING_LENGTHS.map((length) => (
              <option key={length} value={length}>
                {AI_COACHING_LENGTH_LABELS[length]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <CheckboxField
        label="Send with Enter"
        description="Off: Enter adds a line and Ctrl+Enter sends."
        {...register('sendWithEnter')}
      />
      <CheckboxField
        label="Reduce motion"
        description="Turns off animations in the app."
        {...register('reduceMotion')}
      />
    </FormCard>
  );
}

/** Overlay layout: RHF + Zod writing to the overlay Zustand store, with a live preview. */
export function OverlayPreferencesForm() {
  const current = useOverlayStore(useShallow(selectOverlayPreferences));
  const setOverlayPreferences = useOverlayStore((state) => state.setOverlayPreferences);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting, isSubmitSuccessful },
  } = useForm<OverlayPreferences>({
    resolver: zodResolver(overlayPreferencesSchema),
    values: current,
  });
  const preview = useWatch({ control });
  const position = preview.position ?? current.position;

  return (
    <FormCard
      title="Practice overlay"
      description="Layout of the compact timer view planned for mock interviews."
      onSubmit={(event) => {
        void handleSubmit((values) => {
          setOverlayPreferences(values);
        })(event);
      }}
      onDiscard={() => {
        reset();
      }}
      isDirty={isDirty}
      isSubmitting={isSubmitting}
      saved={isSubmitSuccessful}
      footerStart={
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setOverlayPreferences(DEFAULT_OVERLAY_PREFERENCES);
            toast.success('Overlay reset');
          }}
        >
          Reset to defaults
        </Button>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="overlay-position">Position</Label>
              <Select id="overlay-position" {...register('position')}>
                {OVERLAY_POSITIONS.map((value) => (
                  <option key={value} value={value}>
                    {POSITION_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="overlay-opacity">Opacity</Label>
              <Input
                id="overlay-opacity"
                type="number"
                min={0.6}
                max={1}
                step={0.05}
                aria-invalid={errors.opacity ? true : undefined}
                {...register('opacity', { valueAsNumber: true })}
              />
              <FieldError>{errors.opacity?.message}</FieldError>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="overlay-scale">Text size</Label>
              <Input
                id="overlay-scale"
                type="number"
                min={0.85}
                max={1.25}
                step={0.05}
                aria-invalid={errors.fontScale ? true : undefined}
                {...register('fontScale', { valueAsNumber: true })}
              />
              <FieldError>{errors.fontScale?.message}</FieldError>
            </div>
          </div>
          <CheckboxField label="Show timer" {...register('showTimer')} />
          <CheckboxField label="Compact layout" {...register('compact')} />
        </div>

        <div aria-label="Overlay preview" className="relative h-36 rounded-lg border bg-muted/40">
          <div
            className={cn(
              'absolute m-2 rounded-md border bg-popover px-2.5 py-1.5 shadow-lg transition-all',
              position.startsWith('top') ? 'top-0' : 'bottom-0',
              position.endsWith('left') ? 'left-0' : 'right-0',
            )}
            style={{
              opacity: Number.isFinite(preview.opacity) ? preview.opacity : current.opacity,
              fontSize: `${String(12 * (Number.isFinite(preview.fontScale) ? (preview.fontScale ?? 1) : 1))}px`,
            }}
          >
            {preview.showTimer && <p className="font-mono font-semibold">12:34</p>}
            {!preview.compact && <p className="text-muted-foreground">Two Sum · hints</p>}
          </div>
        </div>
      </div>
    </FormCard>
  );
}
