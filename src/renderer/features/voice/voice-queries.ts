import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from '@renderer/lib/ipc-client';
import { queryKeys } from '@renderer/lib/query-keys';
import type { VoiceConfig, WhisperModel } from '@shared/contracts/voice';

/** Voice settings: persisted in the main process, masked API keys never reach the renderer. */
export function useVoiceConfig() {
  return useQuery({ queryKey: queryKeys.voiceConfig, queryFn: () => invoke('voice:get-config') });
}

/** Whether the Voice workspace can transcribe right now (key present or Whisper installed). */
export function useVoiceReadiness() {
  return useQuery({
    queryKey: queryKeys.voiceReadiness,
    queryFn: () => invoke('voice:readiness'),
    // The download reports progress through this query while it runs.
    refetchInterval: (query) => (query.state.data?.whisper.installing ? 1_000 : false),
  });
}

export function useInstallWhisper() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (model: WhisperModel) => invoke('voice:install-whisper', { model }),
    meta: { errorMessage: 'Whisper could not be installed' },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.voiceReadiness });
      void queryClient.invalidateQueries({ queryKey: queryKeys.voiceConfig });
    },
  });
}

export function useUpdateVoiceConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<VoiceConfig>) => invoke('voice:update-config', patch),
    meta: { errorMessage: 'Voice settings not saved' },
    onSuccess: (config) => {
      queryClient.setQueryData(queryKeys.voiceConfig, config);
      void queryClient.invalidateQueries({ queryKey: queryKeys.voiceReadiness });
    },
  });
}
