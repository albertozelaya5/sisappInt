import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { NAV_GROUPS, SETTINGS_NAV_ITEM } from '@renderer/app/navigation';
import { Button } from '@renderer/components/ui/button';
import { Tooltip } from '@renderer/components/ui/tooltip';
import { useUsageStats } from '@renderer/features/sessions/sessions-queries';
import { cn } from '@renderer/lib/utils';
import { useUiStore } from '@renderer/stores/ui-store';
import { MODULES, PRACTICE_MODULE_IDS } from '@shared/contracts/modules';
import { SidebarItem } from './sidebar-item';
import { UserMenu } from './user-menu';

export function Sidebar() {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const stats = useUsageStats();

  const countFor = (path: string) => {
    const id = PRACTICE_MODULE_IDS.find((moduleId) => MODULES[moduleId].path === path);
    return id ? stats.data?.sessionsByModule[id] : undefined;
  };

  return (
    <aside
      className={cn(
        'flex shrink-0 flex-col border-r bg-sidebar transition-[width] duration-200 ease-out',
        collapsed ? 'w-14' : 'w-60',
      )}
      aria-label="Sidebar"
    >
      <div
        className={cn('flex h-12 items-center gap-2.5 px-4', collapsed && 'justify-center px-0')}
      >
        <span
          aria-hidden
          className="grid size-6 shrink-0 place-items-center rounded-md bg-primary text-[10px] font-bold text-primary-foreground"
        >
          IC
        </span>
        {!collapsed && (
          <span className="truncate text-[13px] font-semibold tracking-tight">
            Interview Copilot
          </span>
        )}
      </div>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-5 overflow-y-auto px-2.5 py-3">
        {NAV_GROUPS.map((group, index) => (
          <div key={group.label ?? index} className="grid gap-0.5">
            {group.label && !collapsed && (
              <p className="px-2 pb-1 text-[11px] font-medium tracking-wider text-muted-foreground/80 uppercase">
                {group.label}
              </p>
            )}
            {group.label && collapsed && index > 0 && (
              <div className="mx-2 mb-1 h-px bg-border" aria-hidden />
            )}
            {group.items.map((item) => (
              <SidebarItem
                key={item.to}
                to={item.to}
                label={item.label}
                icon={item.icon}
                end={item.end}
                collapsed={collapsed}
                count={countFor(item.to)}
              />
            ))}
          </div>
        ))}
      </nav>

      <div className="grid gap-1 border-t p-2.5">
        <SidebarItem
          to={SETTINGS_NAV_ITEM.to}
          label={SETTINGS_NAV_ITEM.label}
          icon={SETTINGS_NAV_ITEM.icon}
          collapsed={collapsed}
        />
        <UserMenu collapsed={collapsed} />
        <Tooltip
          content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          shortcut="Ctrl B"
          side="right"
        >
          <Button
            variant="ghost"
            size="icon"
            className={cn('size-8 text-muted-foreground', !collapsed && 'ml-auto')}
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        </Tooltip>
      </div>
    </aside>
  );
}
