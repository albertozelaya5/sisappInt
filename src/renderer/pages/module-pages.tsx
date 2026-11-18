import { ModulePage } from '@renderer/features/modules/components/module-page';

export function CodingPage() {
  return (
    <ModulePage
      moduleId="coding"
      note="Tip: paste your code in a fenced block (```ts … ```) so it’s highlighted and reviewed line by line."
    />
  );
}

export function ScreenAnalyzerPage() {
  return (
    <ModulePage
      moduleId="screen-analyzer"
      note="For now, paste the text of a problem, error or diagram description. Image input is planned for a later phase."
    />
  );
}

export function BehavioralPage() {
  return <ModulePage moduleId="behavioral" />;
}

export function SystemDesignPage() {
  return <ModulePage moduleId="system-design" />;
}

export function PhoneScreenPage() {
  return <ModulePage moduleId="phone-screen" />;
}
