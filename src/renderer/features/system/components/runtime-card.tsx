import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Badge } from '@renderer/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import { useAppInfo } from '../system-queries';

export function RuntimeCard() {
  const { data, error, isPending, refetch } = useAppInfo();

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>About Interview Copilot</CardTitle>
          <CardDescription>Versions reported by the main process.</CardDescription>
        </div>
        {data && <Badge variant="outline">{data.isPackaged ? 'Production' : 'Development'}</Badge>}
      </CardHeader>
      <CardContent>
        {isPending && <LoadingIndicator variant="skeleton" rows={6} label="Loading versions" />}
        {error && <ErrorState error={error} onRetry={() => void refetch()} />}
        {data && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {[
              ['App', `${data.name} ${data.version}`],
              ['Electron', data.versions.electron],
              ['Chromium', data.versions.chrome],
              ['Node.js', data.versions.node],
              ['SQLite', data.versions.sqlite],
              ['Platform', `${data.platform} · ${data.arch}`],
            ].map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="truncate font-mono text-[13px]">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
