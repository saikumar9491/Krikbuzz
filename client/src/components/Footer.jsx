import React from 'react';
import { Link } from 'react-router-dom';
import { KrikbuzzLogo } from './CricketAssets.jsx';

export function Footer() {
  return (
    <footer className="border-t border-arena-700/80 bg-arena-900 mt-16 pb-20 md:pb-8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <KrikbuzzLogo className="w-8 h-8" />
              <span className="font-display font-bold text-lg text-ivory">
                Krikbuzz <span className="text-brand">Live</span>
              </span>
            </Link>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              A real-time simulated T20 cricket broadcast platform powered by persistent sequence
              numbers, ordered WebSocket replay, moderated community chat, and database-grounded AI
              match insights.
            </p>
            <span className="inline-block px-2.5 py-1 rounded-md border border-gold/30 bg-gold/10 text-gold-300 text-[10px] font-bold uppercase tracking-wider">
              Live Simulated Cricket Match
            </span>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h3 className="text-xs font-display font-bold uppercase tracking-wider text-ivory">
              Match Centre
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <Link to="/matches/demo" className="hover:text-brand transition">
                  Live Scoreboard
                </Link>
              </li>
              <li>
                <Link to="/matches/demo?tab=commentary" className="hover:text-brand transition">
                  Ball-by-Ball Commentary
                </Link>
              </li>
              <li>
                <Link to="/matches/demo?tab=scorecard" className="hover:text-brand transition">
                  Full Scorecard
                </Link>
              </li>
              <li>
                <Link to="/matches/demo?tab=ai" className="hover:text-brand transition">
                  AI Match Analyst
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-display font-bold uppercase tracking-wider text-ivory">
              Community
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <Link to="/matches/demo?tab=predictions" className="hover:text-brand transition">
                  Over Predictions
                </Link>
              </li>
              <li>
                <Link to="/#top-predictors" className="hover:text-brand transition">
                  Leaderboard
                </Link>
              </li>
              <li>
                <Link to="/matches/demo?tab=chat" className="hover:text-brand transition">
                  Fan Chat
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <h3 className="text-xs font-display font-bold uppercase tracking-wider text-ivory">
              Account
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <Link to="/login" className="hover:text-brand transition">
                  Log in
                </Link>
              </li>
              <li>
                <Link to="/signup" className="hover:text-brand transition">
                  Create account
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-brand transition">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-arena-700/60 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>© {new Date().getFullYear()} Krikbuzz Live. Original sports platform demo.</span>
          <span>Scores calculated deterministically • Predictions are free-to-play points only.</span>
        </div>
      </div>
    </footer>
  );
}
