import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';

const CONFIG = {
  live: {
    label: 'LIVE',
    classes: 'bg-turf-500/15 text-turf-400 border-turf-500/35',
    dot: 'bg-turf-400 animate-pulse',
    icon: Wifi
  },
  connecting: {
    label: 'CONNECTING',
    classes: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    dot: 'bg-sky-400 animate-ping',
    icon: RefreshCw
  },
  reconnecting: {
    label: 'SYNCING',
    classes: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    dot: 'bg-amber-400 animate-pulse',
    icon: RefreshCw
  },
  offline: {
    label: 'OFFLINE',
    classes: 'bg-wicket-500/15 text-wicket-400 border-wicket-500/35',
    dot: 'bg-wicket-400',
    icon: WifiOff
  }
};

export function ConnectionBadge({ status = 'connecting', replayedCount = 0 }) {
  const cfg = CONFIG[status] || CONFIG.connecting;
  const Icon = cfg.icon;

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wider border ${cfg.classes}`}
      title={replayedCount > 0 ? `Replayed ${replayedCount} missed deliveries` : `Connection: ${cfg.label}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      <Icon className={`w-3 h-3 ${status === 'reconnecting' || status === 'connecting' ? 'animate-spin' : ''}`} aria-hidden="true" />
      {cfg.label}
      {replayedCount > 0 && status === 'live' ? (
        <span className="font-mono text-[10px] opacity-80">+{replayedCount}</span>
      ) : null}
    </span>
  );
}
