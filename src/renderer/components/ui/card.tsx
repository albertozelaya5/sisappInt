import type { ComponentProps } from 'react';
import { cn } from '@renderer/lib/utils';

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      // min-w-0: as a grid/flex item, a card must never grow past its track to fit
      // long single-line content (truncated titles, previews).
      className={cn(
        'flex min-w-0 flex-col rounded-xl border bg-card text-card-foreground',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ComponentProps<'header'>) {
  return (
    <header
      className={cn('flex items-start justify-between gap-3 px-5 pt-4', className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: ComponentProps<'h2'>) {
  return <h2 className={cn('text-sm font-semibold tracking-tight', className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentProps<'p'>) {
  return <p className={cn('mt-0.5 text-sm text-muted-foreground', className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('px-5 py-4', className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<'footer'>) {
  return (
    <footer
      className={cn('mt-auto flex items-center gap-2 border-t px-5 py-3', className)}
      {...props}
    />
  );
}
