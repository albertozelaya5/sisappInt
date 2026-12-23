import { Terminal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CodeBlock } from '@renderer/components/code-block';
import { EmptyState } from '@renderer/components/empty-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { useInterviewSession } from '@renderer/features/interviews/interviews-queries';
import { useProblemDetail } from '@renderer/features/problems/problems-queries';
import { PROGRAMMING_LANGUAGES, type ProgrammingLanguage } from '@shared/contracts/coding-problems';
import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import { type InterviewDetails } from '@shared/contracts/interview-sessions';
import { useSessionDetails } from '../behavioral/use-session-details';

type CodingDetails = Extract<InterviewDetails, { kind: 'coding' }>;

export function CodingWorkspace() {
  const sessionId = useInterviewSessionStore((state) => state.activeInterviewSessionId);
  const session = useInterviewSession(sessionId);
  const details = session.data?.details;

  if (sessionId && session.isPending) {
    return <LoadingIndicator variant="skeleton" rows={4} label="Loading practice session" />;
  }
  if (!sessionId || details?.kind !== 'coding') {
    return (
      <EmptyState
        icon={Terminal}
        title="Start a coding practice session"
        description="Use “Start practice session” on this page, then read the statement, plan your approach and write your code."
      />
    );
  }
  return <CodingWorkspaceInner sessionId={sessionId} details={details} />;
}

/** Autosave guard: after writing in a field, the details should stop changing for it. */
function useAutosave(
  details: CodingDetails,
  updateDetails: (details: CodingDetails) => void,
  state: { statement: string; approachNotes: string; code: string; language: ProgrammingLanguage },
) {
  useEffect(() => {
    const timer = setTimeout(() => {
      if (
        details.statement === state.statement &&
        details.approachNotes === state.approachNotes &&
        details.code === state.code &&
        details.language === state.language
      ) {
        return;
      }
      updateDetails({
        ...details,
        language: state.language,
        statement: state.statement,
        approachNotes: state.approachNotes,
        code: state.code,
      });
    }, 400);
    return () => {
      clearTimeout(timer);
    };
  }, [details, state.statement, state.approachNotes, state.code, state.language, updateDetails]);
}

function CodingWorkspaceInner({
  sessionId,
  details,
}: {
  sessionId: string;
  details: CodingDetails;
}) {
  const session = useInterviewSession(sessionId);
  const { updateDetails } = useSessionDetails(sessionId);
  const problem = useProblemDetail(session.data?.codingProblemId);
  const problemStatement = problem.data?.statement ?? '';

  const [statementDraft, setStatementDraft] = useState('');
  const [statementTouched, setStatementTouched] = useState(false);
  const [approachNotes, setApproachNotes] = useState(details.approachNotes);
  const [code, setCode] = useState(details.code);
  const [language, setLanguage] = useState<ProgrammingLanguage>(details.language ?? 'typescript');

  // While untouched, the statement comes from the problem (or the stored details).
  const statement = statementTouched ? statementDraft : problemStatement;

  useAutosave(details, updateDetails, { statement, approachNotes, code, language });

  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <label className="text-[13px] font-semibold">Statement</label>
        <textarea
          value={statement}
          onChange={(event) => {
            setStatementDraft(event.target.value);
            setStatementTouched(true);
          }}
          placeholder="The problem statement"
          rows={8}
          className="field-sizing-content w-full resize-y rounded-xl border bg-card px-4 py-3 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none disabled:opacity-50"
        />
      </div>

      <div className="grid gap-2">
        <label className="text-[13px] font-semibold">Language</label>
        <select
          value={language}
          onChange={(event) => {
            setLanguage(event.target.value as ProgrammingLanguage);
          }}
          className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus:ring-1 focus:ring-ring"
        >
          {PROGRAMMING_LANGUAGES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-2">
        <label className="text-[13px] font-semibold">Approach notes</label>
        <textarea
          value={approachNotes}
          onChange={(event) => {
            setApproachNotes(event.target.value);
          }}
          placeholder="What do you plan to do, step by step?"
          rows={4}
          className="field-sizing-content w-full resize-y rounded-xl border bg-card px-4 py-3 text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
        />
      </div>

      <div className="grid gap-2">
        <label className="text-[13px] font-semibold">Your code</label>
        <textarea
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
          }}
          placeholder="Type your solution here…"
          rows={10}
          className="field-sizing-content w-full resize-y rounded-xl border bg-card px-4 py-3 font-mono text-sm text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
        />
        {code.trim() !== '' && <CodeBlock code={code} language={language} className="mt-2" />}
      </div>
    </div>
  );
}
