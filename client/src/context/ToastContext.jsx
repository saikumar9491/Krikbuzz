import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

const STYLES = {
  success: {
    wrap: 'border-turf-500/40 bg-pitch-900 text-slate-100',
    icon: CheckCircle2,
    iconClass: 'text-turf-500'
  },
  error: {
    wrap: 'border-wicket-500/40 bg-pitch-900 text-slate-100',
    icon: XCircle,
    iconClass: 'text-wicket-500'
  },
  warning: {
    wrap: 'border-amber-500/40 bg-pitch-900 text-slate-100',
    icon: AlertTriangle,
    iconClass: 'text-amber-400'
  },
  info: {
    wrap: 'border-boundary-500/40 bg-pitch-900 text-slate-100',
    icon: Info,
    iconClass: 'text-boundary-400'
  }
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message, type = 'info', durationMs = 3500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      if (durationMs > 0) {
        setTimeout(() => dismiss(id), durationMs);
      }
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify, dismiss }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-[calc(100vw-2rem)] w-80 pointer-events-none"
      >
        {toasts.map((t) => {
          const st = STYLES[t.type] || STYLES.info;
          const Icon = st.icon;
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-2xl shadow-black/50 text-xs ${st.wrap}`}
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${st.iconClass}`} aria-hidden="true" />
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-white shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) return { notify: () => {}, dismiss: () => {} };
  return ctx;
}
