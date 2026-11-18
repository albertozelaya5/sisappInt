import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';
import { cn } from '@renderer/lib/utils';

export const TooltipProvider = TooltipPrimitive.Provider;

interface TooltipProps {
  content: ReactNode;
  /** Keyboard shortcut shown next to the label, e.g. "Ctrl J". */
  shortcut?: string;
  side?: TooltipPrimitive.TooltipContentProps['side'];
  /** Render the tooltip only when true (e.g. labels for a collapsed sidebar). */
  enabled?: boolean;
  children: ReactNode;
}

export function Tooltip({
  content,
  shortcut,
  side = 'top',
  enabled = true,
  children,
}: TooltipProps) {
  if (!enabled) return children;
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          className={cn(
            'z-50 flex items-center gap-2 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-lg data-[state=delayed-open]:animate-fade-in',
          )}
        >
          {content}
          {shortcut && (
            <kbd className="font-mono text-[11px] text-muted-foreground">{shortcut}</kbd>
          )}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
