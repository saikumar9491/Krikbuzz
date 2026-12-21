import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, BellOff, LogOut, Radio, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ConnectionBadge } from './ConnectionBadge.jsx';

export function Navbar({ wsStatus, replayedCount, notificationsEnabled, onToggleNotifications }) {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();

  return (
    <header className="sticky top-0 z-40 bg-brand-500 text-white shadow-sm">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-md focus:bg-white focus:text-brand-700 focus:font-bold"
      >
        Skip to main content
      </a>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-2 shrink-0 group">
            <span className="relative w-8 h-8 rounded-lg bg-white text-brand-600 flex items-center justify-center shadow-sm">
              <Radio className="w-4 h-4" aria-hidden="true" />
              {wsStatus === 'live' ? (
                <span
                  className="sm:hidden absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-300 ring-2 ring-brand-500 animate-pulse"
                  aria-label="Live connected"
                />
              ) : null}
            </span>
            <span className="font-extrabold tracking-tight text-base sm:text-lg text-white whitespace-nowrap">
              krikbuzz<span className="hidden sm:inline font-medium opacity-90"> live</span>
            </span>
          </Link>
          {wsStatus ? (
            <div className="hidden sm:flex shrink-0">
              <ConnectionBadge status={wsStatus} replayedCount={replayedCount} />
            </div>
          ) : null}
        </div>

        <nav className="flex items-center gap-1 sm:gap-2 min-w-0" aria-label="Primary navigation">
          <Link
            to="/"
            className={`hidden md:inline-flex px-3 py-1.5 rounded-md text-xs font-semibold transition ${
              location.pathname === '/'
                ? 'bg-white/20 text-white'
                : 'text-white/90 hover:bg-white/10 hover:text-white'
            }`}
          >
            Matches
          </Link>
          <Link
            to="/matches/demo"
            className={`hidden md:inline-flex px-3 py-1.5 rounded-md text-xs font-semibold transition ${
              location.pathname.startsWith('/matches/')
                ? 'bg-white/20 text-white'
                : 'text-white/90 hover:bg-white/10 hover:text-white'
            }`}
          >
            Live Scores
          </Link>
          {isAdmin ? (
            <Link
              to="/admin"
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold transition ${
                location.pathname === '/admin'
                  ? 'bg-amber-300 text-slate-900'
                  : 'text-amber-100 hover:bg-white/10'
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
              className={`p-2 rounded-md border text-xs transition shrink-0 ${
                notificationsEnabled
                  ? 'border-white bg-white text-brand-600'
                  : 'border-white/30 bg-white/10 text-white hover:bg-white/20'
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
              <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/15 text-xs text-white font-medium">
                <span className="max-w-[100px] truncate">{user.name}</span>
                <span className="text-[10px] uppercase tracking-wider opacity-80">
                  {user.role}
                </span>
              </span>
              <button
                type="button"
                onClick={logout}
                aria-label="Log out"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              {location.pathname !== '/login' ? (
                <Link
                  to="/login"
                  className="px-2.5 py-1.5 rounded-md text-xs font-semibold text-white hover:bg-white/15 transition whitespace-nowrap"
                >
                  Log in
                </Link>
              ) : null}
              {location.pathname !== '/signup' ? (
                <Link
                  to="/signup"
                  className="px-3 py-1.5 rounded-md text-xs font-bold bg-white text-brand-700 hover:bg-emerald-50 shadow-sm transition whitespace-nowrap"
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
