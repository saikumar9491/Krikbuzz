import React from 'react';
import { avatarTone, getInitials, getTeamMeta } from '../utils/format.js';

/** Original geometric cricket-ball seam + live broadcast emblem */
export function KrikbuzzLogo({ className = 'w-9 h-9' }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#121C2E" />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="9.25" stroke="#00E59B" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle cx="20" cy="20" r="11" fill="#00E59B" fillOpacity="0.14" stroke="#00E59B" strokeWidth="2" />
      {/* Cricket ball stitched seam */}
      <path d="M13 11.5C17 16.5 17 23.5 13 28.5" stroke="#FFB547" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="2 2.4" />
      <path d="M27 11.5C23 16.5 23 23.5 27 28.5" stroke="#FFB547" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="2 2.4" />
      <circle cx="20" cy="20" r="2.2" fill="#00E59B" />
    </svg>
  );
}

/** Crisp original SVG flags for India & Australia */
export function TeamFlag({ teamName, size = 'md', className = '' }) {
  const meta = getTeamMeta(teamName);
  const dims =
    size === 'xl'
      ? 'w-14 h-10 sm:w-16 sm:h-11 rounded-md'
      : size === 'lg'
      ? 'w-11 h-8 rounded-md'
      : size === 'sm'
      ? 'w-6 h-4 rounded-[3px]'
      : 'w-8 h-6 rounded-[4px]';

  if (meta.countryKey === 'india') {
    return (
      <svg
        viewBox="0 0 36 24"
        className={`${dims} shrink-0 ring-1 ring-white/20 shadow-sm ${className}`}
        role="img"
        aria-label="India flag"
      >
        <rect width="36" height="8" y="0" fill="#FF9933" />
        <rect width="36" height="8" y="8" fill="#FFFFFF" />
        <rect width="36" height="8" y="16" fill="#138808" />
        <circle cx="18" cy="12" r="2.9" fill="none" stroke="#000080" strokeWidth="0.7" />
        <circle cx="18" cy="12" r="0.65" fill="#000080" />
        {[0, 30, 60, 90, 120, 150].map((deg) => (
          <line
            key={deg}
            x1="18"
            y1="9.2"
            x2="18"
            y2="14.8"
            stroke="#000080"
            strokeWidth="0.35"
            transform={`rotate(${deg} 18 12)`}
          />
        ))}
      </svg>
    );
  }

  if (meta.countryKey === 'australia') {
    return (
      <svg
        viewBox="0 0 36 24"
        className={`${dims} shrink-0 ring-1 ring-white/20 shadow-sm ${className}`}
        role="img"
        aria-label="Australia flag"
      >
        <rect width="36" height="24" fill="#012169" />
        {/* Stylized Union Jack canton */}
        <rect width="18" height="12" fill="#012169" />
        <path d="M0 0L18 12M18 0L0 12" stroke="#FFFFFF" strokeWidth="2.4" />
        <path d="M0 0L18 12M18 0L0 12" stroke="#C8102E" strokeWidth="1.1" />
        <path d="M9 0V12M0 6H18" stroke="#FFFFFF" strokeWidth="3.6" />
        <path d="M9 0V12M0 6H18" stroke="#C8102E" strokeWidth="2" />
        {/* Commonwealth star + Southern Cross */}
        <circle cx="9" cy="18" r="2.2" fill="#FFFFFF" />
        <circle cx="27" cy="5.5" r="1.15" fill="#FFFFFF" />
        <circle cx="23" cy="10.5" r="1.15" fill="#FFFFFF" />
        <circle cx="31" cy="9.5" r="1.15" fill="#FFFFFF" />
        <circle cx="27" cy="18" r="1.25" fill="#FFFFFF" />
        <circle cx="29.4" cy="13.8" r="0.7" fill="#FFFFFF" />
      </svg>
    );
  }

  return (
    <span
      className={`${dims} shrink-0 inline-flex items-center justify-center bg-arena-800 border border-arena-700 font-display font-bold text-[10px] text-brand-400 ${className}`}
      aria-label={`${meta.name} badge`}
    >
      {meta.code}
    </span>
  );
}

