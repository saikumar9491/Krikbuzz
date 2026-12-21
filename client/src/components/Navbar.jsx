import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, BellOff, LogOut, Radio, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ConnectionBadge } from './ConnectionBadge.jsx';

export function Navbar({ wsStatus, replayedCount, notificationsEnabled, onToggleNotifications }) {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-pitch-800 bg-pitch-950/95 backdrop-blur-md">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-turf-500 focus:text-pitch-950 focus:font-semibold"
      >
        Skip to main content
      </a>
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-2 shrink-0 group">
            <span className="w-8 h-8 rounded-xl bg-turf-500/15 border border-turf-500/40 flex items-center justify-center group-hover:bg-turf-500/25 transition">
              <Radio className="w-4 h-4 text-turf-500" aria-hidden="true" />
            </span>
            <span className="font-extrabold tracking-tight text-sm sm:text-lg text-slate-50 whitespace-nowrap">
              Krikbuzz<span className="text-turf-500"> Live</span>
            </span>
          </Link>
          {wsStatus ? <ConnectionBadge status={wsStatus} replayedCount={replayedCount} /> : null}
        </div>

        <nav className="flex items-center gap-1 sm:gap-2 min-w-0" aria-label="Primary navigation">
          <Link
            to="/"
            className={`hidden md:inline-flex px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
              location.pathname === '/'
                ? 'bg-pitch-800 text-slate-50'
                : 'text-slate-400 hover:text-slate-100 hover:bg-pitch-900'
            }`}
          >
            Matches
          </Link>
          <Link
            to="/matches/demo"
            className={`hidden md:inline-flex px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
              location.pathname.startsWith('/matches/')
                ? 'bg-pitch-800 text-turf-400'
                : 'text-slate-400 hover:text-slate-100 hover:bg-pitch-900'
            }`}
          >
            Live Match
          </Link>
          {isAdmin ? (
            <Link
              to="/admin"
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                location.pathname === '/admin'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                  : 'text-amber-300/80 hover:text-amber-200 hover:bg-pitch-900'
              }`}
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              Admin
            </Link>
          ) : null}

          {typeof onToggleNotifications === 'function' ? (
            <button
              type="button"
              onClick={onToggleNotifications}
              aria-pressed={notificationsEnabled}
              aria-label={notificationsEnabled ? 'Disable wicket alerts' : 'Enable wicket alerts'}
              title={notificationsEnabled ? 'Wicket alerts ON' : 'Enable wicket alerts'}
              className={`p-2 rounded-lg border text-xs transition shrink-0 ${
                notificationsEnabled
                  ? 'border-wicket-500/40 bg-wicket-500/15 text-wicket-400'
                  : 'border-pitch-700 bg-pitch-900 text-slate-400 hover:text-white'
              }`}
            >
              {notificationsEnabled ? (
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <BellOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          ) : null}

          {user ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-pitch-900 border border-pitch-800 text-xs text-slate-200">
                <span className="max-w-[100px] truncate">{user.name}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-400">
                  {user.role}
                </span>
              </span>
              <button
                type="button"
                onClick={logout}
                aria-label="Log out"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-pitch-900 border border-pitch-700 text-xs font-medium text-slate-300 hover:text-white hover:border-slate-500 transition"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 shrink-0">
              {location.pathname !== '/login' ? (
                <Link
                  to="/login"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-pitch-800 transition whitespace-nowrap"
                >
                  Log in
                </Link>
              ) : null}
              {location.pathname !== '/signup' ? (
                <Link
                  to="/signup"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-turf-500 text-pitch-950 hover:bg-turf-400 transition whitespace-nowrap"
                >
                  Sign up
                </Link>
              ) : null}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
