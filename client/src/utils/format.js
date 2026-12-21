export function outcomeBadgeStyle(outcome) {
  if (!outcome) return 'bg-pitch-800 text-slate-300 border-pitch-700';
  if (outcome === 'W') return 'bg-wicket-500/20 text-wicket-400 border-wicket-500/40 font-bold';
  if (outcome === '6') return 'bg-six-500/20 text-six-400 border-six-500/40 font-bold';
  if (outcome === '4') return 'bg-boundary-500/20 text-boundary-400 border-boundary-500/40 font-bold';
  if (String(outcome).includes('Wd') || String(outcome).includes('Nb')) {
    return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
  }
  if (outcome === '0') return 'bg-pitch-800 text-slate-400 border-pitch-700';
  return 'bg-turf-500/15 text-turf-400 border-turf-500/30';
}

export function formatTimeShort(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function cacheOfflineSnapshot(matchId, snapshot) {
  try {
    localStorage.setItem(`krikbuzz_offline_${matchId}`, JSON.stringify(snapshot));
  } catch {
    // ignore
  }
}

export function readOfflineSnapshot(matchId) {
  try {
    const raw = localStorage.getItem(`krikbuzz_offline_${matchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
