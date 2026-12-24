import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MediaImage } from '../components/CricketAssets.jsx';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-arena-950 text-ivory flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="text-center max-w-md rounded-2xl border border-arena-700 bg-arena-850 p-10 shadow-broadcast">
          <MediaImage
            src="/images/illustrations/unavailable-match.svg"
            alt="Stumps knocked over illustration"
            width={120}
            height={96}
            className="w-28 h-22 mx-auto mb-4 rounded-xl border border-arena-700"
          />
          <p className="font-mono text-sm text-brand font-bold">404</p>
          <h1 className="font-display text-2xl font-bold text-ivory mt-1">Page not found</h1>
          <p className="text-sm text-slate-400 mt-2 leading-relaxed">
            That pitch doesn&apos;t exist. Head back to the live match centre to catch every ball.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
            <Link
              to="/"
              className="px-5 py-2.5 rounded-xl bg-brand text-arena-950 text-xs font-bold hover:bg-brand-400 transition"
            >
              Browse Matches
            </Link>
            <Link
              to="/matches/demo"
              className="px-5 py-2.5 rounded-xl border border-arena-700 bg-arena-800 text-xs font-semibold text-ivory hover:border-brand/50 transition"
            >
              Open Live Match
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
