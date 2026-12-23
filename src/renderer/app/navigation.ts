import { History, LayoutDashboard, Mic, Settings, type LucideIcon } from 'lucide-react';
import { MODULE_ICONS } from '@renderer/features/modules/module-icons';
import { MODULES, PRACTICE_MODULE_IDS, type ModuleId } from '@shared/contracts/modules';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Match only the exact path (needed for "/"). */
  end?: boolean;
}

export interface NavGroup {
  label: string | null;
  items: NavItem[];
}

export const SETTINGS_NAV_ITEM: NavItem = { to: '/settings', label: 'Settings', icon: Settings };

export const NAV_GROUPS: NavGroup[] = [
  { label: null, items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
  {
    label: 'Practice',
    items: [
      ...PRACTICE_MODULE_IDS.map((id) => ({
        to: MODULES[id].path,
        label: MODULES[id].label,
        icon: MODULE_ICONS[id],
      })),
      { to: '/voice', label: 'Voice', icon: Mic },
    ],
  },
  { label: 'Library', items: [{ to: '/history', label: 'Interview History', icon: History }] },
];

const ALL_ITEMS = [...NAV_GROUPS.flatMap((group) => group.items), SETTINGS_NAV_ITEM];

/** Assistant context for a route: a module page uses its module, everything else `general`. */
export function moduleForPath(pathname: string): ModuleId {
  return PRACTICE_MODULE_IDS.find((id) => pathname.startsWith(MODULES[id].path)) ?? 'general';
}

export function navItemForPath(pathname: string): NavItem | undefined {
  return ALL_ITEMS.find((item) =>
    item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
}

export const SHORTCUTS = [
  { keys: 'Ctrl B', description: 'Collapse or expand the sidebar' },
  { keys: 'Ctrl J', description: 'Open or close the assistant panel' },
  { keys: 'Enter', description: 'Send a message' },
  { keys: 'Shift Enter', description: 'New line in a message' },
] as const;
