import React from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';

export function ConnectionBadge({ status, replayedCount = 0, compact = false }) {
  const styles = {
    live: {
      wrap: 'bg-brand/12 text-brand-400 border-brand/35',
      dot: 'bg-brand animate-pulse',
      label: replayedCount > 0 ? `Live · +${replayedCount}` : 'Live',
      icon: Wifi
    },
    connecting: {
      wrap: 'bg-gold/12 text-gold-300 border-gold/35',
      dot: 'bg-gold animate-pulse',
      label: 'Connecting',
      icon: RefreshCw
    },
    reconnecting: {
      wrap: 'bg-gold/12 text-gold-300 border-gold/35',
      dot: 'bg-gold animate-pulse',
      label: 'Reconnecting',
      icon: RefreshCw
    },
    offline: {
      wrap: 'bg-wicket/15 text-[#FF8591] border-wicket/40',
      dot: 'bg-wicket',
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
