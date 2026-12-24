import React, { useState } from 'react';
import { avatarTone, getInitials, getTeamMeta } from '../utils/format.js';

/** Reusable responsive image with fixed dimensions and graceful fallback */
export function MediaImage({
  src,
  alt,
  width,
  height,
  priority = false,
  className = '',
  fallbackSrc = null
}) {
  const [failed, setFailed] = useState(false);

  if (failed && !fallbackSrc) return null;

  return (
    <img
      src={failed && fallbackSrc ? fallbackSrc : src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchpriority={priority ? 'high' : 'auto'}
      onError={() => {
        if (!failed) setFailed(true);
      }}
      className={className}
    />
  );
}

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
      <rect
        x="0.75"
        y="0.75"
        width="38.5"
        height="38.5"
        rx="9.25"
        stroke="#00E59B"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <circle cx="20" cy="20" r="11" fill="#00E59B" fillOpacity="0.14" stroke="#00E59B" strokeWidth="2" />
      <path
        d="M13 11.5C17 16.5 17 23.5 13 28.5"
        stroke="#FFB547"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="2 2.4"
      />
      <path
        d="M27 11.5C23 16.5 23 23.5 27 28.5"
        stroke="#FFB547"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="2 2.4"
      />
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
      <img
        src="/images/teams/india-flag.svg"
        alt="India flag"
        width={36}
        height={24}
        className={`${dims} shrink-0 object-cover ring-1 ring-white/20 shadow-sm ${className}`}
      />
    );
  }

  if (meta.countryKey === 'australia') {
    return (
      <img
        src="/images/teams/australia-flag.svg"
        alt="Australia flag"
        width={36}
        height={24}
        className={`${dims} shrink-0 object-cover ring-1 ring-white/20 shadow-sm ${className}`}
      />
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

/** Original player role avatar portrait (batter / bowler) */
export function PlayerPortrait({ role = 'batter', name = '', size = 'sm' }) {
  const src =
    role === 'bowler' ? '/images/players/bowler-avatar.svg' : '/images/players/batter-avatar.svg';
  const sz = size === 'md' ? 'w-9 h-9' : 'w-6 h-6';
  return (
    <MediaImage
      src={src}
      alt={name ? `${name} (${role})` : `${role} avatar`}
      width={64}
      height={64}
      className={`${sz} rounded-full shrink-0 object-cover ring-1 ring-arena-700`}
    />
  );
}

/** Atmospheric night-stadium backdrop combining photographic WebP + dark broadcast gradient */
export function StadiumBackdrop({ variant = 'hero' }) {
  const isScoreboard = variant === 'scoreboard';
  const src = isScoreboard
    ? '/images/stadiums/scoreboard-stadium.webp'
    : '/images/stadiums/hero-stadium.webp';

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <MediaImage
        src={src}
        alt=""
        width={1344}
        height={756}
        priority={!isScoreboard}
        className={`w-full h-full object-cover object-center ${
          isScoreboard ? 'opacity-20 scale-105' : 'opacity-30'
        }`}
      />
      {/* Directional dark navy gradient overlay for crisp text readability */}
      <div
        className={`absolute inset-0 ${
          isScoreboard
            ? 'bg-gradient-to-r from-arena-950/92 via-arena-850/88 to-arena-950/94'
            : 'bg-gradient-to-r from-arena-950/95 via-arena-950/80 to-arena-950/70'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-arena-950 via-transparent to-arena-950/60" />
    </div>
  );
}

/** Deterministic initials avatar for fans and predictors */
export function UserAvatar({ name = '', size = 'sm', className = '' }) {
  const tone = avatarTone(name);
  const sz =
    size === 'md' ? 'w-9 h-9 text-xs' : size === 'lg' ? 'w-11 h-11 text-sm' : 'w-7 h-7 text-[10px]';
  return (
    <span
      className={`${sz} rounded-full bg-gradient-to-br border inline-flex items-center justify-center font-display font-bold shrink-0 ${tone} ${className}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}
