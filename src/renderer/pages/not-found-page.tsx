import { Compass } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '@renderer/components/empty-state';
import { Button } from '@renderer/components/ui/button';
import { Card } from '@renderer/components/ui/card';

export function NotFoundPage() {
  return (
    <Card className="mt-10">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="This screen doesn’t exist. Use the sidebar to get back on track."
        action={
          <Button size="sm" variant="outline" asChild>
            <Link to="/">Go to dashboard</Link>
          </Button>
        }
      />
    </Card>
  );
}
