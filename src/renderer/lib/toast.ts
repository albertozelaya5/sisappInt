import { create } from 'zustand';

export interface Toast {
  id: number;
  kind: 'success' | 'error';
  title: string;
  description?: string | undefined;
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
}

const MAX_TOASTS = 4;
let nextId = 1;

/** Ephemeral notifications (not persisted). Rendered by <Toaster />. */
export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  push: (toast) => {
    const id = nextId++;
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }].slice(-MAX_TOASTS) }));
  },
  dismiss: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },
}));

export const toast = {
  success: (title: string, description?: string) => {
    useToastStore.getState().push({ kind: 'success', title, description });
  },
  error: (title: string, description?: string) => {
    useToastStore.getState().push({ kind: 'error', title, description });
  },
};
