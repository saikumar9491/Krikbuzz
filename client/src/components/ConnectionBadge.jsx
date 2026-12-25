import React from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

export function ConnectionBadge({ status, replayedCount = 0, compact = false }) {
  const styles = {
    live: {
      wrap: 'bg-white/15 text-white border-white/30',
      dot: 'bg-emerald-300 animate-pulse',
      label: replayedCount > 0 ? `Live · +${replayedCount}` : 'Live',
      icon: Wifi
    },
    connecting: {
      wrap: 'bg-amber-400/20 text-amber-100 border-amber-300/40',
      dot: 'bg-amber-300 animate-pulse',
      label: 'Connecting',
      icon: RefreshCw
    },
    reconnecting: {
      wrap: 'bg-amber-400/20 text-amber-100 border-amber-300/40',
      dot: 'bg-amber-300 animate-pulse',
      label: 'Reconnecting',
      icon: RefreshCw
    },
    offline: {
      wrap: 'bg-red-500/25 text-red-100 border-red-300/45',
      dot: 'bg-red-300',
      label: 'Offline',
      icon: WifiOff
    }
  };

  const current = styles[status] || styles.connecting;
  const Icon = current.icon;

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${current.wrap}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${current.dot}`} aria-hidden="true" />
      <Icon
        className={`w-3 h-3 shrink-0 ${
          status === 'reconnecting' || status === 'connecting' ? 'animate-spin' : ''
        }`}
        aria-hidden="true"
      />
      <span>{current.label}</span>
    </span>
  );
}
