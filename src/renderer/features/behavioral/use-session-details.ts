import { useCallback } from 'react';
import {
  useInterviewSession,
  useUpdateInterviewSession,
} from '@renderer/features/interviews/interviews-queries';
import type { InterviewDetails } from '@shared/contracts/interview-sessions';

/**
 * Details of the active practice session: `updateDetails` saves the full details object
 * through the existing `interviews:update` channel.
 */
export function useSessionDetails(sessionId: string | null) {
  const session = useInterviewSession(sessionId);
  const update = useUpdateInterviewSession();

  const updateDetails = useCallback(
    (details: InterviewDetails, id = sessionId) => {
      if (!id) return;
      update.mutate({ id, details });
    },
    [sessionId, update],
  );

  return {
    details: session.data?.details ?? null,
    isLoading: session.isPending,
    updateDetails,
  };
}
