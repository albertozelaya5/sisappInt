import { useMutation } from '@tanstack/react-query';
import { Network } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { ChatMessage } from '@renderer/components/chat-message';
import { EmptyState } from '@renderer/components/empty-state';
import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { useInterviewSession } from '@renderer/features/interviews/interviews-queries';
import { openAssistantWithDraft } from '@renderer/features/assistant/assistant-actions';
import { useActiveProvider } from '@renderer/features/providers/providers-queries';
import { invoke } from '@renderer/lib/ipc-client';
import { invalidationGroups } from '@renderer/lib/query-keys';
import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import {
  SYSTEM_DESIGN_PHASES,
  type InterviewDetails,
  type SystemDesignSession,
} from '@shared/contracts/interview-sessions';
import { SYSTEM_DESIGN_PROMPTS } from '@shared/contracts/system-design-prompts';
import { DesignNotesEditor } from './design-notes-editor';
import { useSessionDetails } from '../behavioral/use-session-details';

type SystemDesignDetails = Extract<InterviewDetails, { kind: 'system-design' }>;

/** Labels per phase, shown by the phase guide. */
const PHASE_LABELS: Record<SystemDesignSession['phase'], string> = {
  requirements: 'Requirements',
  estimates: 'Estimates',
  design: 'High-level design',
  'deep-dive': 'Deep dive',
  'trade-offs': 'Trade-offs',
};

/** Asks the assistant about one phase; the assistant panel shows the questions. */
function phaseQuestion(phase: SystemDesignSession['phase']): string {
  return `I’m working on the ${PHASE_LABELS[phase]} phase of my system design. Ask me one question at a time. Wait for my answer before moving on.`;
}

function serializeDesign(design: SystemDesignSession): string {
  return [
    `Design prompt: ${design.prompt}`,
    '',
    'Functional requirements:',
    ...design.functionalRequirements.map((requirement) => `- ${requirement}`),
    '',
    'Non-functional requirements:',
    ...design.nonFunctionalRequirements.map((requirement) => `- ${requirement}`),
    '',
    `Estimates: DAU ${String(design.estimates.dailyActiveUsers ?? 'not set')}`,
    `Peak RPS: ${String(design.estimates.peakRequestsPerSecond ?? 'not set')}`,
    `Storage: ${String(design.estimates.storageGb ?? 'not set')} GB`,
    '',
    'Components:',
    ...design.components.map((component) => `- ${component.name}: ${component.responsibility}`),
    '',
    'Trade-offs:',
    ...design.tradeoffs.map((tradeoff) => `- ${tradeoff}`),
    '',
  ].join('\n');
}

function buildCritiquePrompt(design: SystemDesignSession): string {
  return `You are a system design interviewer. Critique this design, one area at a time:
- Functional requirements coverage.
- Traffic and storage estimates.
- High-level architecture: clients, APIs, databases, caches, queues.
- Bottlenecks, scalability, availability, consistency and reliability.
- Trade-offs.

Reply in short sections. If you see gaps, ask one clarifying question at a time.

Design notes:
${serializeDesign(design)}`;
}

function PromptPicker({
  onSelect,
}: {
  onSelect: (prompt: (typeof SYSTEM_DESIGN_PROMPTS)[number]) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Design problem</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {SYSTEM_DESIGN_PROMPTS.map((prompt) => (
          <button
            key={prompt.id}
            type="button"
            onClick={() => {
              onSelect(prompt);
            }}
            className="grid w-full rounded-lg border border-input bg-background px-3 py-2.5 text-left text-sm transition-colors hover:border-primary hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="font-medium">{prompt.title}</span>
            <span className="block text-[13px] text-muted-foreground">{prompt.prompt}</span>
          </button>
        ))}
      </CardContent>
    </Card>
  );
}

function PhaseStepper({
  phase,
  onPhase,
}: {
  phase: SystemDesignSession['phase'];
  onPhase: (phase: SystemDesignSession['phase']) => void;
}) {
  const index = SYSTEM_DESIGN_PHASES.indexOf(phase);
  return (
    <div className="flex flex-wrap gap-2">
      {SYSTEM_DESIGN_PHASES.map((candidate, candidateIndex) => (
        <Badge
          key={candidate}
          variant={candidateIndex < index ? 'success' : candidate === phase ? 'warning' : 'outline'}
          onClick={() => {
            onPhase(candidate);
          }}
        >
          {PHASE_LABELS[candidate]}
        </Badge>
      ))}
    </div>
  );
}

export function SystemDesignWorkspace() {
  const sessionId = useInterviewSessionStore((state) => state.activeInterviewSessionId);
  const session = useInterviewSession(sessionId);
  const details = session.data?.details;

  if (sessionId && session.isPending) {
    return <LoadingIndicator variant="skeleton" rows={4} label="Loading practice session" />;
  }
  if (!sessionId || details?.kind !== 'system-design') {
    return (
      <EmptyState
        icon={Network}
        title="Start a practice session to design systems"
        description="Use “Start practice session” on this page, then pick a design problem."
      />
    );
  }
  return <SystemDesignWorkspaceInner sessionId={sessionId} details={details} />;
}

function SystemDesignWorkspaceInner({
  sessionId,
  details,
}: {
  sessionId: string;
  details: SystemDesignDetails;
}) {
  const { updateDetails } = useSessionDetails(sessionId);
  const activeProvider = useActiveProvider();
  const design = details.design;
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);

  const critiqueMutation = useMutation({
    mutationFn: () => {
      if (!design) throw new Error('No design yet.');
      return invoke('assistant:send', {
        module: 'system-design',
        content: buildCritiquePrompt(design),
        providerId: activeProvider.provider?.id ?? '',
      });
    },
    meta: {
      invalidates: invalidationGroups.conversations,
      errorMessage: 'AI error — check your AI provider',
    },
    onSuccess: (result) => {
      setAiAnswer(result.assistantMessage.content);
    },
  });

  const onSelectPrompt = (prompt: (typeof SYSTEM_DESIGN_PROMPTS)[number]) => {
    updateDetails({
      ...details,
      design: {
        prompt: prompt.prompt,
        functionalRequirements: [],
        nonFunctionalRequirements: [],
        estimates: { dailyActiveUsers: null, peakRequestsPerSecond: null, storageGb: null },
        components: [],
        tradeoffs: [],
        phase: 'requirements',
      },
    });
  };

  const onPhase = (phase: SystemDesignSession['phase']) => {
    if (!design) return;
    updateDetails({ ...details, design: { ...design, phase } });
    openAssistantWithDraft('system-design', phaseQuestion(phase));
  };

  return (
    <div className="grid gap-5">
      {!design && <PromptPicker onSelect={onSelectPrompt} />}

      {design && (
        <>
          <PhaseStepper phase={design.phase} onPhase={onPhase} />
          <DesignNotesEditor
            value={design}
            onChange={(value) => {
              updateDetails({ ...details, design: value });
            }}
          />
          <Card>
            <CardContent className="grid gap-4 py-3">
              <Button
                onClick={() => {
                  critiqueMutation.mutate();
                }}
                disabled={critiqueMutation.isPending}
              >
                {critiqueMutation.isPending ? 'Thinking…' : 'Critique my design with AI'}
              </Button>
              {aiAnswer !== null && <ChatMessage role="assistant" content={aiAnswer} />}
              {critiqueMutation.error && (
                <ErrorState
                  error={critiqueMutation.error}
                  onRetry={() => {
                    critiqueMutation.mutate();
                  }}
                />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
