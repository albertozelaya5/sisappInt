import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import { useUsageStats } from '@renderer/features/sessions/sessions-queries';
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
              { label: 'Sessions', value: String(stats.data.totalSessions) },
              { label: 'This week', value: String(stats.data.sessionsThisWeek) },
              { label: 'Messages', value: String(stats.data.totalMessages) },
              {
                label: 'Avg. reply time',
                value:
                  stats.data.averageResponseMs === null
                    ? '—'
                    : formatDuration(stats.data.averageResponseMs),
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
