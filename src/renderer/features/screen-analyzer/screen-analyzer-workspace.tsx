import { useState } from 'react';
import { ScanSearch } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { EmptyState } from '@renderer/components/empty-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { openAssistantWithDraft } from '@renderer/features/assistant/assistant-actions';
import { useInterviewSession } from '@renderer/features/interviews/interviews-queries';
import { useActiveProvider } from '@renderer/features/providers/providers-queries';
import { invoke } from '@renderer/lib/ipc-client';
import { useInterviewSessionStore } from '@renderer/stores/interview-session-store';
import {
  buildAnalysisPrompt,
  SCREEN_ANALYSIS_MODE_LABELS,
  SCREEN_ANALYSIS_MODES,
  type ScreenAnalysisMode,
} from './analysis-modes';

/**
 * Screen Analyzer workspace: pick an analysis mode, paste material, and start
 * the analysis. Conversations (with context) continue in the assistant panel,
 * which follows the module — the chat is the analysis surface.
 */
export function ScreenAnalyzerWorkspace() {
  const sessionId = useInterviewSessionStore((state) => state.activeInterviewSessionId);
  const session = useInterviewSession(sessionId);

  if (sessionId && session.isPending) {
    return <LoadingIndicator variant="skeleton" rows={3} label="Loading practice session" />;
  }
  if (!sessionId) {
    return (
      <EmptyState
        icon={ScanSearch}
        title="Analyze anything: questions, code and errors"
        description="Start a screen analysis session — a conversation where the assistant works through your material step by step."
      />
    );
  }
  return <ScreenAnalyzerWorkspaceInner />;
}

function ScreenAnalyzerWorkspaceInner() {
  const activeProvider = useActiveProvider();
  const [mode, setMode] = useState<ScreenAnalysisMode>('explain');
  const [text, setText] = useState('');
  const [analysisState, setAnalysisState] = useState<'idle' | 'pending' | 'done' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const startAnalysis = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setErrorMessage('Paste something to analyze first (a question, a code snippet, an error…).');
      setAnalysisState('error');
      return;
    }
    const prompt = buildAnalysisPrompt(mode, trimmed);
    const provider = activeProvider.provider;
    if (activeProvider.isReady && provider) {
      setAnalysisState('pending');
      try {
        await invoke('assistant:send', {
          module: 'screen-analyzer',
          content: prompt,
          providerId: provider.id,
        });
        setAnalysisState('done');
        setText('');
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Could not start the analysis.');
        setAnalysisState('error');
      }
      return;
    }
    openAssistantWithDraft('screen-analyzer', prompt);
    setAnalysisState('idle');
  };

  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>New analysis</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium" htmlFor="screen-analysis-mode">
            Analysis mode
            <select
              id="screen-analysis-mode"
              value={mode}
              onChange={(event) => {
                setMode(event.target.value as ScreenAnalysisMode);
              }}
              className="h-9 w-full rounded-md border border-input bg-background px-3 py-2"
            >
              {SCREEN_ANALYSIS_MODES.map((option) => (
                <option key={option} value={option}>
                  {SCREEN_ANALYSIS_MODE_LABELS[option]}
                </option>
              ))}
            </select>
          </label>
          <textarea
            id="screen-analysis-text"
            aria-label="Material to analyze"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
            placeholder={`Paste a question, code, error or scenario… (try the mode above)`}
            rows={8}
            className="field-sizing-content max-h-96 min-h-32 w-full resize-y rounded-xl border bg-card px-4 py-3 text-sm focus:ring-2 focus:ring-ring focus:outline-none"
          />
          <Button
            onClick={() => {
              void startAnalysis();
            }}
            disabled={analysisState === 'pending' || !text.trim()}
          >
            {analysisState === 'pending' ? 'Analyzing…' : 'Run analysis'}
          </Button>
          {analysisState === 'error' && (
            <p className="text-sm text-destructive">
              {errorMessage ?? 'Error starting the analysis.'}
            </p>
          )}
          {analysisState === 'done' && (
            <p className="text-sm text-muted-foreground">Analysis started.</p>
          )}
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        The full analysis lives in the assistant conversation — ask follow-ups, request code, or
        change modes there.
      </p>
    </div>
  );
}
