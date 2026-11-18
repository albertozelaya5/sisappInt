import { useEffect } from 'react';
import { useUiStore } from '@renderer/stores/ui-store';

/** App-wide shortcuts: Ctrl/⌘+B toggles the sidebar, Ctrl/⌘+J the assistant panel. */
export function useGlobalShortcuts(): void {
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const toggleAssistant = useUiStore((state) => state.toggleAssistant);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const key = event.key.toLowerCase();
      if (key === 'b') {
        event.preventDefault();
        toggleSidebar();
      } else if (key === 'j') {
        event.preventDefault();
        toggleAssistant();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toggleSidebar, toggleAssistant]);
}
