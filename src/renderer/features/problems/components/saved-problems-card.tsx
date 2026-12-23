import {
  BookmarkPlus,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Star,
  Timer,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '@renderer/components/confirm-dialog';
import { EmptyState } from '@renderer/components/empty-state';
import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@renderer/components/ui/dropdown-menu';
import { Input } from '@renderer/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@renderer/components/ui/tabs';
import { Tooltip } from '@renderer/components/ui/tooltip';
import { openAssistantWithDraft } from '@renderer/features/assistant/assistant-actions';
import { useStartInterviewSession } from '@renderer/features/interviews/interviews-queries';
import { formatRelativeTime } from '@renderer/lib/format';
import { cn } from '@renderer/lib/utils';
import {
  PROBLEM_STATUSES,
  problemStatusSchema,
  type CodingProblem,
  type ProblemStatus,
} from '@shared/contracts/coding-problems';
import { DIFFICULTY_BADGE, DIFFICULTY_LABELS, STATUS_LABELS } from '../problem-labels';
import { useCodingProblems, useDeleteProblem, useQuickUpdateProblem } from '../problems-queries';
import { ProblemFormDialog } from './problem-form-dialog';

const ALL = 'all';

function practicePrompt(problem: CodingProblem): string {
  return `Let's practice "${problem.title}" (${DIFFICULTY_LABELS[problem.difficulty]}, ${problem.language}). Act as my interviewer: let me explain my approach first, then give hints.\n\n${problem.statement}`;
}

export function SavedProblemsCard() {
  const [status, setStatus] = useState<ProblemStatus | undefined>();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CodingProblem | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<CodingProblem | null>(null);

  const trimmedSearch = search.trim();
  const problems = useCodingProblems({
    ...(status ? { status } : {}),
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
  });
  const quickUpdate = useQuickUpdateProblem();
  const deleteProblem = useDeleteProblem();
  const startSession = useStartInterviewSession();
  const filtering = status !== undefined || trimmedSearch !== '';

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Saved problems</CardTitle>
          <CardDescription>Your own problem bank, with status and notes.</CardDescription>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing('new');
          }}
        >
          <Plus aria-hidden /> Add problem
        </Button>
      </CardHeader>

      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            value={status ?? ALL}
            onValueChange={(value) => {
              const parsed = problemStatusSchema.safeParse(value);
              setStatus(parsed.success ? parsed.data : undefined);
            }}
          >
            <TabsList aria-label="Filter by status">
              <TabsTrigger value={ALL}>All</TabsTrigger>
              {PROBLEM_STATUSES.map((value) => (
                <TabsTrigger key={value} value={value}>
                  {STATUS_LABELS[value]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="relative ml-auto w-52">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              placeholder="Search problems"
              aria-label="Search problems"
              className="pl-9"
            />
          </div>
        </div>

        {problems.isPending ? (
          <LoadingIndicator variant="skeleton" rows={3} label="Loading problems" />
        ) : problems.error ? (
          <ErrorState error={problems.error} onRetry={() => void problems.refetch()} />
        ) : problems.data.length === 0 ? (
          <EmptyState
            size="sm"
            icon={BookmarkPlus}
            title={filtering ? 'No problems match' : 'No saved problems yet'}
            description={
              filtering
                ? 'Try another status or search term.'
                : 'Save problems you want to practice, then track them here.'
            }
            action={
              filtering ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setStatus(undefined);
                    setSearch('');
                  }}
                >
                  Clear filters
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing('new');
                  }}
                >
                  Add your first problem
                </Button>
              )
            }
          />
        ) : (
          <ul className={cn('divide-y', problems.isPlaceholderData && 'opacity-60')}>
            {problems.data.map((problem) => (
              <li key={problem.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <Tooltip content={problem.favorite ? 'Remove from favorites' : 'Add to favorites'}>
                  <button
                    type="button"
                    aria-pressed={problem.favorite}
                    aria-label={problem.favorite ? 'Remove from favorites' : 'Add to favorites'}
                    onClick={() => {
                      quickUpdate.mutate({ id: problem.id, favorite: !problem.favorite });
                    }}
                    className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  >
                    <Star
                      className={cn('size-4', problem.favorite && 'fill-warning text-warning')}
                      aria-hidden
                    />
                  </button>
                </Tooltip>
                <div className="w-0 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(problem);
                    }}
                    className="block max-w-full truncate text-left text-sm font-medium hover:text-primary"
                  >
                    {problem.title}
                  </button>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <Badge variant={DIFFICULTY_BADGE[problem.difficulty]}>
                      {DIFFICULTY_LABELS[problem.difficulty]}
                    </Badge>
                    {problem.topics.slice(0, 4).map((topic) => (
                      <Badge key={topic} variant="outline">
                        {topic}
                      </Badge>
                    ))}
                  </div>
                </div>
                <span className="hidden w-24 text-right text-xs text-muted-foreground lg:inline">
                  {formatRelativeTime(problem.updatedAt)}
                </span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline" className="w-28 justify-between">
                      {STATUS_LABELS[problem.status]}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-36">
                    <DropdownMenuLabel>Status</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={problem.status}
                      onValueChange={(value) => {
                        const parsed = problemStatusSchema.safeParse(value);
                        if (parsed.success)
                          quickUpdate.mutate({ id: problem.id, status: parsed.data });
                      }}
                    >
                      {PROBLEM_STATUSES.map((value) => (
                        <DropdownMenuRadioItem key={value} value={value}>
                          {STATUS_LABELS[value]}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      aria-label={`Actions for ${problem.title}`}
                    >
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onSelect={() => {
                        openAssistantWithDraft('coding', practicePrompt(problem));
                      }}
                    >
                      <MessageSquareText /> Practice with assistant
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        startSession.mutate(
                          { module: 'coding', title: problem.title, codingProblemId: problem.id },
                          {
                            onSuccess: () => {
                              openAssistantWithDraft('coding', practicePrompt(problem));
                            },
                          },
                        );
                      }}
                    >
                      <Timer /> Start timed practice session
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => {
                        setEditing(problem);
                      }}
                    >
                      <Pencil /> Edit
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => {
                        setToDelete(problem);
                      }}
                    >
                      <Trash2 /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <ProblemFormDialog
        problem={editing === 'new' ? null : editing}
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      />
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setToDelete(null);
            deleteProblem.reset();
          }
        }}
        title="Delete this problem?"
        description={`“${toDelete?.title ?? ''}” will be removed. Practice sessions that used it are kept.`}
        confirmLabel="Delete problem"
        pendingLabel="Deleting…"
        pending={deleteProblem.isPending}
        error={deleteProblem.error}
        onConfirm={() => {
          if (!toDelete) return;
          deleteProblem.mutate(toDelete.id, {
            onSuccess: () => {
              setToDelete(null);
            },
          });
        }}
      />
    </Card>
  );
}
