import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, LogIn, Radio, ShieldCheck, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Navbar } from '../components/Navbar.jsx';
import { KrikbuzzLogo, MediaImage, StadiumBackdrop } from '../components/CricketAssets.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-arena-950 text-ivory flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Stadium Brand Showcase (Desktop) */}
        <section className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-slate-950 text-white border-r border-slate-200 flex-col justify-between p-12">
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
            <MediaImage
              src="/images/auth/wankhede-auth.webp"
              alt=""
              width={630}
              height={420}
              priority
              className="w-full h-full object-cover opacity-40"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#064E3B]/95 via-slate-950/80 to-slate-950/65" />
          </div>
          <div className="relative flex items-center gap-3">
            <KrikbuzzLogo className="w-11 h-11" />
            <div>
              <span className="font-display font-bold text-2xl text-white">
                Krikbuzz <span className="text-emerald-300">Live</span>
              </span>
              <p className="text-[10px] uppercase tracking-[0.2em] text-slate-300">
                Real-Time Cricket Broadcast
              </p>
            </div>
          </div>

          <div className="relative space-y-5 max-w-md">
            <h2 className="font-display text-4xl font-bold text-white leading-tight">
              Welcome Back to the Pavilion.
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed">
              Sign in to lock over predictions, climb the live championship leaderboard, and join
              moderated matchday fan chat.
            </p>
            <ul className="space-y-2.5 text-xs text-slate-200 pt-2">
              <li className="flex items-center gap-2.5">
                <Radio className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                Every delivery pushed live over WebSockets
              </li>
              <li className="flex items-center gap-2.5">
                <Trophy className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                +10 exact &amp; +3 adjacent over prediction scoring
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                Grounded AI match Q&amp;A and moderated chat
              </li>
            </ul>
          </div>

          <p className="relative text-[11px] text-slate-300">
            Free-to-play points only • Archival stadium photo via Wikimedia Commons (CC BY-SA 4.0)
          </p>
        </section>

        {/* Right Form Panel */}
        <section className="lg:col-span-6 flex items-center justify-center px-4 sm:px-8 py-12">
          <div className="w-full max-w-md rounded-2xl border border-arena-700 bg-arena-850 p-6 sm:p-8 shadow-broadcast">
            <div className="w-11 h-11 rounded-xl bg-brand/12 border border-brand/35 flex items-center justify-center mb-4">
              <LogIn className="w-5 h-5 text-brand" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-ivory tracking-tight">
              Log in to Krikbuzz Live
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Predict overs, join fan chat, and track your leaderboard rank.
            </p>

            {error ? (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-wicket/12 border border-wicket/40 px-3.5 py-2.5 text-xs text-[#FF8591] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </p>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-arena-950 border border-arena-700 px-3.5 py-2.5 text-sm text-ivory placeholder:text-slate-500 focus:border-brand focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl bg-arena-950 border border-arena-700 px-3.5 py-2.5 pr-11 text-sm text-ivory focus:border-brand focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-ivory transition"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-brand text-white font-display font-bold text-sm hover:bg-brand-600 shadow-accent-glow disabled:opacity-50 transition"
              >
                {submitting ? 'Signing in…' : 'Log in'}
              </button>
            </form>

            <p className="mt-6 text-xs text-slate-400 text-center">
              New to Krikbuzz Live?{' '}
              <Link to="/signup" className="text-brand font-bold hover:underline">
                Create a fan account
              </Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
