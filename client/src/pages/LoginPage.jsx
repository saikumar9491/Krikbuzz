import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Navbar } from '../components/Navbar.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="min-h-screen bg-pitch-950 flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-pitch-800 bg-pitch-900 p-6 shadow-xl">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <LogIn className="w-5 h-5 text-turf-400" aria-hidden="true" />
            Log in to Krikbuzz Live
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Predict overs, join fan chat, and track your leaderboard rank.
          </p>

          {error ? (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-wicket-500/15 border border-wicket-500/35 px-3 py-2 text-xs text-wicket-300 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-pitch-950 border border-pitch-700 px-3 py-2.5 text-sm text-white focus:border-turf-400"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-300 mb-1">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-pitch-950 border border-pitch-700 px-3 py-2.5 text-sm text-white focus:border-turf-400"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-turf-500 text-pitch-950 font-bold text-sm hover:bg-turf-400 disabled:opacity-50 transition"
            >
              {submitting ? 'Signing in...' : 'Log in'}
            </button>
          </form>

          <p className="mt-5 text-xs text-slate-400 text-center">
            New to Krikbuzz Live?{' '}
            <Link to="/signup" className="text-turf-400 font-semibold hover:underline">
              Create a fan account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
