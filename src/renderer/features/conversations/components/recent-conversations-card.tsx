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
import { useConversations } from '../conversations-queries';
import { ConversationList } from './conversation-list';

interface RecentConversationsCardProps {
  title: string;
  description?: string;
  module?: ModuleId;
  limit?: number;
  empty: { icon: LucideIcon; title: string; description: string; action: ReactNode };
  viewAllHref?: string;
}

export function RecentConversationsCard({
  title,
  description,
  module,
  limit = 5,
  empty,
  viewAllHref = '/history',
}: RecentConversationsCardProps) {
  const conversations = useConversations(module ? { module, limit } : { limit });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {conversations.data && conversations.data.length > 0 && (
          <Button size="sm" variant="ghost" asChild>
            <Link to={viewAllHref}>View all</Link>
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {conversations.isPending ? (
          <LoadingIndicator variant="skeleton" rows={3} label="Loading conversations" />
        ) : conversations.error ? (
          <ErrorState error={conversations.error} onRetry={() => void conversations.refetch()} />
        ) : (
          <ConversationList
            conversations={conversations.data}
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
