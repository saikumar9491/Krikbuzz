import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatTimeShort } from '../utils/format.js';

export function FanChatPanel({ matchId, messages = [], loading = false }) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (typeof bottomRef.current?.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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
          text: 'Slow down! Limit is 5 messages per 10 seconds.'
        });
      } else if (err.status === 503) {
        setError({
          kind: 'unavailable',
          text: 'Moderation is temporarily unavailable. Please retry in a moment.'
        });
      } else {
        setError({ kind: 'err', text: err.message || 'Failed to send message.' });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      aria-label="Live fan chat"
      className="rounded-2xl border border-pitch-800 bg-pitch-900 flex flex-col h-[420px]"
    >
      <div className="px-4 py-3 border-b border-pitch-800 flex items-center justify-between">
        <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
          <MessageSquare className="w-4 h-4 text-turf-400" aria-hidden="true" />
          Fan Chat
        </h2>
        <span className="text-[10px] text-slate-400">Moderated • 5/10s</span>
      </div>

      <div
        className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2 scrollbar-thin"
        aria-live="polite"
      >
        {loading ? (
          <div className="space-y-2" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 rounded-lg bg-pitch-800 animate-pulse" />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8">
            No messages yet. Kick off the match chat!
          </p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="rounded-xl bg-pitch-950/70 border border-pitch-800/80 px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span
                  className={`font-semibold truncate ${
                    msg.role === 'admin' ? 'text-boundary-400' : 'text-turf-400'
                  }`}
                >
                  {msg.userName}
                  {msg.role === 'admin' ? ' (Admin)' : ''}
                </span>
                <span className="text-[10px] text-slate-500 shrink-0 font-mono">
                  {formatTimeShort(msg.createdAt)}
                </span>
              </div>
              <p className="text-xs text-slate-200 mt-0.5 break-words">{msg.text}</p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-3 border-t border-pitch-800 bg-pitch-950/40">
        {error ? (
          <p
            role="alert"
            className="mb-2 text-[11px] flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 bg-wicket-500/15 border border-wicket-500/35 text-wicket-300"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error.text}</span>
          </p>
        ) : null}

        {user ? (
          <form onSubmit={handleSend} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <label htmlFor="fan-chat-input" className="sr-only">
                Write a fan chat message
              </label>
              <input
                id="fan-chat-input"
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={500}
                placeholder="Cheer your team..."
                className="flex-1 min-w-0 rounded-xl bg-pitch-950 border border-pitch-700 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-turf-400"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                aria-label="Send chat message"
                className="px-3 py-2 rounded-xl bg-turf-500 text-pitch-950 hover:bg-turf-400 disabled:opacity-40 transition shrink-0"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-500 px-0.5">
              <span>{sending ? 'Moderating & sending...' : 'English, Hindi, Hinglish & Telugu moderated'}</span>
              <span className={`font-mono tabular-nums ${text.length >= 450 ? 'text-amber-300' : ''}`}>
                {text.length}/500
              </span>
            </div>
          </form>
        ) : (
          <p className="text-xs text-slate-400 text-center">
            <Link to="/login" className="text-turf-400 font-semibold hover:underline">
              Log in
            </Link>{' '}
            to join the live fan chat.
          </p>
        )}
      </div>
    </section>
  );
}
