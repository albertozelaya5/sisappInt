import { ArrowLeft, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@renderer/lib/utils';

interface HeaderProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  /** Buttons aligned to the right of the title. */
  actions?: ReactNode;
  /** Small link above the title, e.g. back to a list. */
  back?: { to: string; label: string };
  className?: string;
}

/** Page header used at the top of every screen. */
export function Header({ title, description, icon: Icon, actions, back, className }: HeaderProps) {
  return (
    <header className={cn('mb-7 flex flex-wrap items-start justify-between gap-4', className)}>
      <div className="flex min-w-0 items-start gap-3.5">
        {Icon && (
          <span
            aria-hidden
            className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl border bg-card text-primary"
          >
            <Icon className="size-5" />
          </span>
        )}
        <div className="min-w-0">
          {back && (
            <Link
              to={back.to}
              className="mb-1.5 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden /> {back.label}
            </Link>
          )}
          <h1 className="text-xl font-semibold tracking-tight text-balance">{title}</h1>
          {description && (
            <p className="mt-1 max-w-2xl text-sm text-pretty text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
