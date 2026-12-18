import { useEffect } from 'react';
import { useUiStore } from '../store/uiStore';

export function ToastBanner() {
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const id = setTimeout(() => {
      clearToast();
    }, 3500);
    return () => clearTimeout(id);
  }, [toast, clearToast]);

  if (!toast) {
    return null;
  }

  const colorClasses =
    toast.kind === 'error'
      ? 'border-rose-300 bg-rose-50 text-rose-900'
      : toast.kind === 'success'
        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
        : 'border-slate-300 bg-white text-slate-800';

  return (
    <div className="pointer-events-none fixed bottom-9 right-4 z-50">
      <div
        className={`pointer-events-auto flex items-center gap-2 rounded border px-3 py-1.5 text-xs font-medium shadow-md ${colorClasses}`}
      >
        <span>{toast.text}</span>
        <button
          type="button"
          onClick={clearToast}
          className="ml-1 opacity-60 hover:opacity-100"
          aria-label="Close"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
