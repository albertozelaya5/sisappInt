import { useState } from 'react';
import { PhoneCall } from 'lucide-react';
import { EmptyState } from '@renderer/components/empty-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import {
  useInterviewSession,
  useStartInterviewSession,
} from '@renderer/features/interviews/interviews-queries';
import { openAssistantWithDraft } from '@renderer/features/assistant/assistant-actions';
import { useActiveProvider } from '@renderer/features/providers/providers-queries';
import { invoke } from '@renderer/lib/ipc-client';
import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import { type InterviewDetails } from '@shared/contracts/interview-sessions';
import { PhoneScreenTimeBudget } from './phone-screen-time-budget';
import { ScreenSetupDialog } from './screen-setup-dialog';

type PhoneScreenDetails = Extract<InterviewDetails, { kind: 'phone-screen' }>;

export function PhoneScreenWorkspace() {
  const sessionId = useInterviewSessionStore((state) => state.activeInterviewSessionId);
  const session = useInterviewSession(sessionId);
  const details = session.data?.details;

  if (sessionId && session.isPending) {
    return <LoadingIndicator variant="skeleton" rows={3} label="Loading practice session" />;
  }
  if (!sessionId || details?.kind !== 'phone-screen') {
    return (
      <EmptyState
        icon={PhoneCall}
        title="Start a phone screen practice session"
        description="Pick a role and duration; the interviewer asks the questions and you answer one at a time."
      />
    );
  }
  return <PhoneScreenWorkspaceInner sessionId={sessionId} details={details} />;
}

function PhoneScreenWorkspaceInner({
  sessionId,
  details,
}: {
  sessionId: string;
  details: PhoneScreenDetails;
}) {
  const session = useInterviewSession(sessionId);
  const activeProvider = useActiveProvider();
  const start = useStartInterviewSession();
  const [setupOpen, setSetupOpen] = useState(details.role.trim() === '');
  const sendFirstQuestion = () => {
    const provider = activeProvider.provider;
    if (activeProvider.isReady && provider) {
      void invoke('assistant:send', {
        module: 'phone-screen',
        content: 'Start the screen: open with a greeting question and wait for the answer.',
        providerId: provider.id,
      });
      return;
    }
    openAssistantWithDraft(
      'phone-screen',
      'Start the screen: ask the first question and wait for the answer.',
    );
  };

  const wrapUp = () => {
    openAssistantWithDraft(
      'phone-screen',
      'The interview is nearing its target length. Start wrapping up: summarize the candidate’s answers, ask for closing reflections, and thank them.',
    );
  };

  return (
    <div className="grid gap-4">
      <div className="text-sm text-muted-foreground">
        Role: <span className="font-medium text-foreground">{details.role}</span>
        {details.company ? ` · Company: ${details.company}` : ''}
        {` · Format: ${details.format} · Seniority: ${details.seniority}`}
      </div>
      {session.data && (
        <PhoneScreenTimeBudget
          startedAt={session.data.startedAt}
          targetMinutes={details.targetMinutes}
          onWrapUp={wrapUp}
        />
      )}
      <ScreenSetupDialog
        open={setupOpen}
        onOpenChange={setSetupOpen}
        onStart={(newDetails) => {
          start.mutate(
            {
              module: 'phone-screen',
              title: newDetails.role || 'Phone screen',
              details: newDetails,
            },
            {
              onSuccess: () => {
                setSetupOpen(false);
                sendFirstQuestion();
              },
            },
          );
        }}
      />
      {session.data && (
        <p className="text-sm text-muted-foreground">
          Use the assistant panel to answer the interviewer’s questions as they come.
        </p>
      )}
    </div>
  );
}
