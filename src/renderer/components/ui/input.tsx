import type { ComponentProps } from 'react';
import { cn } from '@renderer/lib/utils';

const fieldBase =
  'w-full min-w-0 rounded-md border border-input bg-card text-sm shadow-xs transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/20';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldBase, 'flex h-9 px-3', className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(fieldBase, 'block min-h-20 resize-none px-3 py-2', className)}
      {...props}
    />
  );
}

/** Native select: the option list is an OS popup, so options get explicit theme colors. */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        fieldBase,
        'flex h-9 px-3 pr-8 [&>option]:bg-card [&>option]:text-card-foreground [&>option:disabled]:text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}
