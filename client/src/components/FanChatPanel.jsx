import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatTimeShort } from '../utils/format.js';
import { MediaImage, UserAvatar } from './CricketAssets.jsx';

export function FanChatPanel({ matchId, messages = [], loading = false }) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const feedRef = useRef(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending || !user) return;

    setSending(true);
    setError(null);
    try {
      await api.postChat(matchId, trimmed);
      setText('');
    } catch (err) {
      if (err.status === 422) {
        setError({
          kind: 'mod',
          text: err.message || 'Blocked by moderation: please keep chat respectful.'
        });
      } else if (err.status === 429) {
        setError({
          kind: 'rate',
          text: 'Rate limit reached: max 5 messages every 10 seconds.'
        });
      } else if (err.status === 503) {
        setError({
          kind: 'unavailable',
          text: 'Moderation is temporarily unavailable. Please retry in a moment.'
        });
      } else {
        setError({ kind: 'generic', text: err.message || 'Could not send message.' });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      aria-label="Live fan chat"
      className="rounded-xl border border-[#DCE4F2] bg-white shadow-surface flex flex-col overflow-hidden"
    >
      <div
        className="px-4 py-3 text-white flex items-center justify-between gap-2"
        style={{ background: 'linear-gradient(135deg, #FF329B, #E60073)' }}
      >
        <h2 className="text-sm font-display font-bold text-white flex items-center gap-1.5">
          <MessageSquare className="w-4 h-4 text-white" aria-hidden="true" />
          Fan Chat
        </h2>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-semibold text-white">
          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
          Moderated
        </span>
      </div>

      <div className="p-4 flex flex-col">

      {/* Scrollable internal feed */}
      <div ref={feedRef} className="my-3 space-y-2.5 h-64 overflow-y-auto scrollbar-thin pr-1">
        {loading ? (
          <div className="space-y-2" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 rounded-lg bg-arena-800/70 animate-pulse" />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 gap-2">
            <MediaImage
              src="/images/illustrations/empty-chat.svg"
              alt="Empty fan chat"
              width={120}
              height={96}
              className="w-24 h-20 rounded-lg"
            />
            <p className="text-xs text-slate-400">
              No messages yet. Say hello and react to the live action!
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className="flex items-start gap-2.5 rounded-xl bg-arena-900/65 border border-arena-700/60 px-3 py-2 text-xs animate-ball-in"
            >
              <UserAvatar name={m.userName} size="sm" className="mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ivory truncate">
                    {m.userName}
                    {m.role === 'admin' ? (
                      <span className="ml-1.5 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        Admin
                      </span>
                    ) : null}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">
                    {formatTimeShort(m.createdAt)}
                  </span>
                </div>
                <p className="text-slate-700 mt-0.5 break-words leading-relaxed">{m.text}</p>
              </div>
            </div>
          ))
        )}
      </div>

      {error ? (
        <p
          role="alert"
          className={`mb-2.5 text-[11px] rounded-lg px-3 py-2 border flex items-start gap-2 ${
            error.kind === 'rate' || error.kind === 'unavailable'
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-red-50 border-red-300 text-red-700'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error.text}</span>
        </p>
      ) : null}

      {user ? (
        <form onSubmit={handleSend} className="space-y-1.5">
          <div className="flex gap-2">
            <label htmlFor="fan-chat-input" className="sr-only">
              Write a fan chat message
            </label>
            <input
              id="fan-chat-input"
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Share your reaction…"
              maxLength={500}
              className="flex-1 min-w-0 rounded-xl bg-arena-950 border border-arena-700 px-3 py-2 text-xs text-ivory placeholder:text-slate-500 focus:border-brand focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Send chat message"
              style={{ background: 'linear-gradient(135deg, #FF329B, #E60073)' }}
              className="px-3.5 py-2 rounded-xl text-white hover:brightness-110 disabled:opacity-40 transition shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-500 px-0.5">
            <span>Limit: 5 msgs / 10s</span>
            <span className="font-mono tabular-nums">{text.length}/500</span>
          </div>
        </form>
      ) : (
        <p className="text-xs text-slate-400 text-center py-2.5 border-t border-arena-700/70">
          <Link to="/login" className="text-brand font-bold hover:underline">
            Log in
          </Link>{' '}
          to join the live fan chat.
        </p>
      )}
      </div>
    </section>
  );
}
