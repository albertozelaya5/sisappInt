import { Download, Mic } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import { Select } from '@renderer/components/ui/input';
import { FieldHint, Label } from '@renderer/components/ui/label';
import { ChatMessage } from '@renderer/components/chat-message';
import { ErrorState } from '@renderer/components/error-state';
import { useActiveProvider } from '@renderer/features/providers/providers-queries';
import {
  DEFAULT_VOICE_CONFIG,
  type WhisperModel,
  type WhisperStatus,
} from '@shared/contracts/voice';
import { useInstallWhisper, useVoiceConfig, useVoiceReadiness } from './voice-queries';
import { useVoice, type VoiceStatus } from './use-voice';

const MODEL_OPTIONS: Record<WhisperModel, string> = {
  base: 'Standard — 142 MB, faster',
  small: 'High accuracy — 466 MB, slower',
};

const STAGE_LABELS = {
  idle: 'Preparing…',
  binary: 'Downloading the Whisper engine…',
  extracting: 'Unpacking the engine…',
  model: 'Downloading the language model…',
  ready: 'Ready',
  error: 'Download failed',
} as const;

function formatMMSS(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const BADGES: Record<VoiceStatus, string> = {
  idle: 'Idle',
  recording: 'Listening',
  paused: 'Paused',
  classifying: 'Transcribing…',
  generating: 'Thinking…',
  speaking: 'Answering aloud…',
  done: 'Answered',
};

/** One-time Whisper download: recognition then works offline, without an API key. */
function WhisperSetup({ reason, whisper }: { reason?: string; whisper: WhisperStatus }) {
  const install = useInstallWhisper();
  const [model, setModel] = useState<WhisperModel>('base');
  const progress = whisper.progress;
  const installing = whisper.installing || install.isPending;
  const failed = whisper.stage === 'error';

  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <p className="text-sm font-medium text-foreground">Set up speech-to-text</p>
        <p className="text-sm text-muted-foreground">
          {reason ?? 'The Voice workspace needs a speech-to-text engine to hear your questions.'}
        </p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="whisper-model">Whisper model</Label>
        <Select
          id="whisper-model"
          value={model}
          disabled={installing}
          onChange={(event) => {
            setModel(event.target.value as WhisperModel);
          }}
        >
          {(Object.keys(MODEL_OPTIONS) as WhisperModel[]).map((option) => (
            <option key={option} value={option}>
              {MODEL_OPTIONS[option]}
            </option>
          ))}
        </Select>
        <FieldHint>
          Runs on this PC only; nothing is uploaded. You can change it later in Settings → Voice.
        </FieldHint>
      </div>

      {installing && (
        <div className="grid gap-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <span className="text-[11px] text-muted-foreground">
            {STAGE_LABELS[whisper.stage]} {Math.round(progress * 100)}%
          </span>
        </div>
      )}

      {failed && whisper.message && <ErrorState error={whisper.message} />}

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          size="sm"
          disabled={installing}
          onClick={() => {
            install.mutate(model);
          }}
        >
          <Download aria-hidden />
          {installing ? 'Downloading…' : failed ? 'Try the download again' : 'Download Whisper'}
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link to="/settings?tab=voice">Use an OpenAI-compatible key instead</Link>
        </Button>
      </div>
    </div>
  );
}

/**
 * Voice interview assistant workspace: record, transcribe, detect the question,
 * ask the assistant and play the answer aloud.
 */
