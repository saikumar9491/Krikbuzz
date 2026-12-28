import React from 'react';
import { CheckCircle2, Loader2, RefreshCw, AlertCircle, X } from 'lucide-react';
import { useBackendWakeup } from '../hooks/useBackendWakeup.js';

export function BackendWakeupBanner() {
  const { phase, visible, message, retry, dismiss } = useBackendWakeup();

  if (!visible) return null;

  const isReady = phase === 'ready';
  const isError = phase === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 sm:bottom-5 sm:left-auto sm:right-5 sm:translate-x-0"
    >
      <div
        className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg backdrop-blur-md transition-all ${
          isReady
            ? 'border-emerald-300/60 bg-emerald-950/95 text-emerald-50'
            : isError
              ? 'border-rose-300/60 bg-[#111D48]/95 text-white'
              : 'border-amber-300/40 bg-[#111D48]/95 text-white'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {isReady ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : isError ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#FFB800]" />
          )}
          <span className="truncate font-medium">{message}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isError && (
            <button
              type="button"
              onClick={retry}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#FFB800] px-2.5 py-1 text-xs font-semibold text-[#111D48] transition hover:brightness-105"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          )}
          {!isReady && (
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss server status"
              className="rounded-lg p-1 text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
