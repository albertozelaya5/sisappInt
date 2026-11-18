import { Settings } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { SHORTCUTS } from '@renderer/app/navigation';
import { ErrorState } from '@renderer/components/error-state';
import { Header } from '@renderer/components/layout/header';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@renderer/components/ui/tabs';
import { ProviderStatusCard } from '@renderer/features/providers/components/provider-status-card';
import { useAiProviders } from '@renderer/features/providers/providers-queries';
import { AiSettingsForm } from '@renderer/features/settings/components/ai-settings-form';
import { GeneralSettingsForm } from '@renderer/features/settings/components/general-settings-form';
import { useSettings } from '@renderer/features/settings/settings-queries';
import { RuntimeCard } from '@renderer/features/system/components/runtime-card';

const TABS = ['general', 'ai', 'about'] as const;
type Tab = (typeof TABS)[number];

function isTab(value: string | null): value is Tab {
  return (TABS as readonly (string | null)[]).includes(value);
}

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: Tab = isTab(tabParam) ? tabParam : 'general';
  const settings = useSettings();
  const providers = useAiProviders();

  const loading = (
    <Card>
      <CardContent className="py-5">
        <LoadingIndicator variant="skeleton" rows={5} label="Loading settings" />
      </CardContent>
    </Card>
  );

  return (
    <>
      <Header
        icon={Settings}
        title="Settings"
        description="Preferences are stored locally in SQLite."
      />
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setSearchParams(value === 'general' ? {} : { tab: value }, { replace: true });
        }}
      >
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="ai">AI</TabsTrigger>
          <TabsTrigger value="about">About</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="max-w-2xl">
          {settings.error ? (
            <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
          ) : settings.data ? (
            <GeneralSettingsForm settings={settings.data} />
          ) : (
            loading
          )}
        </TabsContent>

        <TabsContent value="ai">
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
            {settings.error || providers.error ? (
              <ErrorState
                error={settings.error ?? providers.error}
                onRetry={() => {
                  void settings.refetch();
                  void providers.refetch();
                }}
              />
            ) : settings.data && providers.data ? (
              <AiSettingsForm settings={settings.data} providers={providers.data} />
            ) : (
              loading
            )}
            <ProviderStatusCard showSettingsLink={false} />
          </div>
        </TabsContent>

        <TabsContent value="about">
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <RuntimeCard />
            <Card>
              <CardHeader>
                <CardTitle>Keyboard shortcuts</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="divide-y">
                  {SHORTCUTS.map((shortcut) => (
                    <div
                      key={shortcut.keys}
                      className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0"
                    >
                      <dt className="text-sm text-muted-foreground">{shortcut.description}</dt>
                      <dd>
                        <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">
                          {shortcut.keys}
                        </kbd>
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
