import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

const CONFIG = {
  live: {
    label: 'Live',
    classes: 'bg-turf-500/15 text-turf-400 border-turf-500/35',
    dot: 'bg-turf-500 animate-pulse',
    icon: Wifi
  },
  connecting: {
    label: 'Reconnecting',
    classes: 'bg-boundary-500/15 text-boundary-300 border-boundary-500/35',
    dot: 'bg-boundary-400 animate-ping',
    icon: RefreshCw
  },
  reconnecting: {
    label: 'Reconnecting',
    classes: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    dot: 'bg-amber-400 animate-pulse',
    icon: RefreshCw
  },
  offline: {
    label: 'Offline',
    classes: 'bg-wicket-500/15 text-wicket-400 border-wicket-500/35',
    dot: 'bg-wicket-500',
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
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide border whitespace-nowrap ${cfg.classes}`}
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
