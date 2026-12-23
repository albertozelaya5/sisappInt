import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createHashRouter, RouterProvider } from 'react-router';
import { AppShell } from '@renderer/components/layout/app-shell';
import { createQueryClient } from '@renderer/lib/query-client';
import { DashboardPage } from '@renderer/pages/dashboard-page';
import { HistoryPage } from '@renderer/pages/history-page';
import {
  BehavioralPage,
  CodingPage,
  PhoneScreenPage,
  ScreenAnalyzerPage,
  SystemDesignPage,
} from '@renderer/pages/module-pages';
import { VoicePage } from '@renderer/pages/voice-page';
import { NotFoundPage } from '@renderer/pages/not-found-page';
import { ConversationPage } from '@renderer/pages/conversation-page';
import { SettingsPage } from '@renderer/pages/settings-page';

// Hash routing: the packaged app is served from file://, where path-based URLs don't resolve.
const router = createHashRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'coding', element: <CodingPage /> },
      { path: 'screen-analyzer', element: <ScreenAnalyzerPage /> },
      { path: 'behavioral', element: <BehavioralPage /> },
      { path: 'system-design', element: <SystemDesignPage /> },
      { path: 'phone-screen', element: <PhoneScreenPage /> },
      { path: 'voice', element: <VoicePage /> },
      { path: 'history', element: <HistoryPage /> },
      { path: 'history/:conversationId', element: <ConversationPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
