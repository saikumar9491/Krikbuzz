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
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Stadium Brand Showcase (Desktop) */}
        <section className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#111D48] text-white border-r border-[#DCE4F2] flex-col justify-between p-12">
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
            <MediaImage
              src="/images/auth/wankhede-auth.webp"
              alt=""
              width={630}
              height={420}
              priority
              className="w-full h-full object-cover opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111D48]/95 via-[#111D48]/75 to-[#111D48]/60" />
            <div
              className="absolute top-0 left-0 right-0 h-1.5"
              style={{ background: 'linear-gradient(90deg, #FF9800, #F72585, #9C27D9)' }}
            />
          </div>
          <div className="relative flex items-center gap-3">
            <KrikbuzzLogo className="w-11 h-11" />
            <div>
              <span className="font-display font-bold text-2xl text-white">
                Krikbuzz <span className="text-[#FFD600]">Live</span>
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
        <section className="lg:col-span-6 flex flex-col items-center justify-center px-4 sm:px-8 py-8 sm:py-12 gap-5">
          {/* Compact Mobile Stadium Banner */}
          <div className="lg:hidden relative w-full max-w-md h-28 rounded-2xl overflow-hidden bg-[#111D48] text-white shadow-surface">
            <MediaImage
              src="/images/auth/wankhede-auth.webp"
              alt=""
              width={630}
              height={420}
              priority
              className="w-full h-full object-cover opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#111D48]/95 via-[#111D48]/75 to-[#9C27D9]/70 flex items-center px-5">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-[#FFD600] font-bold">
                  Welcome Back
                </p>
                <p className="font-display text-xl font-bold text-white">
                  Sign in to Krikbuzz Live
                </p>
              </div>
            </div>
          </div>

          <div className="w-full max-w-md rounded-2xl border border-[#DCE4F2] bg-white p-6 sm:p-8 shadow-broadcast">
            <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center mb-4">
              <LogIn className="w-5 h-5 text-[#007BFF]" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#111D48] tracking-tight">
              Log in to Krikbuzz Live
            </h1>
            <p className="text-xs text-[#64748B] mt-1">
              Predict overs, join fan chat, and track your leaderboard rank.
            </p>

            {error ? (
              <p
                role="alert"
                className="mt-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </p>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-[#111D48] mb-1.5">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-[#F8FAFF] border border-[#DCE4F2] px-3.5 py-2.5 text-sm text-[#111D48] placeholder:text-slate-400 focus:border-[#007BFF] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-[#111D48] mb-1.5">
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
                    className="w-full rounded-xl bg-[#F8FAFF] border border-[#DCE4F2] px-3.5 py-2.5 pr-11 text-sm text-[#111D48] focus:border-[#007BFF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-[#111D48] transition"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{ background: 'linear-gradient(105deg, #FF9800 0%, #F72585 60%, #9C27D9 100%)' }}
                className="w-full py-3 rounded-xl text-white font-display font-bold text-sm hover:brightness-110 shadow-md disabled:opacity-50 transition"
              >
                {submitting ? 'Signing in…' : 'Log in'}
              </button>
            </form>

            <p className="mt-6 text-xs text-[#64748B] text-center">
              New to Krikbuzz Live?{' '}
              <Link to="/signup" className="text-[#007BFF] font-bold hover:underline">
                Create a fan account
              </Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
