export function outcomeBadgeStyle(outcome) {
  const val = String(outcome || '');
  if (!val) return 'bg-arena-800 text-slate-400 border-arena-700';
  if (val === 'W') {
    return 'bg-wicket/20 text-[#FF8591] border-wicket/50 font-bold';
  }
  if (val === '6') {
    return 'bg-gold/20 text-gold-300 border-gold/55 font-bold';
  }
  if (val === '4') {
    return 'bg-boundary/20 text-boundary-300 border-boundary/55 font-bold';
  }
  if (val.includes('Wd') || val.includes('Nb') || val.includes('B') || val.includes('Lb')) {
    return 'bg-extra/15 text-[#67E8F9] border-extra/45 font-semibold';
  }
  if (val === '0') {
    return 'bg-arena-800/90 text-slate-400 border-arena-700 font-medium';
  }
  return 'bg-brand/15 text-brand-400 border-brand/40 font-semibold';
}

export function outcomeAccentBar(outcome) {
  const val = String(outcome || '');
  if (val === 'W') return 'border-l-wicket bg-wicket/[0.06]';
  if (val === '6') return 'border-l-gold bg-gold/[0.05]';
  if (val === '4') return 'border-l-boundary bg-boundary/[0.05]';
  if (val.includes('Wd') || val.includes('Nb') || val.includes('B') || val.includes('Lb')) {
    return 'border-l-extra bg-extra/[0.04]';
  }
  if (val === '0') return 'border-l-arena-700';
  return 'border-l-brand/60';
}

export function getTeamMeta(teamName = '') {
  const name = String(teamName).toLowerCase();
  if (name.includes('india')) {
    return { code: 'IND', name: 'India', accent: '#38BDF8', countryKey: 'india' };
  }
  if (name.includes('australia')) {
    return { code: 'AUS', name: 'Australia', accent: '#FFB547', countryKey: 'australia' };
  }
  const code = (teamName || 'TM').slice(0, 3).toUpperCase();
  return { code, name: teamName || 'Team', accent: '#00E59B', countryKey: 'default' };
}

export function getTeamBadge(teamName = '') {
  const meta = getTeamMeta(teamName);
  return { code: meta.code, bg: 'bg-arena-800 text-ivory', ring: 'ring-arena-700', bar: 'bg-brand' };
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
    'from-emerald-500/30 to-teal-700/40 text-brand-400 border-brand/30',
    'from-sky-500/30 to-blue-700/40 text-boundary-300 border-boundary/30',
    'from-amber-500/30 to-orange-700/40 text-gold-300 border-gold/30',
    'from-cyan-500/30 to-sky-700/40 text-[#67E8F9] border-extra/30',
    'from-rose-500/30 to-pink-700/40 text-[#FF8591] border-wicket/30'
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
