import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatTimeShort } from '../utils/format.js';

export function FanChatPanel({ matchId, messages = [], loading = false, bare = false }) {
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
      className={
        bare
          ? 'flex flex-col h-[480px]'
          : 'rounded-xl border border-slate-200 bg-white shadow-card flex flex-col h-[480px] overflow-hidden'
      }
    >
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-brand-500" aria-hidden="true" />
          Live Fan Chat
        </h2>
        <span className="text-[10px] font-medium text-slate-500">AI Moderated • 5/10s</span>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-2.5 space-y-2 scrollbar-thin" aria-live="polite">
        {loading ? (
          <div className="space-y-2" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : messages.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-10">
            No messages yet. Kick off the match chat!
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span
                  className={`font-bold truncate ${
                    msg.role === 'admin' ? 'text-amber-700' : 'text-brand-700'
                  }`}
                >
                  {msg.userName}
                  {msg.role === 'admin' ? ' (Admin)' : ''}
                </span>
                <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                  {formatTimeShort(msg.createdAt)}
                </span>
              </div>
              <p className="text-xs text-slate-800 mt-0.5 break-words leading-relaxed">
                {msg.text}
              </p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-3 border-t border-slate-200 bg-white">
        {error ? (
          <p
            role="alert"
            className="mb-2 text-[11px] flex items-start gap-1.5 rounded-md px-2.5 py-1.5 bg-wicket-50 border border-wicket-100 text-wicket-600 font-medium"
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
                placeholder="Write a comment..."
                className="flex-1 min-w-0 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-brand-500"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                aria-label="Send chat message"
                className="px-3 py-2 rounded-lg bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-40 transition shrink-0"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
              <span>{sending ? 'Moderating & sending...' : 'EN, HI, Hinglish & TE moderated'}</span>
              <span className={`font-mono tabular-nums ${text.length >= 450 ? 'text-amber-600 font-semibold' : ''}`}>
                {text.length}/500
              </span>
            </div>
          </form>
        ) : (
          <p className="text-xs text-slate-500 text-center py-1">
            <Link to="/login" className="text-brand-600 font-bold hover:underline">
              Log in
            </Link>{' '}
            to join the live fan chat.
          </p>
        )}
      </div>
    </section>
  );
}
