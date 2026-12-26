import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, X } from 'lucide-react';
import { KrikbuzzLogo } from './CricketAssets.jsx';

const INFO_TOPICS = {
  about: {
    title: 'About Krikbuzz Live',
    body: 'Krikbuzz Live is a real-time simulated T20 cricket match centre built with Express, WebSockets, MongoDB, React, and Gemini AI. Every delivery is persisted before broadcast and scored deterministically on the server.'
  },
  mission: {
    title: 'Our Mission',
    body: 'Deliver sub-second WebSocket score updates, gap-free reconnect replay, server-authoritative over predictions, AI-moderated fan chat, and strictly grounded cricket Q&A.'
  },
  sources: {
    title: 'Photo Sources & Assets',
    body: 'All stadium, player, highlight, and trophy photographs are locally hosted WebP conversions of reusably licensed Wikimedia Commons works, plus SVG national flags.'
  },
  credits: {
    title: 'Attributions & Licenses',
    body: 'Individual photographer names, source URLs, and licenses (CC BY, CC BY-SA, CC0, Public Domain) are documented in ASSET_CREDITS.md.'
  },
  stack: {
    title: 'Tech Stack',
    body: 'Frontend: React, Vite, Tailwind CSS, React Router, Lucide React. Backend: Node.js, Express, MongoDB/Mongoose, native ws WebSockets, JWT/bcrypt, Gemini AI, optional Redis Pub/Sub.'
  },
  features: {
    title: 'Core Features',
    body: 'Live 2.5s T20 simulator, ordered WebSocket replay, over predictions (+10 exact / +3 adjacent), live leaderboard, 5/10s rate-limited moderated fan chat, and grounded Ask the Match AI.'
  },
  evaluation: {
    title: 'Testing & Evaluation',
    body: 'Verified with Vitest, Supertest, Playwright E2E, and 50-client native WebSocket load testing. See FINAL_EVALUATION.md and TEST_REPORT.md for details.'
  }
};

export function Footer() {
  const [modalKey, setModalKey] = useState(null);
  const activeTopic = modalKey ? INFO_TOPICS[modalKey] : null;

  return (
    <footer className="relative overflow-hidden bg-[#111D48] text-white mt-8 pb-20 md:pb-5 border-t border-[#1E2E6B]">
      {/* Small orange-purple corner stripe */}
      <div
        className="pointer-events-none absolute right-0 bottom-0 w-36 h-12 opacity-90"
        style={{
          background:
            'linear-gradient(135deg, transparent 42%, #FF9800 42%, #F72585 72%, #9C27D9 100%)'
        }}
        aria-hidden="true"
      />

      <div className="relative max-w-6xl w-full mx-auto px-3 sm:px-5 pt-6 pb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-6 items-start">
          {/* Logo */}
          <div className="lg:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2 shrink-0">
              <KrikbuzzLogo className="w-8 h-8" />
              <span className="font-display font-bold text-xl text-white">
                Krikbuzz <span className="text-[#FFD600]">Live</span>
              </span>
            </Link>
          </div>

          {/* About */}
          <div className="lg:col-span-2 space-y-1.5">
            <h3 className="text-xs font-bold text-white">About</h3>
            <ul className="space-y-1 text-[11px] text-slate-100">
              <li>
                <button type="button" onClick={() => setModalKey('about')} className="hover:text-white transition">
                  About Krikbuzz Live
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setModalKey('mission')} className="hover:text-white transition">
                  Our Mission
                </button>
              </li>
            </ul>
          </div>

          {/* Image Credits */}
          <div className="lg:col-span-2 space-y-1.5">
            <h3 className="text-xs font-bold text-white">Image Credits</h3>
            <ul className="space-y-1 text-[11px] text-slate-100">
              <li>
                <button type="button" onClick={() => setModalKey('sources')} className="hover:text-white transition">
                  Photo Sources
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setModalKey('credits')} className="hover:text-white transition">
                  Attributions &amp; Licenses
                </button>
              </li>
            </ul>
          </div>

          {/* Project Information */}
          <div className="lg:col-span-1 space-y-1.5">
            <h3 className="text-xs font-bold text-white whitespace-nowrap">Project Info</h3>
            <ul className="space-y-1 text-[11px] text-slate-100">
              <li>
                <button type="button" onClick={() => setModalKey('stack')} className="hover:text-white transition">
                  Tech Stack
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setModalKey('features')} className="hover:text-white transition">
                  Features
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setModalKey('evaluation')} className="hover:text-white transition">
                  Evaluation
                </button>
              </li>
            </ul>
          </div>

          {/* Navigation */}
          <div className="lg:col-span-2 space-y-1.5">
            <h3 className="text-xs font-bold text-white">Navigation</h3>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-100">
              <Link to="/" className="hover:text-white transition">Home</Link>
              <Link to="/matches" className="hover:text-white transition">Live Matches</Link>
              <Link to="/predictions" className="hover:text-white transition">Predictions</Link>
              <Link to="/leaderboard" className="hover:text-white transition">Leaderboard</Link>
              <Link to="/ai-insights" className="hover:text-white transition">AI Insights</Link>
              <Link to="/rankings" className="hover:text-white transition">Rankings</Link>
              <Link to="/news" className="hover:text-white transition">News</Link>
              <Link to="/matches/demo?tab=chat" className="hover:text-white transition">Fan Chat</Link>
            </div>
          </div>

          {/* Simulated Match Box */}
          <div className="lg:col-span-3">
            <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-slate-100 leading-relaxed">
              <Info className="w-4 h-4 text-slate-100 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                <strong className="text-white">Simulated Match:</strong> This is an AI-powered
                simulated cricket match for demonstration and educational purposes only. Not a real
                live broadcast.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 pt-3 border-t border-white/10 text-[11px] text-slate-200">
          © 2026 Krikbuzz Live. All Rights Reserved.
        </div>
      </div>

      {/* Info Modal */}
      {activeTopic ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="footer-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onClick={() => setModalKey(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white text-slate-900 p-6 shadow-2xl border border-slate-200 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="footer-modal-title" className="font-display text-lg font-bold text-[#111D48]">
                {activeTopic.title}
              </h2>
              <button
                type="button"
                onClick={() => setModalKey(null)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{activeTopic.body}</p>
          </div>
        </div>
      ) : null}
    </footer>
  );
}
