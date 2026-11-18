import { CircleCheck, CircleAlert, CircleX, RotateCw, Settings } from 'lucide-react';
import { Link } from 'react-router';
import { ErrorState } from '@renderer/components/error-state';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@renderer/components/ui/card';
import type { AiProviderState } from '@shared/contracts/ai';
import { useActiveProvider, useRecheckProviders } from '../providers-queries';

const PROVIDER_STATE_UI: Record<
  AiProviderState,
  { label: string; variant: 'success' | 'warning' | 'destructive'; icon: typeof CircleCheck }
> = {
  ready: { label: 'Connected', variant: 'success', icon: CircleCheck },
  'signed-out': { label: 'Signed out', variant: 'warning', icon: CircleAlert },
  'not-installed': { label: 'Not installed', variant: 'destructive', icon: CircleX },
  error: { label: 'Error', variant: 'destructive', icon: CircleX },
};

export function ProviderStatusCard({ showSettingsLink = true }: { showSettingsLink?: boolean }) {
  const { provider, model, isPending, error } = useActiveProvider();
  const recheck = useRecheckProviders();
  const ui = provider ? PROVIDER_STATE_UI[provider.state] : null;

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>AI provider</CardTitle>
          <CardDescription>Answers come from the provider selected in Settings.</CardDescription>
        </div>
        {ui && (
          <Badge variant={ui.variant}>
            <ui.icon className="size-3" aria-hidden /> {ui.label}
          </Badge>
        )}
      </CardHeader>
      <CardContent>
        {isPending ? (
          <LoadingIndicator variant="skeleton" rows={2} label="Checking provider" />
        ) : error ? (
          <ErrorState error={error} title="Could not load providers" />
        ) : provider ? (
          <dl className="grid gap-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Provider</dt>
              <dd className="text-right font-medium">{provider.label}</dd>
            </div>
            {model && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Model</dt>
                <dd className="text-right font-medium">{model.label}</dd>
              </div>
            )}
            <p className="mt-1 text-[13px] text-muted-foreground">{provider.stateDetail}</p>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">
            No provider selected. Choose one in Settings.
          </p>
        )}
      </CardContent>
      <CardFooter>
        <Button
          size="sm"
          variant="outline"
          disabled={recheck.isPending}
          onClick={() => {
            recheck.mutate();
          }}
        >
          <RotateCw className={recheck.isPending ? 'animate-spin' : undefined} aria-hidden />
          {recheck.isPending ? 'Checking…' : 'Re-check'}
        </Button>
        {showSettingsLink && (
          <Button size="sm" variant="ghost" asChild>
            <Link to="/settings?tab=ai">
              <Settings aria-hidden /> AI settings
            </Link>
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
