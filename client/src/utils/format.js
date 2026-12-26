export function formatBallOverLabel(ball) {
  const overIdx = Math.max(0, (ball?.over ?? 1) - 1);
  const ballIdx = ball?.legalBallNumberInOver ?? 0;
  return `${overIdx}.${ballIdx}`;
}

export function outcomeBadgeStyle(outcome) {
  const val = String(outcome || '');
  if (!val) return 'bg-slate-100 text-slate-500 border-slate-200';
  if (val === 'W') {
    return 'bg-red-600 text-white border-red-700 font-bold';
  }
  if (val === '6') {
    return 'bg-amber-500 text-white border-amber-600 font-bold';
  }
  if (val === '4') {
    return 'bg-blue-600 text-white border-blue-700 font-bold';
  }
  if (val.includes('Wd') || val.includes('Nb') || val.includes('B') || val.includes('Lb')) {
    return 'bg-cyan-50 text-cyan-800 border-cyan-300 font-semibold';
  }
  if (val === '0') {
    return 'bg-slate-100 text-slate-600 border-slate-200 font-medium';
  }
  return 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold';
}

export function outcomeAccentBar(outcome) {
  const val = String(outcome || '');
  if (val === 'W') return 'border-l-wicket bg-red-50/70';
  if (val === '6') return 'border-l-gold bg-amber-50/70';
  if (val === '4') return 'border-l-boundary bg-blue-50/70';
  if (val.includes('Wd') || val.includes('Nb') || val.includes('B') || val.includes('Lb')) {
    return 'border-l-extra bg-cyan-50/60';
  }
  if (val === '0') return 'border-l-slate-200';
  return 'border-l-brand bg-emerald-50/40';
}

export function getTeamMeta(teamName = '') {
  const name = String(teamName).toLowerCase();
  if (name.includes('india')) {
    return { code: 'IND', name: 'India', accent: '#2563EB', countryKey: 'india' };
  }
  if (name.includes('australia')) {
    return { code: 'AUS', name: 'Australia', accent: '#D97706', countryKey: 'australia' };
  }
  const code = (teamName || 'TM').slice(0, 3).toUpperCase();
  return { code, name: teamName || 'Team', accent: '#047857', countryKey: 'default' };
}

export function getTeamBadge(teamName = '') {
  const meta = getTeamMeta(teamName);
  return { code: meta.code, bg: 'bg-slate-100 text-slate-900', ring: 'ring-slate-200', bar: 'bg-brand' };
}

export function parseTeams(title = '') {
  const parts = String(title).split(/\s+vs\.?\s+/i);
  if (parts.length === 2) return [parts[0].trim(), parts[1].trim()];
  return [title || 'Team A', 'Team B'];
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function avatarTone(name = '') {
  const tones = [
    'from-emerald-100 to-teal-200 text-emerald-900 border-emerald-300',
    'from-blue-100 to-indigo-200 text-blue-900 border-blue-300',
    'from-amber-100 to-orange-200 text-amber-900 border-amber-300',
    'from-cyan-100 to-sky-200 text-cyan-900 border-cyan-300',
    'from-rose-100 to-pink-200 text-rose-900 border-rose-300'
  ];
  let hash = 0;
  for (let i = 0; i < String(name).length; i += 1) {
    hash = (hash * 31 + String(name).charCodeAt(i)) % tones.length;
  }
  return tones[Math.abs(hash) % tones.length];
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
    // ignore storage quota errors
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
