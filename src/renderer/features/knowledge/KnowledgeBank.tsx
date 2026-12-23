import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import { ConfirmDialog } from '@renderer/components/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@renderer/components/ui/dialog';
import { EmptyState } from '@renderer/components/empty-state';
import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Input, Textarea } from '@renderer/components/ui/input';
import { Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  useCreateSavedQuestion,
  useDeleteSavedQuestion,
  useSavedQuestions,
  useUpdateSavedQuestion,
} from './knowledge-queries';
import {
  SAVED_QUESTION_COMPETENCIES,
  savedQuestionCompetencySchema,
  type SavedQuestion,
} from '@shared/contracts/saved-questions';

const COMPETENCY_LABELS: Record<string, string> = {
  coding: 'Coding',
  behavioral: 'Behavioral',
  'system-design': 'System Design',
  'phone-screen': 'Phone Screen',
  general: 'General',
};

function tagsInputToArray(value: string): string[] {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');
}

/** Personal knowledge bank: saved questions, notes and examples — searchable, favorite-able. */
export function KnowledgeBank() {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<SavedQuestion | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<SavedQuestion | null>(null);

  const questionsQuery = useSavedQuestions({
    ...(search.trim() ? { search: search.trim() } : {}),
  });
  const { data: questions = [], isPending, error } = questionsQuery;
  const create = useCreateSavedQuestion();
  const update = useUpdateSavedQuestion();
  const remove = useDeleteSavedQuestion();

  const toggleFavorite = (question: SavedQuestion) => {
    update.mutate({ id: question.id, isFavorite: !question.isFavorite });
  };

  const openEntry = (question: SavedQuestion | null) => {
    setEditing(question);
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Knowledge bank</CardTitle>
          <CardDescription>
            Saved questions, notes and examples — review them before interviews.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
          }}
          placeholder="Search your knowledge bank…"
          aria-label="Search knowledge bank"
          className="max-w-sm"
        />

        {isPending ? (
          <LoadingIndicator variant="skeleton" rows={3} label="Loading knowledge" />
        ) : error ? (
          <ErrorState error={error} onRetry={() => void questionsQuery.refetch()} />
        ) : questions.length === 0 ? (
          <EmptyState
            icon={Star}
            title={search.trim() ? 'No matches' : 'Your knowledge bank is empty'}
            description={
              search.trim()
                ? 'Try another search term.'
                : 'Save questions and notes here to review before interviews.'
            }
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  openEntry(null);
                }}
              >
                Add your first entry
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-border/50">
            {questions.map((question) => (
              <li key={question.id} className="grid gap-1 py-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      openEntry(question);
                    }}
                    className="flex-1 text-left text-sm font-medium hover:text-primary"
                  >
                    {question.title}
                  </button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    aria-label={`Favorite: ${question.title}`}
                    onClick={() => {
                      toggleFavorite(question);
                    }}
                  >
                    <Star
                      className={
                        question.isFavorite ? 'size-4 fill-warning text-warning' : 'size-4'
                      }
                      aria-hidden
                    />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    onClick={() => {
                      setToDelete(question);
                    }}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">{COMPETENCY_LABELS[question.competency]}</Badge>
                  {question.tags.map((tag) => (
                    <Badge key={tag} variant="outline">
                      {tag}
                    </Badge>
                  ))}
                </div>
                {question.notes.trim() !== '' && (
                  <p className="text-[13px] text-muted-foreground">{question.notes}</p>
                )}
              </li>
            ))}
          </ul>
        )}

        <KnowledgeEntryForm
          key={editing ? (editing === 'new' ? 'new' : editing.id) : 'none'}
          question={editing}
          open={editing !== null}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          onSubmit={(values) => {
            const submit = async () => {
              if (editing && editing !== 'new') {
                await update.mutateAsync({
                  id: editing.id,
                  ...values,
                });
              } else {
                await create.mutateAsync(values);
              }
              setEditing(null);
            };
            void submit();
          }}
        />

        <ConfirmDialog
          open={toDelete !== null}
          onOpenChange={(open) => {
            if (!open) setToDelete(null);
          }}
          title="Delete this entry?"
          description="This question and its notes will be removed. Answers from practice sessions are not affected."
          confirmLabel="Delete entry"
          onConfirm={() => {
            if (!toDelete) return;
            remove.mutate(toDelete.id, {
              onSuccess: () => {
                setToDelete(null);
              },
            });
          }}
        />
      </CardContent>
    </Card>
  );
}

interface KnowledgeEntryFormProps {
  question: SavedQuestion | 'new' | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: {
    title: string;
    competency: SavedQuestion['competency'];
    tags: string[];
    notes: string;
  }) => void;
}

function KnowledgeEntryForm({ question, open, onOpenChange, onSubmit }: KnowledgeEntryFormProps) {
  const initialQuestion = question && question !== 'new' ? question : null;
  const [title, setTitle] = useState(() => initialQuestion?.title ?? '');
  const [competency, setCompetitor] = useState(() => initialQuestion?.competency ?? 'behavioral');
  const [tags, setTags] = useState(() => initialQuestion?.tags.join(', ') ?? '');
  const [notes, setNotes] = useState(() => initialQuestion?.notes ?? '');

  const canSubmit = title.trim() !== '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid max-w-2xl gap-4">
        <DialogHeader>
          <DialogTitle>{question ? 'Edit entry' : 'Add a new entry'}</DialogTitle>
          <DialogDescription>Saved in your personal knowledge bank.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="knowledge-title">
              Title
            </label>
            <Input
              id="knowledge-title"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
              }}
              placeholder="e.g. How did you handle a conflict with a teammate?"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="knowledge-competency">
              Competency
            </label>
            <select
              id="knowledge-competency"
              value={competency}
              onChange={(event) => {
                setCompetitor(event.target.value as SavedQuestion['competency']);
              }}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              {SAVED_QUESTION_COMPETENCIES.map((value) => (
                <option key={value} value={value}>
                  {COMPETENCY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="knowledge-tags">
              Tags (comma separated)
            </label>
            <Input
              id="knowledge-tags"
              value={tags}
              placeholder="e.g. conflict, leadership, mediating"
              onChange={(event) => {
                setTags(event.target.value);
              }}
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="knowledge-notes">
              Notes
            </label>
            <Textarea
              id="knowledge-notes"
              value={notes}
              rows={6}
              onChange={(event) => {
                setNotes(event.target.value);
              }}
              placeholder="Add the full example, best answers and follow-ups you want to remember."
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button
            disabled={!canSubmit}
            onClick={() => {
              onSubmit({
                title: title.trim(),
                competency: savedQuestionCompetencySchema.parse(competency),
                tags: tagsInputToArray(tags),
                notes,
              });
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
