import { useState } from 'react';
import { Input } from '@renderer/components/ui/input';
import type { BehavioralQuestion } from '@shared/contracts/behavioral-questions';

interface QuestionPickerProps {
  questions: readonly BehavioralQuestion[];
  onSelect: (question: BehavioralQuestion) => void;
}

export function QuestionPicker({ questions, onSelect }: QuestionPickerProps) {
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const filtered = questions.filter((question) => {
    const inText =
      !needle || question.question.toLowerCase().includes(needle) || question.id.includes(needle);
    return inText;
  });

  return (
    <div className="grid gap-2">
      <Input
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
        placeholder="Search questions…"
        aria-label="Search questions"
      />
      <ul className="grid max-h-72 gap-0.5 overflow-y-auto">
        {filtered.map((question) => (
          <li key={question.id}>
            <button
              type="button"
              onClick={() => {
                onSelect(question);
              }}
              className="grid w-full rounded-lg border border-transparent px-3 py-2 text-left text-sm transition-colors hover:border-input hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {question.question}
            </button>
          </li>
        ))}
      </ul>
      {filtered.length === 0 && <p className="text-[13px] text-muted-foreground">No matches.</p>}
    </div>
  );
}
