import { Mic } from 'lucide-react';
import { Header } from '@renderer/components/layout/header';
import { VoiceWorkspace } from '@renderer/features/voice/voice-workspace';

export function VoicePage() {
  return (
    <>
      <Header
        icon={Mic}
        title="Voice Interview Assistant"
        description="Record answers live. Transcription detects questions; the AI responds — and speaks."
      />
      <VoiceWorkspace />
    </>
  );
}
