import type { LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';
import { Tooltip } from '@renderer/components/ui/tooltip';
import { cn } from '@renderer/lib/utils';

interface SidebarItemProps {
  to: string;
  label: string;
  icon: LucideIcon;
  collapsed: boolean;
  end?: boolean | undefined;
  /** Small count shown on the right, e.g. sessions in the module. */
  count?: number | undefined;
}

export function SidebarItem({ to, label, icon: Icon, collapsed, end, count }: SidebarItemProps) {
  return (
    <Tooltip content={label} side="right" enabled={collapsed}>
      <NavLink
        to={to}
        end={end ?? false}
        aria-label={collapsed ? label : undefined}
        className={({ isActive }) =>
          cn(
            'group relative flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
            collapsed && 'justify-center px-0',
            isActive
              ? 'bg-accent font-medium text-accent-foreground'
              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
          )
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span
                aria-hidden
                className="absolute top-1.5 bottom-1.5 -left-2.5 w-0.5 rounded-full bg-primary"
              />
            )}
            <Icon className={cn('size-4 shrink-0', isActive && 'text-primary')} aria-hidden />
            {!collapsed && <span className="truncate">{label}</span>}
            {!collapsed && count !== undefined && count > 0 && (
              <span className="ml-auto font-mono text-[11px] text-muted-foreground tabular-nums">
                {count}
              </span>
            )}
          </>
        )}
      </NavLink>
    </Tooltip>
  );
}
