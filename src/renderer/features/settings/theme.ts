import { useEffect } from 'react';
import { DEFAULT_APP_SETTINGS, type Theme } from '@shared/contracts/settings';
import { useSettings } from './settings-queries';

const DARK_QUERY = '(prefers-color-scheme: dark)';

export function resolveTheme(theme: Theme, prefersDark: boolean): 'light' | 'dark' {
  if (theme === 'system') return prefersDark ? 'dark' : 'light';
  return theme;
}

function applyTheme(theme: Theme): void {
  const resolved = resolveTheme(theme, window.matchMedia(DARK_QUERY).matches);
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  document.documentElement.style.colorScheme = resolved;
}

/** Keeps the `dark` class on <html> in sync with the saved setting and the OS preference. */
export function useApplyTheme(): void {
  const theme = useSettings().data?.theme ?? DEFAULT_APP_SETTINGS.theme;

  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;

    const media = window.matchMedia(DARK_QUERY);
    const onChange = () => {
      applyTheme('system');
    };
    media.addEventListener('change', onChange);
    return () => {
      media.removeEventListener('change', onChange);
    };
  }, [theme]);
}
