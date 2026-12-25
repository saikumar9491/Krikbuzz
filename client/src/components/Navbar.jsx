import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, BellOff, LogOut, Menu, Shield, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ConnectionBadge } from './ConnectionBadge.jsx';
import { KrikbuzzLogo, UserAvatar } from './CricketAssets.jsx';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Live Matches', to: '/#live-matches' },
  { label: 'Predictions', to: '/matches/demo?tab=predictions' },
  { label: 'Leaderboard', to: '/#top-predictors' },
  { label: 'AI Insights', to: '/matches/demo?tab=ai' }
];

export function Navbar({ wsStatus, replayedCount, notificationsEnabled, onToggleNotifications }) {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const isNavActive = (to) => {
    if (to === '/') return location.pathname === '/' && !location.hash;
    if (to.includes('tab=predictions')) {
      return location.pathname.startsWith('/matches/') && location.search.includes('predictions');
    }
    if (to.includes('tab=ai')) {
      return location.pathname.startsWith('/matches/') && location.search.includes('ai');
    }
    if (to === '/#live-matches') return location.hash === '#live-matches';
    if (to === '/#top-predictors') return location.hash === '#top-predictors';
    return location.pathname === to;
  };

  return (
    <header className="sticky top-0 z-40 bg-gradient-to-r from-[#FF6B1A] via-[#D91B5C] to-[#7E22CE] text-white shadow-md">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-white focus:text-slate-900 focus:font-bold"
      >
        Skip to main content
      </a>

      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand + Connection status */}
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-2 shrink-0 group">
            <div className="relative">
              <KrikbuzzLogo className="w-9 h-9 transition-transform group-hover:scale-105" />
              {wsStatus === 'live' ? (
                <span
                  className="sm:hidden absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-300 ring-2 ring-[#D91B5C] animate-pulse"
                  aria-label="Live connected"
                />
              ) : null}
            </div>
            <span className="font-display font-bold tracking-tight text-lg sm:text-xl text-white whitespace-nowrap">
              Krikbuzz <span className="text-[#FACC15]">Live</span>
            </span>
          </Link>

          {wsStatus ? (
            <div className="hidden sm:flex shrink-0">
              <ConnectionBadge status={wsStatus} replayedCount={replayedCount} />
            </div>
          ) : null}
        </div>

        {/* Center Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => {
            const active = isNavActive(item.to);
            return (
              <Link
                key={item.label}
                to={item.to}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-white/20 text-white shadow-sm'
                    : 'text-white/90 hover:text-white hover:bg-white/10'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {isAdmin ? (
            <Link
              to="/admin"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                location.pathname === '/admin'
                  ? 'bg-[#FACC15] text-slate-950'
                  : 'text-amber-200 hover:bg-white/10'
              }`}
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              Admin
            </Link>
          ) : null}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {typeof onToggleNotifications === 'function' ? (
            <button
              type="button"
              onClick={onToggleNotifications}
              aria-pressed={notificationsEnabled}
              aria-label={notificationsEnabled ? 'Disable wicket alerts' : 'Enable wicket alerts'}
              title={notificationsEnabled ? 'Wicket alerts ON' : 'Enable wicket alerts'}
              className={`p-2 rounded-full border transition shrink-0 ${
                notificationsEnabled
                  ? 'border-white bg-white text-[#D91B5C]'
                  : 'border-white/35 bg-white/10 text-white hover:bg-white/20'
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
            <div className="hidden sm:flex items-center gap-2">
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/15 border border-white/25">
                <UserAvatar name={user.name} size="sm" />
                <span className="max-w-[110px] truncate text-xs font-semibold text-white">
                  {user.name}
                </span>
              </div>
              <button
                type="button"
                onClick={logout}
                aria-label="Log out"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 border border-white/30 hover:bg-white/25 text-xs font-semibold text-white transition"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              {location.pathname !== '/login' ? (
                <Link
                  to="/login"
                  className="px-4 py-1.5 rounded-full text-xs font-semibold border border-white/60 text-white hover:bg-white/15 transition whitespace-nowrap"
                >
                  Log in
                </Link>
              ) : null}
              {location.pathname !== '/signup' ? (
                <Link
                  to="/signup"
                  className="px-4 py-1.5 rounded-full text-xs font-bold bg-[#FACC15] text-slate-950 hover:bg-amber-300 shadow-sm transition whitespace-nowrap"
                >
                  Sign Up
                </Link>
              ) : null}
            </div>
          )}

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-2 rounded-lg border border-white/30 bg-white/10 text-white hover:bg-white/20 transition shrink-0"
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Collapsible Mobile Menu Drawer */}
      {menuOpen ? (
        <div className="lg:hidden border-t border-slate-200 bg-white text-slate-900 px-4 py-4 space-y-3 shadow-lg animate-fade-in">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                {item.label}
              </Link>
            ))}
            {isAdmin ? (
              <Link
                to="/admin"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-amber-700 hover:bg-amber-50 transition"
              >
                <Shield className="w-4 h-4" aria-hidden="true" />
                Admin Console
              </Link>
            ) : null}
          </nav>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
            {user ? (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <UserAvatar name={user.name} size="sm" />
                  <span className="text-sm font-semibold text-slate-900 truncate">{user.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Log out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 w-full">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="py-2.5 rounded-lg text-center text-xs font-bold border border-slate-300 bg-white text-slate-800"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMenuOpen(false)}
                  className="py-2.5 rounded-lg text-center text-xs font-bold bg-[#FACC15] text-slate-950"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