/** Atmospheric original SVG night-stadium illustration (no external image deps) */
export function StadiumBackdrop({ variant = 'hero' }) {
  const isScoreboard = variant === 'scoreboard';
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 520"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full opacity-90"
      >
        <defs>
          <radialGradient id={`st-light-l-${variant}`} cx="16%" cy="8%" r="48%">
            <stop offset="0%" stopColor="#00E59B" stopOpacity={isScoreboard ? '0.16' : '0.2'} />
            <stop offset="55%" stopColor="#00E59B" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#080D19" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`st-light-r-${variant}`} cx="84%" cy="6%" r="46%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity={isScoreboard ? '0.14' : '0.18'} />
            <stop offset="60%" stopColor="#38BDF8" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#080D19" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`st-turf-${variant}`} cx="50%" cy="108%" r="65%">
            <stop offset="0%" stopColor="#00E59B" stopOpacity="0.14" />
            <stop offset="48%" stopColor="#0C1B2E" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#080D19" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1440" height="520" fill={`url(#st-light-l-${variant})`} />
        <rect width="1440" height="520" fill={`url(#st-light-r-${variant})`} />
        <rect width="1440" height="520" fill={`url(#st-turf-${variant})`} />

        {/* Subtle floodlight beams */}
        <polygon points="180,0 490,0 700,520 60,520" fill="#00E59B" fillOpacity="0.025" />
        <polygon points="1260,0 950,0 740,520 1380,520" fill="#38BDF8" fillOpacity="0.025" />

        {/* Stadium bowl & 30-yard oval */}
        <ellipse cx="720" cy="510" rx="740" ry="205" fill="none" stroke="#26344D" strokeOpacity="0.55" strokeWidth="1.5" />
        <ellipse cx="720" cy="510" rx="540" ry="145" fill="none" stroke="#00E59B" strokeOpacity="0.18" strokeWidth="1.2" strokeDasharray="8 10" />
        <ellipse cx="720" cy="510" rx="340" ry="90" fill="none" stroke="#26344D" strokeOpacity="0.45" strokeWidth="1" />

        {/* Subtle central cricket pitch perspective trapezoid */}
        <polygon
          points="660,395 780,395 835,520 605,520"
          fill="#FFB547"
          fillOpacity="0.035"
          stroke="#FFB547"
          strokeOpacity="0.14"
          strokeWidth="1"
        />
        {/* Popping creases */}
        <line x1="650" y1="414" x2="790" y2="414" stroke="#F5F7FC" strokeOpacity="0.12" strokeWidth="1.2" />
        <line x1="622" y1="486" x2="818" y2="486" stroke="#F5F7FC" strokeOpacity="0.12" strokeWidth="1.2" />

        {/* Upper tier geometric arcs */}
        <path d="M-20 165 Q 720 40 1460 165" fill="none" stroke="#26344D" strokeOpacity="0.35" strokeWidth="1" />
        <path d="M-20 220 Q 720 105 1460 220" fill="none" stroke="#26344D" strokeOpacity="0.24" strokeWidth="1" />

        {/* Floodlight towers silhouette */}
        {!isScoreboard ? (
          <>
            <g opacity="0.5">
              <rect x="132" y="28" width="44" height="18" rx="4" fill="#19263B" stroke="#00E59B" strokeOpacity="0.4" />
              <circle cx="144" cy="37" r="2.2" fill="#00E59B" fillOpacity="0.85" />
              <circle cx="154" cy="37" r="2.2" fill="#F5F7FC" fillOpacity="0.8" />
              <circle cx="164" cy="37" r="2.2" fill="#00E59B" fillOpacity="0.85" />
            </g>
            <g opacity="0.5">
              <rect x="1264" y="28" width="44" height="18" rx="4" fill="#19263B" stroke="#38BDF8" strokeOpacity="0.4" />
              <circle cx="1276" cy="37" r="2.2" fill="#38BDF8" fillOpacity="0.85" />
              <circle cx="1286" cy="37" r="2.2" fill="#F5F7FC" fillOpacity="0.8" />
              <circle cx="1296" cy="37" r="2.2" fill="#38BDF8" fillOpacity="0.85" />
            </g>
          </>
        ) : null}
      </svg>
    </div>
  );
}

/** Deterministic initials avatar for fans and predictors */
export function UserAvatar({ name = '', size = 'sm', className = '' }) {
  const tone = avatarTone(name);
  const sz = size === 'md' ? 'w-9 h-9 text-xs' : size === 'lg' ? 'w-11 h-11 text-sm' : 'w-7 h-7 text-[10px]';
  return (
    <span
      className={`${sz} rounded-full bg-gradient-to-br border inline-flex items-center justify-center font-display font-bold shrink-0 ${tone} ${className}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
