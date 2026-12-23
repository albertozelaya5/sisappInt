import { useState } from 'react';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import { Input, Textarea } from '@renderer/components/ui/input';
import { X } from 'lucide-react';
import type { SystemDesignSession } from '@shared/contracts/interview-sessions';

export type DesignNotes = SystemDesignSession;

interface ListEditorProps {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  max: number;
}

function TagListEditor({ label, value, onChange, max }: ListEditorProps) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const item = draft.trim();
    if (!item || value.length >= max) {
      setDraft('');
      return;
    }
    onChange([...value, item]);
    setDraft('');
  };
  return (
    <div className="grid gap-1">
      <span className="text-[11px] font-semibold text-muted-foreground">
        {label} ({value.length}/{max})
      </span>
      <div className="flex flex-wrap gap-1">
        {value.map((item) => (
          <Badge key={item} variant="outline" className="gap-1">
            {item}
            <button
              type="button"
              aria-label={`Remove ${item}`}
              onClick={() => {
                onChange(value.filter((valueItem) => valueItem !== item));
              }}
            >
              <X className="size-3" aria-hidden />
            </button>
          </Badge>
        ))}
      </div>
      <Input
        value={draft}
        placeholder={`Add a ${label.toLowerCase()}…`}
        aria-label={`Add a ${label.toLowerCase()}`}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            add();
          }
        }}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!draft.trim() || value.length >= max}
        onClick={add}
      >
        Add
      </Button>
    </div>
  );
}

interface ComponentsEditorProps {
  value: { name: string; responsibility: string }[];
  onChange: (value: { name: string; responsibility: string }[]) => void;
  max: number;
}

function ComponentsEditor({ value, onChange, max }: ComponentsEditorProps) {
  const update = (index: number, patch: Partial<{ name: string; responsibility: string }>) => {
    onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };
  return (
    <div className="grid gap-2">
      <span className="text-[11px] font-semibold text-muted-foreground">
        Components ({value.length}/{max})
      </span>
      {value.map((component, index) => (
        <div key={index} className="grid gap-1 rounded-lg border border-border p-2">
          <Input
            value={component.name}
            placeholder="Component name"
            onChange={(event) => {
              update(index, { name: event.target.value });
            }}
            className="font-medium"
          />
          <Textarea
            value={component.responsibility}
            placeholder="Responsibility (brief)"
            rows={2}
            onChange={(event) => {
              update(index, { responsibility: event.target.value });
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="w-fit"
            onClick={() => {
              onChange(value.filter((_, i) => i !== index));
            }}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={value.length >= max}
        onClick={() => {
          onChange([...value, { name: '', responsibility: '' }]);
        }}
      >
        Add component
      </Button>
    </div>
  );
}

interface EstimatesEditorProps {
  value: SystemDesignSession['estimates'];
  onChange: (value: SystemDesignSession['estimates']) => void;
}

function EstimatesEditor({ value, onChange }: EstimatesEditorProps) {
  const fields = [
    { key: 'dailyActiveUsers', label: 'Daily active users', value: value.dailyActiveUsers },
    {
      key: 'peakRequestsPerSecond',
      label: 'Peak requests/second',
      value: value.peakRequestsPerSecond,
    },
    { key: 'storageGb', label: 'Storage (GB)', value: value.storageGb },
  ] as const;
  return (
    <div className="grid gap-2">
      <span className="text-[11px] font-semibold text-muted-foreground">Estimates</span>
      <div className="grid gap-3 sm:grid-cols-3">
        {fields.map((field) => (
          <div key={field.key} className="grid gap-1">
            <label className="text-[11px] text-muted-foreground">{field.label}</label>
            <Input
              type="number"
              min={0}
              value={field.value ?? ''}
              placeholder="—"
              aria-label={field.label}
              onChange={(event) => {
                const parsed = Number.parseInt(event.target.value, 10);
                onChange({ ...value, [field.key]: Number.isNaN(parsed) ? null : parsed });
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

interface DesignNotesEditorProps {
  value: DesignNotes;
  onChange: (value: DesignNotes) => void;
}

export function DesignNotesEditor({ value, onChange }: DesignNotesEditorProps) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-1">
        <span className="text-[11px] font-semibold text-muted-foreground">Design prompt</span>
        <Input
          value={value.prompt}
          placeholder="The system design problem"
          aria-label="Design prompt"
          onChange={(event) => {
            onChange({ ...value, prompt: event.target.value });
          }}
        />
      </div>
      <TagListEditor
        label="Functional requirements"
        value={value.functionalRequirements}
        onChange={(requirements) => {
          onChange({ ...value, functionalRequirements: requirements });
        }}
        max={30}
      />
      <TagListEditor
        label="Non-functional requirements"
        value={value.nonFunctionalRequirements}
        onChange={(requirements) => {
          onChange({ ...value, nonFunctionalRequirements: requirements });
        }}
        max={30}
      />
      <EstimatesEditor
        value={value.estimates}
        onChange={(estimates) => {
          onChange({ ...value, estimates });
        }}
      />
      <ComponentsEditor
        value={value.components}
        onChange={(components) => {
          onChange({ ...value, components });
        }}
        max={40}
      />
      <TagListEditor
        label="Trade-offs"
        value={value.tradeoffs}
        onChange={(tradeoffs) => {
          onChange({ ...value, tradeoffs });
        }}
        max={30}
      />
    </div>
  );
}
