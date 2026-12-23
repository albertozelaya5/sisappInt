import { Settings } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { SHORTCUTS } from '@renderer/app/navigation';
import { ErrorState } from '@renderer/components/error-state';
import { Header } from '@renderer/components/layout/header';
import { LoadingIndicator } from '@renderer/components/loading-indicator';
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@renderer/components/ui/tabs';
import { ProviderStatusCard } from '@renderer/features/providers/components/provider-status-card';
import { useActiveProvider, useAiProviders } from '@renderer/features/providers/providers-queries';
import {
  ProviderConfigForm,
  ProviderPicker,
} from '@renderer/features/settings/components/ai-settings-form';
import { GeneralSettingsForm } from '@renderer/features/settings/components/general-settings-form';
import {
  AppPreferencesForm,
  OverlayPreferencesForm,
} from '@renderer/features/settings/components/preferences-forms';
import { ScreenCaptureForm } from '@renderer/features/settings/components/screen-capture-form';
import { VoiceSettingsForm } from '@renderer/features/settings/components/voice-settings-form';
import { useSettings } from '@renderer/features/settings/settings-queries';
import { useVoiceConfig } from '@renderer/features/voice/voice-queries';
import { RuntimeCard } from '@renderer/features/system/components/runtime-card';

const TABS = ['general', 'ai', 'voice', 'preferences', 'about'] as const;
type Tab = (typeof TABS)[number];

function isTab(value: string | null): value is Tab {
  return (TABS as readonly (string | null)[]).includes(value);
}

function SectionLoading() {
  return (
    <Card>
      <CardContent className="py-5">
        <LoadingIndicator variant="skeleton" rows={5} label="Loading settings" />
      </CardContent>
    </Card>
  );
}

function GeneralTab() {
  const settings = useSettings();
  if (settings.error) {
    return <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />;
  }
  if (!settings.data) return <SectionLoading />;
  return (
    <div className="grid max-w-2xl gap-5">
      <GeneralSettingsForm settings={settings.data} />
      <ScreenCaptureForm preferences={settings.data.screenCapture} />
    </div>
  );
}

function AiTab() {
  const providers = useAiProviders();
  const { provider } = useActiveProvider();
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 gap-5">
        {providers.error ? (
          <ErrorState error={providers.error} onRetry={() => void providers.refetch()} />
        ) : providers.data ? (
          <>
            <ProviderPicker providers={providers.data} />
            {provider && <ProviderConfigForm key={provider.id} provider={provider} />}
          </>
        ) : (
          <SectionLoading />
        )}
      </div>
      <ProviderStatusCard showSettingsLink={false} />
    </div>
  );
}

function VoiceTab() {
  const config = useVoiceConfig();
  if (config.error) {
    return <ErrorState error={config.error} onRetry={() => void config.refetch()} />;
  }
  if (!config.data) return <SectionLoading />;
  return (
    <div className="grid max-w-2xl gap-5">
      <VoiceSettingsForm config={config.data} />
    </div>
  );
}

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: Tab = isTab(tabParam) ? tabParam : 'general';

  return (
    <>
      <Header
        icon={Settings}
        title="Settings"
        description="Account-wide settings are stored in SQLite; display preferences on this device."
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
          <TabsTrigger value="voice">Voice</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="about">About</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <GeneralTab />
        </TabsContent>

        <TabsContent value="ai">
          <AiTab />
        </TabsContent>

        <TabsContent value="voice">
          <VoiceTab />
        </TabsContent>

        <TabsContent value="preferences">
          <div className="grid max-w-3xl gap-5">
            <AppPreferencesForm />
            <OverlayPreferencesForm />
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
