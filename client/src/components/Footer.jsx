import React from 'react';
import { Link } from 'react-router-dom';
import { KrikbuzzLogo } from './CricketAssets.jsx';

export function Footer() {
  return (
    <footer className="bg-[#0B132B] text-white mt-14 pb-20 md:pb-8 border-t border-slate-800">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <KrikbuzzLogo className="w-8 h-8" />
            <span className="font-display font-bold text-base text-white">
              Krikbuzz <span className="text-[#FACC15]">Live</span>
            </span>
          </div>

          <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-300">
            <Link to="/" className="hover:text-white transition">
              Home
            </Link>
            <Link to="/matches/demo" className="hover:text-white transition">
              Live Match
            </Link>
            <Link to="/matches/demo?tab=predictions" className="hover:text-white transition">
              Predictions
            </Link>
            <Link to="/matches/demo?tab=ai" className="hover:text-white transition">
              AI Analyst
            </Link>
            <Link to="/admin" className="hover:text-white transition">
              Admin
            </Link>
          </nav>

          <p className="text-[11px] text-slate-400 text-center md:text-right">
            Simulated Match • Free-to-play points only • Archival Wikimedia Commons photos
          </p>
        </div>
      </div>
    </footer>
  );
}
