import { useEffect, useState } from 'react';
import { Button } from '@renderer/components/ui/button';
import { Input, Textarea } from '@renderer/components/ui/input';
import { Tooltip } from '@renderer/components/ui/tooltip';
import { formatElapsed } from '@renderer/lib/format';
import { BEHAVIORAL_COMPETENCIES } from '@shared/contracts/interview-sessions';
import { competencyLabel } from './competency-labels';
import {
  STAR_PARTS,
  type BehavioralEditorCompetency,
  type BehavioralEditorState,
  type StarPartKey,
} from './types';

interface StarAnswerEditorProps {
  value: BehavioralEditorState;
  hints: string[];
  onChange: (patch: Partial<BehavioralEditorState>) => void;
  onSave: () => void;
}

function ScoreSelect({
  score,
  onChange,
}: {
  score: number | null;
  onChange: (score: number | null) => void;
}) {
  return (
    <select
      aria-label="Score"
      value={score ?? ''}
      onChange={(event) => {
        const raw = event.target.value;
        onChange(raw === '' ? null : Number.parseInt(raw, 10));
      }}
      className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus:ring-1 focus:ring-ring"
    >
      <option value="">—</option>
      {[1, 2, 3, 4, 5].map((value) => (
        <option key={value} value={value}>
          {value}
        </option>
      ))}
    </select>
  );
}

export function StarAnswerEditor({ value, hints, onChange, onSave }: StarAnswerEditorProps) {
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setElapsedMs((ms) => ms + 1_000);
    }, 1_000);
    return () => {
      clearInterval(interval);
    };
  }, [timerRunning]);

  const toggleTimer = () => {
    if (!timerRunning) {
      setElapsedMs(0);
      setTimerRunning(true);
      return;
    }
    setTimerRunning(false);
    onChange({ durationSeconds: Math.max(0, Math.floor(elapsedMs / 1000)) });
  };

  const onPartChange = (key: StarPartKey, text: string) => {
    if (key === 'situation') onChange({ situation: text });
    else if (key === 'task') onChange({ task: text });
    else if (key === 'action') onChange({ action: text });
    else onChange({ result: text });
  };

  const onPartScore = (key: StarPartKey, score: number | null) => {
    const scores = { ...value.scores };
    if (key === 'situation') scores.situation = score;
    else if (key === 'task') scores.task = score;
    else if (key === 'action') scores.action = score;
    else scores.result = score;
    onChange({ scores });
  };

  const canSave =
    value.question.trim() !== '' &&
    value.situation.trim() !== '' &&
    value.task.trim() !== '' &&
    value.action.trim() !== '' &&
    value.result.trim() !== '';

  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <label className="text-[13px] font-semibold">Question</label>
        <Input
          value={value.question}
          onChange={(event) => {
            onChange({ question: event.target.value });
          }}
          placeholder="The behavioral question"
        />
      </div>

      <div className="grid gap-2">
        <label className="text-[13px] font-semibold">Competency</label>
        <select
          aria-label="Competency"
          value={value.competency}
          onChange={(event) => {
            onChange({ competency: event.target.value as BehavioralEditorCompetency });
          }}
          className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus:ring-1 focus:ring-ring"
        >
          {BEHAVIORAL_COMPETENCIES.map((competency) => (
            <option key={competency} value={competency}>
              {competencyLabel(competency)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={toggleTimer}
          aria-pressed={timerRunning}
        >
          {timerRunning ? `Stop timer ${formatElapsed(elapsedMs / 1_000)}` : 'Start timer'}
        </Button>
        {(timerRunning || value.durationSeconds !== null) && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {timerRunning ? formatElapsed(elapsedMs / 1_000) : `${String(value.durationSeconds)}s`}
          </span>
        )}
      </div>

      {STAR_PARTS.map((part, index) => {
        const text = value[part.key];
        const hint = hints[index];
        return (
          <div key={part.key} className="grid gap-1">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-semibold">{part.label}</label>
              <ScoreSelect
                score={value.scores[part.key]}
                onChange={(score) => {
                  onPartScore(part.key, score);
                }}
              />
            </div>
            <Textarea
              value={text}
              onChange={(event) => {
                onPartChange(part.key, event.target.value);
              }}
              placeholder={`Describe the ${part.label.toLowerCase()}`}
              className="min-h-20 resize-y text-sm"
            />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{`${text.trim().length}/${String(part.limit)}`}</span>
              {hint && (
                <Tooltip content={hint}>
                  <span className="underline decoration-dotted underline-offset-2">tip</span>
                </Tooltip>
              )}
            </div>
          </div>
        );
      })}

      <div>
        <Button onClick={onSave} disabled={!canSave}>
          Save answer
        </Button>
      </div>
    </div>
  );
}
