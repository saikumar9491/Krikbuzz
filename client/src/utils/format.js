export function outcomeBadgeStyle(outcome) {
  if (!outcome) return 'bg-slate-100 text-slate-600 border-slate-200';
  if (outcome === 'W') return 'bg-wicket-500 text-white border-wicket-600 font-bold';
  if (outcome === '6') return 'bg-six-500 text-white border-six-600 font-bold';
  if (outcome === '4') return 'bg-boundary-500 text-white border-boundary-600 font-bold';
  if (String(outcome).includes('Wd') || String(outcome).includes('Nb')) {
    return 'bg-amber-50 text-amber-800 border-amber-300 font-semibold';
  }
  if (outcome === '0') return 'bg-slate-100 text-slate-500 border-slate-200 font-semibold';
  return 'bg-emerald-50 text-brand-700 border-emerald-200 font-semibold';
}

export function getTeamBadge(teamName = '') {
  const name = String(teamName).toLowerCase();
  if (name.includes('india')) {
    return { code: 'IND', bg: 'bg-ind-600 text-white', ring: 'ring-ind-600/20', bar: 'bg-ind-600' };
  }
  if (name.includes('australia')) {
    return { code: 'AUS', bg: 'bg-aus-500 text-slate-900', ring: 'ring-aus-500/30', bar: 'bg-aus-500' };
  }
  const code = (teamName || 'TM').slice(0, 3).toUpperCase();
  return { code, bg: 'bg-slate-700 text-white', ring: 'ring-slate-300', bar: 'bg-brand-500' };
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
