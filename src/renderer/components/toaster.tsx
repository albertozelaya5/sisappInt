import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useEffect } from 'react';
import { useToastStore, type Toast } from '@renderer/lib/toast';
import { cn } from '@renderer/lib/utils';

const DURATION_MS = { success: 3_000, error: 6_000 } as const;

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((state) => state.dismiss);

  useEffect(() => {
    const timer = setTimeout(() => {
      dismiss(toast.id);
    }, DURATION_MS[toast.kind]);
    return () => {
      clearTimeout(timer);
    };
  }, [toast.id, toast.kind, dismiss]);

  const Icon = toast.kind === 'success' ? CircleCheck : CircleAlert;
  return (
    <li
      role={toast.kind === 'error' ? 'alert' : 'status'}
      className="pointer-events-auto flex w-80 items-start gap-3 rounded-lg border bg-popover p-3 text-sm text-popover-foreground shadow-xl motion-safe:animate-fade-in-up"
    >
      <Icon
        className={cn(
          'mt-0.5 size-4 shrink-0',
          toast.kind === 'success' ? 'text-success' : 'text-destructive',
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{toast.title}</p>
        {toast.description && (
          <p className="mt-0.5 [overflow-wrap:anywhere] text-muted-foreground">
            {toast.description}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          dismiss(toast.id);
        }}
        className="rounded text-muted-foreground hover:text-foreground"
        aria-label="Dismiss"
      >
        <X className="size-4" aria-hidden />
      </button>
    </li>
  );
}

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  return (
    <ol
      aria-label="Notifications"
      className="pointer-events-none fixed right-4 bottom-4 z-[60] flex flex-col gap-2"
    >
      {toasts.map((item) => (
        <ToastItem key={item.id} toast={item} />
      ))}
    </ol>
  );
}
