import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorState } from '@renderer/components/error-state';
import { Button } from '@renderer/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@renderer/components/ui/dialog';
import { Input, Select, Textarea } from '@renderer/components/ui/input';
import { FieldError, FieldHint, Label } from '@renderer/components/ui/label';
import { IpcClientError } from '@renderer/lib/ipc-client';
import {
  codingProblemFieldsSchema,
  DIFFICULTIES,
  PROBLEM_STATUSES,
  PROGRAMMING_LANGUAGES,
  topicListSchema,
  type CodingProblem,
} from '@shared/contracts/coding-problems';
import { DIFFICULTY_LABELS, LANGUAGE_LABELS, STATUS_LABELS } from '../problem-labels';
import { useCreateProblem, useUpdateProblem } from '../problems-queries';

function splitTopics(value: string): string[] {
  return value
    .split(',')
    .map((topic) => topic.trim())
    .filter(Boolean);
}

/**
 * The shared field schema, with two form-friendly fields: topics as comma-separated text
 * and the source URL kept as a string. The main process validates the payload again.
 */
const problemFormSchema = codingProblemFieldsSchema.extend({
  topics: z.string().superRefine((value, context) => {
    const parsed = topicListSchema.safeParse(splitTopics(value));
    if (!parsed.success) {
      context.addIssue({
        code: 'custom',
        message: parsed.error.issues[0]?.message ?? 'Invalid topics.',
      });
    }
  }),
  sourceUrl: z.union([
    z.url({ protocol: /^https?$/, message: 'Use an http(s) link.' }),
    z.literal(''),
  ]),
});

type ProblemFormValues = z.infer<typeof problemFormSchema>;

const EMPTY_VALUES: ProblemFormValues = {
  title: '',
  difficulty: 'medium',
  status: 'todo',
  language: 'typescript',
  statement: '',
  starterCode: '',
  solution: '',
  notes: '',
  sourceUrl: '',
  favorite: false,
  topics: '',
};

function toFormValues(problem: CodingProblem): ProblemFormValues {
  return {
    title: problem.title,
    difficulty: problem.difficulty,
    status: problem.status,
    language: problem.language,
    statement: problem.statement,
    starterCode: problem.starterCode,
    solution: problem.solution,
    notes: problem.notes,
    sourceUrl: problem.sourceUrl ?? '',
    favorite: problem.favorite,
    topics: problem.topics.join(', '),
  };
}

interface ProblemFormDialogProps {
  /** `null` creates a new problem. */
  problem: CodingProblem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProblemFormDialog({ problem, open, onOpenChange }: ProblemFormDialogProps) {
  const create = useCreateProblem();
  const update = useUpdateProblem();
  const mutation = problem ? update : create;

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProblemFormValues>({
    resolver: zodResolver(problemFormSchema),
    values: problem ? toFormValues(problem) : EMPTY_VALUES,
  });

  const close = (next: boolean) => {
    if (!next) {
      create.reset();
      update.reset();
      if (!problem) reset(EMPTY_VALUES);
    }
    onOpenChange(next);
  };

  const onSubmit = handleSubmit(async (values) => {
    const payload = { ...values, topics: splitTopics(values.topics) };
    try {
      if (problem) await update.mutateAsync({ ...payload, id: problem.id });
      else await create.mutateAsync(payload);
      close(false);
    } catch (error) {
      if (error instanceof IpcClientError && error.code === 'CONFLICT') {
        setError('title', { message: 'You already saved a problem with this title.' });
      }
    }
  });

  const unexpectedError =
    mutation.error &&
    !(mutation.error instanceof IpcClientError && mutation.error.code === 'CONFLICT')
      ? mutation.error
      : null;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{problem ? 'Edit problem' : 'Save a coding problem'}</DialogTitle>
          <DialogDescription>
            Stored locally so you can come back and practice it.
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            void onSubmit(event);
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="problem-title">Title</Label>
            <Input
              id="problem-title"
              placeholder="e.g. Two Sum"
              aria-invalid={errors.title ? true : undefined}
              {...register('title')}
            />
            <FieldError>{errors.title?.message}</FieldError>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="problem-difficulty">Difficulty</Label>
              <Select id="problem-difficulty" {...register('difficulty')}>
                {DIFFICULTIES.map((value) => (
                  <option key={value} value={value}>
                    {DIFFICULTY_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="problem-language">Language</Label>
              <Select id="problem-language" {...register('language')}>
                {PROGRAMMING_LANGUAGES.map((value) => (
                  <option key={value} value={value}>
                    {LANGUAGE_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="problem-status">Status</Label>
              <Select id="problem-status" {...register('status')}>
                {PROBLEM_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABELS[value]}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="problem-statement">Problem statement</Label>
            <Textarea
              id="problem-statement"
              rows={5}
              placeholder="Paste the problem, including examples and constraints."
              aria-invalid={errors.statement ? true : undefined}
              {...register('statement')}
            />
            <FieldError>{errors.statement?.message}</FieldError>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="problem-topics">Topics</Label>
            <Input
              id="problem-topics"
              placeholder="arrays, hash map"
              aria-invalid={errors.topics ? true : undefined}
              {...register('topics')}
            />
            <FieldError>{errors.topics?.message}</FieldError>
            <FieldHint>Comma-separated, up to 10.</FieldHint>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="problem-solution">Your solution</Label>
            <Textarea
              id="problem-solution"
              rows={5}
              spellCheck={false}
              className="font-mono text-[13px]"
              {...register('solution')}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="problem-url">Link</Label>
              <Input
                id="problem-url"
                placeholder="https://…"
                aria-invalid={errors.sourceUrl ? true : undefined}
                {...register('sourceUrl')}
              />
              <FieldError>{errors.sourceUrl?.message}</FieldError>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="problem-notes">Notes</Label>
              <Input id="problem-notes" {...register('notes')} />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-[var(--primary)]" {...register('favorite')} />
            Mark as favorite
          </label>

          {unexpectedError && <ErrorState error={unexpectedError} title="Not saved" />}

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : problem ? 'Save changes' : 'Save problem'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
