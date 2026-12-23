import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import { MODULE_ICONS } from '@renderer/features/modules/module-icons';
import { useUsageStats } from '@renderer/features/system/system-queries';
import { pluralize } from '@renderer/lib/format';
import { MODULES, PRACTICE_MODULE_IDS } from '@shared/contracts/modules';

export function ModuleQuickAccess() {
  const stats = useUsageStats();

  return (
    <section aria-labelledby="modules-heading">
      <h2 id="modules-heading" className="mb-3 text-sm font-semibold tracking-tight">
        Practice modules
      </h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-5">
        {PRACTICE_MODULE_IDS.map((id) => {
          const module = MODULES[id];
          const Icon = MODULE_ICONS[id];
          const count = stats.data?.conversationsByModule[id] ?? 0;
          return (
            <Link
              key={id}
              to={module.path}
              className="group flex flex-col gap-3 rounded-xl border bg-card p-4 transition-colors outline-none hover:border-input hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-start justify-between">
                <span className="grid size-8 place-items-center rounded-lg bg-primary/12 text-primary">
                  <Icon className="size-4" aria-hidden />
                </span>
                <ArrowUpRight
                  className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden
                />
              </div>
              <div>
                <p className="text-sm font-medium">{module.label}</p>
                <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">
                  {module.summary}
                </p>
              </div>
              <p className="mt-auto text-xs text-muted-foreground tabular-nums">
                {count === 0 ? 'Not started' : pluralize(count, 'conversation')}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
