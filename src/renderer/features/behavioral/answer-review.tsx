import { Button } from '@renderer/components/ui/button';
import type { BehavioralAnswerReview } from '@shared/contracts/interview-sessions';

interface AnswerReviewProps {
  review: BehavioralAnswerReview | null;
  isPending: boolean;
  onRegenerate: () => void;
}

/** Displays the AI review stored on a saved answer, or the generate button. */
export function AnswerReview({ review, isPending, onRegenerate }: AnswerReviewProps) {
  if (review) {
    return (
      <div className="grid gap-3 rounded-xl border bg-card p-4 text-sm">
        <h4 className="text-[13px] font-semibold text-foreground">AI review</h4>
        <p className="whitespace-pre-wrap text-muted-foreground">{review.summary}</p>
        {review.missing.length > 0 && (
          <div className="grid gap-1">
            <span className="text-[11px] font-semibold text-muted-foreground">Missing points</span>
            <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
              {review.missing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="grid gap-1">
          <span className="text-[11px] font-semibold text-muted-foreground">Stronger version</span>
          <p className="whitespace-pre-wrap text-muted-foreground">{review.strongerVersion}</p>
        </div>
      </div>
    );
  }

  return (
    <Button variant="outline" disabled={isPending} onClick={onRegenerate}>
      {isPending ? 'Reviewing…' : 'AI review this answer'}
    </Button>
  );
}
