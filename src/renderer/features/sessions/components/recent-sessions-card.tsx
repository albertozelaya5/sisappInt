import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@renderer/components/empty-state';
import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Button } from '@renderer/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import type { ModuleId } from '@shared/contracts/modules';
import { useSessions } from '../sessions-queries';
import { SessionList } from './session-list';

interface RecentSessionsCardProps {
  title: string;
  description?: string;
  module?: ModuleId;
  limit?: number;
  empty: { icon: LucideIcon; title: string; description: string; action: ReactNode };
  viewAllHref?: string;
}

export function RecentSessionsCard({
  title,
  description,
  module,
  limit = 5,
  empty,
  viewAllHref = '/history',
}: RecentSessionsCardProps) {
  const sessions = useSessions({ module, limit });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {sessions.data && sessions.data.length > 0 && (
          <Button size="sm" variant="ghost" asChild>
            <Link to={viewAllHref}>View all</Link>
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {sessions.isPending ? (
          <LoadingIndicator variant="skeleton" rows={3} label="Loading sessions" />
        ) : sessions.error ? (
          <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
        ) : (
          <SessionList
            sessions={sessions.data}
            showModule={!module}
            compact
            empty={
              <EmptyState
                size="sm"
                icon={empty.icon}
                title={empty.title}
                description={empty.description}
                action={empty.action}
              />
            }
          />
        )}
      </CardContent>
    </Card>
  );
}
