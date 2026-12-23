import { ModulePage } from '@renderer/features/modules/components/module-page';
import { BehavioralWorkspace } from '@renderer/features/behavioral/behavioral-workspace';
import { SystemDesignWorkspace } from '@renderer/features/system-design/system-design-workspace';
import { PhoneScreenWorkspace } from '@renderer/features/phone-screen/phone-screen-workspace';
import { ScreenAnalyzerWorkspace } from '@renderer/features/screen-analyzer/screen-analyzer-workspace';
import { CodingWorkspace } from '@renderer/features/coding/coding-workspace';
import { SavedProblemsCard } from '@renderer/features/problems/components/saved-problems-card';

export function CodingPage() {
  return (
    <ModulePage
      moduleId="coding"
      note="Tip: paste your code in a fenced block (```ts … ```) so it’s highlighted and reviewed line by line."
    >
      <SavedProblemsCard />
      <CodingWorkspace />
    </ModulePage>
  );
}

export function ScreenAnalyzerPage() {
  return (
    <ModulePage moduleId="screen-analyzer">
      <ScreenAnalyzerWorkspace />
    </ModulePage>
  );
}

export function BehavioralPage() {
  return (
    <ModulePage
      moduleId="behavioral"
      note="Practice STAR answers: the editor shows Situation, Task, Action and Result fields with optional timers and self-scores."
    >
      <BehavioralWorkspace />
    </ModulePage>
  );
}

export function SystemDesignPage() {
  return (
    <ModulePage moduleId="system-design">
      <SystemDesignWorkspace />
    </ModulePage>
  );
}

export function PhoneScreenPage() {
  return (
    <ModulePage moduleId="phone-screen">
      <PhoneScreenWorkspace />
    </ModulePage>
  );
}
