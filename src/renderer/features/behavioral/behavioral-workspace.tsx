import { useMutation } from '@tanstack/react-query';
import { MessagesSquare } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState } from '@renderer/components/empty-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { useInterviewSession } from '@renderer/features/interviews/interviews-queries';
import { useActiveProvider } from '@renderer/features/providers/providers-queries';
import { invoke } from '@renderer/lib/ipc-client';
import { invalidationGroups } from '@renderer/lib/query-keys';
import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import {
  BEHAVIORAL_QUESTIONS,
  randomQuestion,
  type BehavioralQuestion,
} from '@shared/contracts/behavioral-questions';
import { type BehavioralAnswer, type InterviewDetails } from '@shared/contracts/interview-sessions';
import { AnswerReview } from './answer-review';
import { QuestionPicker } from './question-picker';
import { StarAnswerEditor } from './star-answer-editor';
import { useSessionDetails } from './use-session-details';
import { editorFromAnswer, emptyEditorState, type BehavioralEditorState } from './types';

type BehavioralDetails = Extract<InterviewDetails, { kind: 'behavioral' }>;

export function BehavioralWorkspace() {
  const sessionId = useInterviewSessionStore((state) => state.activeInterviewSessionId);
  const session = useInterviewSession(sessionId);
  const details = session.data?.details;

  const noSessionYet = (
    <EmptyState
      icon={MessagesSquare}
      title="Start a practice session to practice behavioral questions"
      description="Use “Start practice session” on this page, then pick a question and write a STAR answer."
    />
  );

  if (sessionId && session.isPending) {
    return <LoadingIndicator variant="skeleton" rows={4} label="Loading practice session" />;
  }
  if (!sessionId || details?.kind !== 'behavioral') {
    return noSessionYet;
  }
  return <BehavioralWorkspaceInner sessionId={sessionId} details={details} />;
}

function BehavioralWorkspaceInner({
  sessionId,
  details,
}: {
  sessionId: string;
  details: BehavioralDetails;
}) {
  const { updateDetails } = useSessionDetails(sessionId);
  const activeProvider = useActiveProvider();
  const [question, setQuestion] = useState<BehavioralQuestion | null>(() =>
    randomQuestion({ exclude: details.answers.map((answer) => answer.question) }),
  );
  const [editor, setEditor] = useState<BehavioralEditorState>(() =>
    question ? editorFromAnswer(question) : emptyEditorState(),
  );

  const pickQuestion = (selected: BehavioralQuestion) => {
    setQuestion(selected);
    setEditor(editorFromAnswer(selected));
  };

  const saveAnswer = () => {
    const questionText = editor.question.trim();
    if (!questionText) return;
    const { situation, task, action, result } = editor.scores;
    const answers = details.answers;
    const answer: BehavioralAnswer = {
      question: questionText,
      competency: editor.competency,
      situation: editor.situation.trim(),
      task: editor.task.trim(),
      action: editor.action.trim(),
      result: editor.result.trim(),
      durationSeconds: editor.durationSeconds ?? null,
      scores:
        situation !== null && task !== null && action !== null && result !== null
          ? { situation, task, action, result }
          : null,
      review: null,
    };
    updateDetails({ ...details, answers: [...answers, answer] });
    setEditor(emptyEditorState());
    const next = randomQuestion({
      exclude: [...answers.map((saved) => saved.question), questionText],
    });
    if (next) pickQuestion(next);
  };

  const reviewMutation = useMutation({
    mutationFn: (answerIndex: number) =>
      invoke('interviews:review-answer', {
        interviewSessionId: sessionId,
        answerIndex,
        providerId: activeProvider.provider?.id ?? '',
      }),
    meta: {
      invalidates: invalidationGroups.interviews,
      errorMessage: 'Could not generate the review',
    },
  });
  const reviewIndex = reviewMutation.variables ?? null;
  const currentReview = reviewIndex !== null ? details.answers[reviewIndex]?.review : undefined;

  const progress = useMemo(() => {
    const counts = new Map<string, number>();
    for (const answer of details.answers) {
      counts.set(answer.competency, (counts.get(answer.competency) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [details.answers]);

  return (
    <div className="grid gap-5">
      <div className="flex flex-col gap-2 text-[13px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>
          {details.answers.length} answered
          {progress.length > 0 ? ` · ${progress.map(([c, n]) => `${c}: ${n}`).join(' · ')}` : ''}
        </span>
      </div>

      <div className="grid gap-2">
        <label className="text-[13px] font-semibold">Questions in the bank</label>
        <QuestionPicker questions={BEHAVIORAL_QUESTIONS} onSelect={pickQuestion} />
      </div>

      <StarAnswerEditor
        value={editor}
        hints={question?.hints ?? []}
        onChange={(patch) => {
          setEditor((prev) => ({ ...prev, ...patch }));
        }}
        onSave={saveAnswer}
      />

      <AnswerReview
        review={currentReview ?? null}
        isPending={reviewMutation.isPending}
        onRegenerate={() => {
          if (reviewIndex !== null) reviewMutation.mutate(reviewIndex);
        }}
      />
    </div>
  );
}
