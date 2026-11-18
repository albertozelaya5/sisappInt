import { ChevronsUpDown, Info, Keyboard, Palette, Settings } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { SHORTCUTS } from '@renderer/app/navigation';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@renderer/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@renderer/components/ui/dropdown-menu';
import { Tooltip } from '@renderer/components/ui/tooltip';
import { useActiveProvider } from '@renderer/features/providers/providers-queries';
import { useSettings, useUpdateSettings } from '@renderer/features/settings/settings-queries';
import { initialsOf } from '@renderer/lib/format';
import { cn } from '@renderer/lib/utils';
import { themeSchema, type Theme } from '@shared/contracts/settings';

const THEME_LABELS: Record<Theme, string> = {
  dark: 'Dark',
  light: 'Light',
  system: 'Match system',
};

/** The user settings area at the bottom of the sidebar. */
export function UserMenu({ collapsed }: { collapsed: boolean }) {
  const navigate = useNavigate();
  const settings = useSettings();
  const updateSettings = useUpdateSettings();
  const { provider, model } = useActiveProvider();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const trimmedName = settings.data?.displayName.trim() ?? '';
  const name = trimmedName === '' ? 'You' : trimmedName;
  const initials = initialsOf(settings.data?.displayName ?? '') || 'IC';
  let subtitle = '';
  if (provider) {
    subtitle =
      provider.state === 'ready'
        ? `${provider.label.split(' (')[0] ?? ''} · ${model?.label ?? ''}`
        : 'AI not connected';
  }

  return (
    <>
      <DropdownMenu>
        <Tooltip content={name} side="right" enabled={collapsed}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                'flex w-full items-center gap-2.5 rounded-md p-1.5 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent',
                collapsed && 'justify-center',
              )}
              aria-label="Account and preferences"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/15 text-[11px] font-semibold text-primary">
                {initials}
              </span>
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{name}</span>
                    {subtitle && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {subtitle}
                      </span>
                    )}
                  </span>
                  <ChevronsUpDown className="size-3.5 text-muted-foreground" aria-hidden />
                </>
              )}
            </button>
          </DropdownMenuTrigger>
        </Tooltip>

        <DropdownMenuContent side="top" align="start" className="w-56">
          <DropdownMenuLabel>{name}</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => void navigate('/settings')}>
            <Settings /> Settings
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <Palette /> Theme
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={settings.data?.theme ?? 'dark'}
                onValueChange={(value) => {
                  const theme = themeSchema.safeParse(value);
                  if (theme.success) updateSettings.mutate({ theme: theme.data });
                }}
              >
                {themeSchema.options.map((theme) => (
                  <DropdownMenuRadioItem key={theme} value={theme}>
                    {THEME_LABELS[theme]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuItem
            onSelect={() => {
              setShortcutsOpen(true);
            }}
          >
            <Keyboard /> Keyboard shortcuts
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void navigate('/settings?tab=about')}>
            <Info /> About Interview Copilot
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogDescription>On macOS use ⌘ instead of Ctrl.</DialogDescription>
          </DialogHeader>
          <dl className="divide-y rounded-lg border">
            {SHORTCUTS.map((shortcut) => (
              <div key={shortcut.keys} className="flex items-center justify-between px-3 py-2.5">
                <dt className="text-sm">{shortcut.description}</dt>
                <dd>
                  <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">
                    {shortcut.keys}
                  </kbd>
                </dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  );
}
