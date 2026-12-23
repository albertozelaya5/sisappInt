import { BookmarkPlus, Timer } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { EmptyState } from '@renderer/components/empty-state';
import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import { PracticeSessionList } from '@renderer/features/interviews/components/practice-session-list';
import { useInterviewSessions } from '@renderer/features/interviews/interviews-queries';
import {
  DIFFICULTY_BADGE,
  DIFFICULTY_LABELS,
  STATUS_LABELS,
} from '@renderer/features/problems/problem-labels';
import { useCodingProblems } from '@renderer/features/problems/problems-queries';
import { formatRelativeTime } from '@renderer/lib/format';
import { MODULES } from '@shared/contracts/modules';

export function RecentPracticeSessionsCard() {
  const navigate = useNavigate();
  const sessions = useInterviewSessions({ limit: 4 });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Recent practice sessions</CardTitle>
          <CardDescription>Timed sessions and the conversations held during them.</CardDescription>
        </div>
        {sessions.data && sessions.data.length > 0 && (
          <Button size="sm" variant="ghost" asChild>
            <Link to="/history?view=practice">View all</Link>
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {sessions.isPending ? (
          <LoadingIndicator variant="skeleton" rows={3} label="Loading practice sessions" />
        ) : sessions.error ? (
          <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
        ) : (
          <PracticeSessionList
            sessions={sessions.data}
            onShowConversations={(session) => {
              void navigate(`/history?session=${session.id}`);
            }}
            empty={
              <EmptyState
                size="sm"
                icon={Timer}
                title="No practice sessions yet"
                description="Start one from any module to time it and group its conversations."
                action={
                  <Button size="sm" variant="outline" asChild>
                    <Link to={MODULES.behavioral.path}>Try a behavioral session</Link>
                  </Button>
                }
              />
            }
          />
        )}
      </CardContent>
    </Card>
  );
}

export function RecentCodingProblemsCard() {
  const problems = useCodingProblems({ limit: 4 });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Recent coding exercises</CardTitle>
          <CardDescription>Problems you saved in the Coding Assistant.</CardDescription>
        </div>
        {problems.data && problems.data.length > 0 && (
          <Button size="sm" variant="ghost" asChild>
            <Link to={MODULES.coding.path}>Open problem bank</Link>
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {problems.isPending ? (
          <LoadingIndicator variant="skeleton" rows={3} label="Loading problems" />
        ) : problems.error ? (
          <ErrorState error={problems.error} onRetry={() => void problems.refetch()} />
        ) : problems.data.length === 0 ? (
          <EmptyState
            size="sm"
            icon={BookmarkPlus}
            title="No coding exercises yet"
            description="Save problems in the Coding Assistant to track your progress."
            action={
              <Button size="sm" variant="outline" asChild>
                <Link to={MODULES.coding.path}>Open Coding Assistant</Link>
              </Button>
            }
          />
        ) : (
          <ul className="@container divide-y">
            {problems.data.map((problem) => (
              <li key={problem.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <Link
                  to={MODULES.coding.path}
                  className="w-0 min-w-0 flex-1 truncate text-sm font-medium hover:text-primary"
                >
                  {problem.title}
                </Link>
                <Badge variant={DIFFICULTY_BADGE[problem.difficulty]}>
                  {DIFFICULTY_LABELS[problem.difficulty]}
                </Badge>
                <Badge variant="outline" className="hidden @md:inline-flex">
                  {STATUS_LABELS[problem.status]}
                </Badge>
                <span className="hidden w-24 text-right text-xs text-muted-foreground @lg:inline">
                  {formatRelativeTime(problem.updatedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
