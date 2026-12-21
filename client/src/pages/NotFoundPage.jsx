import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Navbar } from '../components/Navbar.jsx';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-pitch-950 flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="text-center max-w-md">
          <Compass className="w-12 h-12 text-slate-500 mx-auto mb-3" aria-hidden="true" />
          <p className="font-mono text-sm text-turf-500 font-bold">404</p>
          <h1 className="text-2xl font-bold text-slate-50 mt-1">Page not found</h1>
          <p className="text-sm text-slate-400 mt-2">
            That pitch doesn&apos;t exist. Head back to the live match centre to catch every ball.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to="/"
              className="px-4 py-2 rounded-xl bg-turf-500 text-pitch-950 text-xs font-bold hover:bg-turf-400"
            >
              Browse Matches
            </Link>
            <Link
              to="/matches/demo"
              className="px-4 py-2 rounded-xl border border-pitch-700 bg-pitch-900 text-xs font-semibold text-slate-200 hover:border-pitch-600"
            >
              Open Live Match
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
