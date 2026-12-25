import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { KrikbuzzLogo } from './CricketAssets.jsx';

const INFO_TOPICS = {
  about: {
    title: 'About Krikbuzz Live',
    body: 'Krikbuzz Live is a real-time simulated T20 cricket match centre built with Express, WebSockets, MongoDB, React, and Gemini AI. Every delivery is persisted before broadcast and scored deterministically on the server.'
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'Accounts store only your display name, email address, and bcrypt-hashed password. Predictions and chat messages are linked to your account to compute leaderboard standings and enforce moderation.'
  },
  terms: {
    title: 'Terms & Simulated Match Notice',
    body: 'All live match deliveries are computer-simulated for demonstration and entertainment only. Over predictions award free-to-play leaderboard points (+10 exact, +3 adjacent) with no real-money wagering.'
  },
  contact: {
    title: 'Contact & Administration',
    body: 'Use the in-app Fan Chat or Ask the Match AI assistant during live play. Authorized administrators can manage simulation controls at /admin.'
  },
  credits: {
    title: 'Image Credits & Licenses',
    body: 'All stadium, player, and trophy photographs are locally hosted WebP conversions of reusably licensed Wikimedia Commons works (CC BY, CC BY-SA, CC0, and Public Domain). See ASSET_CREDITS.md for full photographer attributions and source URLs.'
  }
};

export function Footer() {
  const [modalKey, setModalKey] = useState(null);
  const activeTopic = modalKey ? INFO_TOPICS[modalKey] : null;

  return (
    <footer className="relative overflow-hidden bg-[#111D48] text-white mt-12 pb-20 md:pb-6 border-t border-[#1C2875]">
      {/* Small orange-purple corner stripe */}
      <div
        className="pointer-events-none absolute right-0 bottom-0 w-36 h-12 opacity-90"
        style={{
          background: 'linear-gradient(135deg, transparent 42%, #FF9800 42%, #F72585 72%, #9C27D9 100%)'
        }}
        aria-hidden="true"
      />

      <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 py-5">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <KrikbuzzLogo className="w-8 h-8" />
            <span className="font-display font-bold text-lg text-white">
              Krikbuzz <span className="text-[#FFD600]">Live</span>
            </span>
          </Link>

          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-300" aria-label="Footer navigation">
            <button type="button" onClick={() => setModalKey('about')} className="hover:text-white transition">
              About
            </button>
            <button type="button" onClick={() => setModalKey('privacy')} className="hover:text-white transition">
              Privacy
            </button>
            <button type="button" onClick={() => setModalKey('terms')} className="hover:text-white transition">
              Terms
            </button>
            <button type="button" onClick={() => setModalKey('contact')} className="hover:text-white transition">
              Contact
            </button>
            <button type="button" onClick={() => setModalKey('credits')} className="hover:text-[#FFC21A] transition font-medium">
              Image credits
            </button>
          </nav>

          <p className="text-[11px] text-slate-300 text-center md:text-right pr-0 md:pr-20">
            Simulated match · Free-to-play points only
          </p>
        </div>
      </div>

      {activeTopic ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-[14px] bg-white text-slate-900 p-5 shadow-2xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id="footer-modal-title" className="font-display font-bold text-lg text-[#101A5C]">
                {activeTopic.title}
              </h2>
              <button
                type="button"
                onClick={() => setModalKey(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{activeTopic.body}</p>
            <div className="pt-1 text-right">
              <button
                type="button"
                onClick={() => setModalKey(null)}
                className="px-4 py-1.5 rounded-lg bg-[#101A5C] text-white text-xs font-semibold hover:bg-[#0B1246]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </footer>
  );
}