export function VoiceWorkspace() {
  const activeProvider = useActiveProvider();
  const voiceConfig = useVoiceConfig();
  const readiness = useVoiceReadiness();
  const config = voiceConfig.data ?? DEFAULT_VOICE_CONFIG;
  const providerId = activeProvider.provider?.id ?? null;
  const [source, setSource] = useState<'system' | 'microphone'>('system');
  const ready = readiness.data?.ready ?? false;

  const voice = useVoice({
    language: config.language,
    silenceThresholdMs: config.silenceThresholdMs,
    providerId,
    source,
  });

  const silenceSeconds = Math.round(config.silenceThresholdMs / 100) / 10;
  const canAnswer = voice.status === 'recording';

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Mic className="size-4 text-primary" aria-hidden />
          <CardTitle className="text-[13px]">Voice interview</CardTitle>
        </div>
        <CardDescription>
          {ready
            ? `Listening for questions. After ${silenceSeconds.toString()}s of silence it transcribes and suggests an answer.`
            : 'A one-time download enables offline transcription and spoken answers.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5">
        {readiness.isError && (
          <ErrorState error={readiness.error} onRetry={() => void readiness.refetch()} />
        )}

        {readiness.isLoading && <p className="text-sm text-muted-foreground">Checking…</p>}

        {readiness.data && !ready && (
          <WhisperSetup reason={readiness.data.reason} whisper={readiness.data.whisper} />
        )}

        {/* Controls render while readiness is still loading so the section always has
            focusable content: Tab right after opening Voice stays inside the page. */}
        {(ready || readiness.isLoading) && (
          <>
            {voice.error && (
              <ErrorState
                error={voice.error}
                action={
                  <Button size="sm" variant="outline" asChild>
                    <Link to="/settings?tab=voice">Voice settings</Link>
                  </Button>
                }
              />
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                aria-label="Audio source"
                className="w-auto"
                value={source}
                disabled={voice.status !== 'idle' && voice.status !== 'done'}
                onChange={(event) => {
                  setSource(event.target.value as 'system' | 'microphone');
                }}
              >
                <option value="system">System audio</option>
                <option value="microphone">Microphone</option>
              </Select>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void voice.start()}
                disabled={voice.status !== 'idle' && voice.status !== 'done'}
              >
                Start listening
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={voice.pause}
                disabled={voice.status !== 'recording'}
              >
                Pause
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={voice.resume}
                disabled={voice.status !== 'paused'}
              >
                Resume
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={voice.finishSpeaking}
                disabled={!canAnswer}
              >
                Answer now
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={voice.stop}
                disabled={voice.status === 'idle'}
              >
                Stop
              </Button>
              <Badge variant={voice.status === 'recording' ? 'default' : 'outline'}>
                {BADGES[voice.status]}
              </Badge>
              {voice.transcription === '' && voice.status === 'idle' && (
                <span className="text-[11px] text-muted-foreground">No speech yet.</span>
              )}
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-100"
                style={{ width: `${Math.min(100, voice.activityLevel * 8)}%` }}
                aria-hidden
              />
            </div>

            {voice.transcription !== '' && (
              <div className="grid gap-1">
                <label className="text-[11px] font-semibold text-muted-foreground">
                  Transcription
                </label>
                <div className="max-h-40 overflow-y-auto rounded-xl border bg-card px-3 py-2 text-sm text-foreground">
                  {voice.transcription}
                </div>
              </div>
            )}

            {voice.question && (
              <div className="grid gap-1">
                <label className="text-[11px] font-semibold text-muted-foreground">
                  Question detected
                </label>
                <p className="rounded-xl border bg-card px-3 py-2 text-sm font-medium text-foreground">
                  {voice.question}
                </p>
              </div>
            )}

            {voice.answer && (
              <div className="grid gap-1">
                <label className="text-[11px] font-semibold text-muted-foreground">AI answer</label>
                <ChatMessage role="assistant" content={voice.answer.content} />
              </div>
            )}

            {voice.history.length > 0 && (
              <div className="grid gap-2">
                <label className="text-[11px] font-semibold text-muted-foreground">
                  Conversation history
                </label>
                {voice.history.map((item, index) => (
                  <div
                    className="grid gap-1 rounded-xl border bg-card px-3 py-2"
                    key={`${index}-${item.question}`}
                  >
                    <p className="text-xs font-medium">Q: {item.question}</p>
                    <p className="text-xs whitespace-pre-wrap text-muted-foreground">
                      A: {item.answer}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {voice.playback && (
              <div className="flex items-center gap-2.5">
                <Button size="sm" variant="outline" onClick={voice.togglePlayback}>
                  {voice.playback.playing ? 'Pause' : 'Play'}
                </Button>
                <Button size="sm" variant="ghost" onClick={voice.stopPlayback}>
                  Stop
                </Button>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {formatMMSS(voice.playback.currentTime)} / {formatMMSS(voice.playback.duration)}
                </span>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
