import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export type ToastItem = {
  id: string;
  title: string;
  message?: string;
  variant: ToastVariant;
};

type ToastState = {
  items: ToastItem[];
  push: (toast: Omit<ToastItem, 'id'>) => string;
  dismiss: (id: string) => void;
};

export const useToastStore = create<ToastState>((set) => ({
  items: [],
  push: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ items: [...state.items.slice(-2), { ...toast, id }] }));
    return id;
  },
  dismiss: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
}));

export const toast = {
  success: (title: string, message?: string) =>
    useToastStore.getState().push({ title, message, variant: 'success' }),
  error: (title: string, message?: string) =>
    useToastStore.getState().push({ title, message, variant: 'error' }),
  info: (title: string, message?: string) =>
    useToastStore.getState().push({ title, message, variant: 'info' }),
  warning: (title: string, message?: string) =>
    useToastStore.getState().push({ title, message, variant: 'warning' }),
};
