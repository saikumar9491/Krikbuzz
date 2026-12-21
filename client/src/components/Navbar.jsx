import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, BellOff, LogOut, Radio, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ConnectionBadge } from './ConnectionBadge.jsx';

export function Navbar({ wsStatus, replayedCount, notificationsEnabled, onToggleNotifications }) {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 border-b border-pitch-800 bg-pitch-950/90 backdrop-blur-md">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-turf-500 focus:text-pitch-950 focus:font-semibold"
      >
        Skip to main content
      </a>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-2 shrink-0 group">
            <span className="w-8 h-8 rounded-xl bg-turf-500/15 border border-turf-500/40 flex items-center justify-center group-hover:bg-turf-500/25 transition">
              <Radio className="w-4 h-4 text-turf-400" aria-hidden="true" />
            </span>
            <span className="font-extrabold tracking-tight text-base sm:text-lg text-white">
              Krikbuzz<span className="text-turf-400"> Live</span>
            </span>
          </Link>
          {wsStatus ? <ConnectionBadge status={wsStatus} replayedCount={replayedCount} /> : null}
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2" aria-label="Primary navigation">
          {typeof onToggleNotifications === 'function' ? (
            <button
              type="button"
              onClick={onToggleNotifications}
              aria-pressed={notificationsEnabled}
              aria-label={notificationsEnabled ? 'Disable wicket alerts' : 'Enable wicket alerts'}
              title={notificationsEnabled ? 'Wicket alerts ON' : 'Enable wicket alerts'}
              className={`p-2 rounded-lg border text-xs transition ${
                notificationsEnabled
                  ? 'border-wicket-500/40 bg-wicket-500/15 text-wicket-400'
                  : 'border-pitch-700 bg-pitch-900 text-slate-400 hover:text-white hover:border-pitch-600'
              }`}
            >
              {notificationsEnabled ? (
                <Bell className="w-4 h-4" aria-hidden="true" />
              ) : (
                <BellOff className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          ) : null}

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-pitch-900 border border-pitch-800 text-xs text-slate-300">
                {isAdmin ? <Shield className="w-3.5 h-3.5 text-boundary-400" aria-hidden="true" /> : null}
                <span className="max-w-[110px] truncate">{user.name}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500">{user.role}</span>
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
            <div className="flex items-center gap-1.5">
              {location.pathname !== '/login' ? (
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-pitch-800 transition"
                >
                  Log in
                </Link>
              ) : null}
              {location.pathname !== '/signup' ? (
                <Link
                  to="/signup"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-turf-500 text-pitch-950 hover:bg-turf-400 transition"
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
