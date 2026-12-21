import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

const CONFIG = {
  live: {
    label: 'Live',
    classes: 'bg-white/20 text-white border-white/30',
    dot: 'bg-white animate-pulse',
    icon: Wifi
  },
  connecting: {
    label: 'Reconnecting',
    classes: 'bg-white/15 text-white border-white/25',
    dot: 'bg-amber-200 animate-ping',
    icon: RefreshCw
  },
  reconnecting: {
    label: 'Reconnecting',
    classes: 'bg-amber-400/25 text-amber-50 border-amber-200/40',
    dot: 'bg-amber-200 animate-pulse',
    icon: RefreshCw
  },
  offline: {
    label: 'Offline',
    classes: 'bg-red-500/85 text-white border-red-300/60',
    dot: 'bg-white',
    icon: WifiOff
  }
};

export function ConnectionBadge({ status = 'connecting', replayedCount = 0 }) {
  const cfg = CONFIG[status] || CONFIG.connecting;
  const Icon = cfg.icon;

  return (
    <span
      role="status"
      aria-live="off"
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide border whitespace-nowrap ${cfg.classes}`}
      title={
        replayedCount > 0
          ? `Connection: ${cfg.label} (replayed ${replayedCount} missed deliveries)`
          : `Connection: ${cfg.label}`
      }
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <Icon
        className={`w-3 h-3 ${status === 'reconnecting' || status === 'connecting' ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{cfg.label}</span>
    </span>
  );
}
