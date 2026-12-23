import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import { useUsageStats } from '@renderer/features/system/system-queries';
import { formatDuration } from '@renderer/lib/format';

export function UsageStatsCard() {
  const stats = useUsageStats();

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Usage</CardTitle>
          <CardDescription>All data stays on this device.</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        {stats.isPending ? (
          <LoadingIndicator variant="skeleton" rows={2} label="Loading usage" />
        ) : stats.error ? (
          <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
        ) : (
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border">
            {[
              { label: 'Conversations', value: String(stats.data.totalConversations) },
              { label: 'This week', value: String(stats.data.conversationsThisWeek) },
              {
                label: 'Practice sessions',
                value: `${String(stats.data.completedPracticeSessions)} / ${String(stats.data.practiceSessions)}`,
              },
              {
                label: 'Problems solved',
                value: `${String(stats.data.solvedProblems)} / ${String(stats.data.savedProblems)}`,
              },
              { label: 'Messages', value: String(stats.data.totalMessages) },
              {
                label: 'Avg. reply time',
                value:
                  stats.data.averageResponseMs === null
                    ? '—'
                    : formatDuration(stats.data.averageResponseMs),
              },
              { label: 'Knowledge entries', value: String(stats.data.knowledgeCount) },
              {
                label: 'Common improvements',
                value: stats.data.commonMistakes.slice(0, 3).join(', ') || '—',
              },
              {
                label: 'Top strengths',
                value: stats.data.strengths.slice(0, 3).join(', ') || '—',
              },
            ].map((tile) => (
              <div key={tile.label} className="bg-card px-3.5 py-3">
                <dt className="text-xs text-muted-foreground">{tile.label}</dt>
                <dd className="mt-0.5 text-lg font-semibold tracking-tight tabular-nums">
                  {tile.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
