import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { FormCard } from '@renderer/components/form-card';
import { Input, Select } from '@renderer/components/ui/input';
import { FieldError, FieldHint, Label } from '@renderer/components/ui/label';
import {
  STT_PROVIDERS,
  TTS_PROVIDERS,
  VOICE_LANGUAGES,
  voiceConfigSchema,
  type VoiceConfig,
} from '@shared/contracts/voice';
import { useUpdateVoiceConfig } from '@renderer/features/voice/voice-queries';

const STT_PROVIDER_LABELS: Record<(typeof STT_PROVIDERS)[number], string> = {
  openai: 'OpenAI-compatible (Whisper API)',
  local: 'Whisper on this PC (recommended)',
};

const TTS_PROVIDER_LABELS: Record<(typeof TTS_PROVIDERS)[number], string> = {
  'espeak-ng': 'Local espeak-ng',
  openai: 'OpenAI-compatible',
};

const LANGUAGE_LABELS: Record<(typeof VOICE_LANGUAGES)[number], string> = {
  auto: 'Auto detect',
  en: 'English',
  es: 'Spanish',
  pt: 'Portuguese',
  de: 'German',
  fr: 'French',
};

/** Same config, with the (masked) API keys edited as plain strings. */
const voiceFormSchema = voiceConfigSchema.extend({
  sttApiKey: z.string().max(500),
  ttsApiKey: z.string().max(500),
});

type VoiceFormValues = z.infer<typeof voiceFormSchema>;

/**
 * Voice providers: speech-to-text (OpenAI-compatible or local whisper.cpp) and
 * text-to-speech (local espeak-ng or OpenAI-compatible). Answers fall back to the
 * system voices when no TTS provider is available.
 */
export function VoiceSettingsForm({ config }: { config: VoiceConfig }) {
  const update = useUpdateVoiceConfig();
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<VoiceFormValues>({
    resolver: zodResolver(voiceFormSchema),
    defaultValues: {
      ...config,
      sttApiKey: config.sttApiKey ?? '',
      ttsApiKey: config.ttsApiKey ?? '',
    },
  });
  const sttProvider = useWatch({ control, name: 'sttProvider' });
  const ttsProvider = useWatch({ control, name: 'ttsProvider' });

  const onSubmit = handleSubmit(async (values) => {
    const patch: Partial<VoiceConfig> = { ...values };
    // Empty key fields mean "keep the saved key"; omit them so they aren't cleared.
    if (!values.sttApiKey) delete patch.sttApiKey;
    if (!values.ttsApiKey) delete patch.ttsApiKey;
    const saved = await update.mutateAsync(patch);
    reset({ ...saved, sttApiKey: '', ttsApiKey: '' });
  });

  return (
    <FormCard
      title="Voice"
      description="How your speech becomes text, and how the answer is read aloud."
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
      <div className="grid gap-2">
        <Label htmlFor="voice-stt-provider">Speech-to-text</Label>
        <Select id="voice-stt-provider" {...register('sttProvider')}>
          {STT_PROVIDERS.map((provider) => (
            <option key={provider} value={provider}>
              {STT_PROVIDER_LABELS[provider]}
            </option>
          ))}
        </Select>
        <FieldHint>
          Local Whisper is downloaded once from the Voice page and runs offline. Without a
          speech-to-text provider the Voice workspace cannot hear the question.
        </FieldHint>
      </div>

      {sttProvider === 'openai' ? (
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="voice-stt-key">API key</Label>
            <Input
              id="voice-stt-key"
              type="password"
              autoComplete="off"
              placeholder="Leave empty to keep the saved key"
              {...register('sttApiKey')}
            />
            <FieldError>{errors.sttApiKey?.message}</FieldError>
            <FieldHint>OpenAI, Groq or any OpenAI-compatible transcription endpoint.</FieldHint>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="voice-stt-url">Base URL</Label>
              <Input id="voice-stt-url" type="url" {...register('sttBaseUrl')} />
              <FieldError>{errors.sttBaseUrl?.message}</FieldError>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="voice-stt-model">Model</Label>
              <Input id="voice-stt-model" {...register('sttModel')} />
              <FieldError>{errors.sttModel?.message}</FieldError>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="voice-stt-binary">whisper.cpp binary</Label>
            <Input
              id="voice-stt-binary"
              placeholder="Auto-detect on PATH (whisper-cli)"
              {...register('sttBinary')}
            />
            <FieldError>{errors.sttBinary?.message}</FieldError>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="voice-stt-model-path">Model file</Label>
            <Input
              id="voice-stt-model-path"
              placeholder="C:\models\ggml-base.bin"
              {...register('sttModelPath')}
            />
            <FieldError>{errors.sttModelPath?.message}</FieldError>
            <FieldHint>Download whisper.cpp and a ggml model, then point to both files.</FieldHint>
          </div>
        </div>
      )}

      <div className="grid gap-2">
        <Label htmlFor="voice-tts-provider">Text-to-speech</Label>
        <Select id="voice-tts-provider" {...register('ttsProvider')}>
          {TTS_PROVIDERS.map((provider) => (
            <option key={provider} value={provider}>
              {TTS_PROVIDER_LABELS[provider]}
            </option>
          ))}
        </Select>
        <FieldHint>
          If it is not installed, the answer is still read with the system voices.
        </FieldHint>
      </div>

      {ttsProvider === 'openai' ? (
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="voice-tts-key">API key</Label>
            <Input
              id="voice-tts-key"
              type="password"
              autoComplete="off"
              placeholder="Leave empty to keep the saved key"
              {...register('ttsApiKey')}
            />
            <FieldError>{errors.ttsApiKey?.message}</FieldError>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="voice-tts-url">Base URL</Label>
              <Input id="voice-tts-url" type="url" {...register('ttsBaseUrl')} />
              <FieldError>{errors.ttsBaseUrl?.message}</FieldError>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="voice-tts-model">Model</Label>
              <Input id="voice-tts-model" {...register('ttsModel')} />
              <FieldError>{errors.ttsModel?.message}</FieldError>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="voice-tts-voice">Voice</Label>
            <Input id="voice-tts-voice" placeholder="alloy" {...register('ttsVoice')} />
            <FieldError>{errors.ttsVoice?.message}</FieldError>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="voice-tts-binary">espeak-ng binary</Label>
            <Input
              id="voice-tts-binary"
              placeholder="Auto-detect on PATH"
              {...register('ttsBinary')}
            />
            <FieldError>{errors.ttsBinary?.message}</FieldError>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="voice-tts-voice-espeak">Voice</Label>
            <Input id="voice-tts-voice-espeak" placeholder="en-us" {...register('ttsVoice')} />
            <FieldError>{errors.ttsVoice?.message}</FieldError>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="voice-language">Language</Label>
          <Select id="voice-language" {...register('language')}>
            {VOICE_LANGUAGES.map((language) => (
              <option key={language} value={language}>
                {LANGUAGE_LABELS[language]}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="voice-silence">Pause before answering (ms)</Label>
          <Input
            id="voice-silence"
            type="number"
            min={200}
            max={3000}
            step={100}
            aria-invalid={errors.silenceThresholdMs ? true : undefined}
            {...register('silenceThresholdMs', { valueAsNumber: true })}
          />
          <FieldError>{errors.silenceThresholdMs?.message}</FieldError>
          <FieldHint>Stop talking for this long and the question is sent automatically.</FieldHint>
        </div>
      </div>
    </FormCard>
  );
}
