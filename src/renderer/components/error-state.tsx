import { AlertTriangle, RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { getErrorMessage } from '@renderer/lib/ipc-client';
import { cn } from '@renderer/lib/utils';
import { Button } from './ui/button';

interface ErrorStateProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  /** Extra action, e.g. a link to Settings. */
  action?: ReactNode;
  /** `inline` for banners inside cards and panels, `block` for whole-section failures. */
  variant?: 'inline' | 'block';
  className?: string;
}

export function ErrorState({
  error,
  title = 'Something went wrong',
  onRetry,
  action,
  variant = 'inline',
  className,
}: ErrorStateProps) {
  const actions = (onRetry ?? action) && (
    <div className="flex flex-wrap gap-2">
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RotateCw aria-hidden /> Try again
        </Button>
      )}
      {action}
    </div>
  );

  if (variant === 'block') {
    return (
      <div
        role="alert"
        className={cn('flex flex-col items-center gap-3 px-6 py-12 text-center', className)}
      >
        <span className="grid size-11 place-items-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" aria-hidden />
        </span>
        <div className="grid max-w-sm gap-1">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-sm text-muted-foreground">{getErrorMessage(error)}</p>
        </div>
        {actions}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        'flex gap-3 rounded-lg border border-destructive/30 bg-destructive/[0.07] p-3 text-sm',
        className,
      )}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <div className="grid flex-1 gap-2">
        <div>
          <p className="font-medium">{title}</p>
          <p className="text-muted-foreground">{getErrorMessage(error)}</p>
        </div>
        {actions}
      </div>
    </div>
  );
}
