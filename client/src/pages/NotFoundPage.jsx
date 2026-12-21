import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Navbar } from '../components/Navbar.jsx';

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="text-center max-w-md rounded-xl border border-slate-200 bg-white shadow-card p-8">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
            <Compass className="w-6 h-6 text-slate-500" aria-hidden="true" />
          </div>
          <p className="font-mono text-sm text-brand-600 font-bold">404</p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-1">Page not found</h1>
          <p className="text-sm text-slate-600 mt-2">
            That pitch doesn&apos;t exist. Head back to the live match centre to catch every ball.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
            <Link
              to="/"
              className="px-4 py-2 rounded-lg bg-brand-500 text-white text-xs font-bold hover:bg-brand-600 transition"
            >
              Browse Matches
            </Link>
            <Link
              to="/matches/demo"
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Open Live Match
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
