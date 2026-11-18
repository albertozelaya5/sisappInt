import { LoaderCircle } from 'lucide-react';
import { cn } from '@renderer/lib/utils';

interface LoadingIndicatorProps {
  /** `spinner` for actions, `dots` for "assistant is typing", `skeleton` for content placeholders. */
  variant?: 'spinner' | 'dots' | 'skeleton';
  label?: string;
  rows?: number;
  className?: string;
}

export function LoadingIndicator({
  variant = 'spinner',
  label = 'Loading',
  rows = 3,
  className,
}: LoadingIndicatorProps) {
  if (variant === 'skeleton') {
    return (
      <div className={cn('grid gap-2.5', className)} role="status" aria-label={label}>
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="h-4 animate-pulse rounded bg-muted"
            style={{ width: `${String(100 - ((index * 17) % 40))}%` }}
          />
        ))}
      </div>
    );
  }

  if (variant === 'dots') {
    return (
      <span
        className={cn('inline-flex items-center gap-2 text-sm text-muted-foreground', className)}
        role="status"
      >
        <span className="flex gap-1" aria-hidden>
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="size-1.5 animate-bounce rounded-full bg-muted-foreground/70"
              style={{ animationDelay: `${String(delay)}ms` }}
            />
          ))}
        </span>
        {label}
      </span>
    );
  }

  return (
    <span
      className={cn('inline-flex items-center gap-2 text-sm text-muted-foreground', className)}
      role="status"
    >
      <LoaderCircle className="size-4 animate-spin" aria-hidden />
      {label}
    </span>
  );
}
