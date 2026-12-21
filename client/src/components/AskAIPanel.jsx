import React, { useState } from 'react';
import { Mic, MicOff, Send, Sparkles } from 'lucide-react';
import { api } from '../api/client.js';

const SUGGESTIONS = [
  'Who is the top scorer?',
  'Who has taken the most wickets?',
  'What is the current run rate?',
  'What happened on the last ball?'
];

export function AskAIPanel({ matchId, bare = false }) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(null);

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  async function submitQuestion(qText) {
    const trimmed = String(qText || '').trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.askMatch(matchId, trimmed);
      setHistory((prev) => [
        { id: Date.now(), question: trimmed, answer: res.answer, source: res.source },
        ...prev.slice(0, 5)
      ]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Unable to answer right now.');
    } finally {
      setLoading(false);
    }
  }

  function handleVoice() {
    if (!SpeechRecognition) return;
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || '';
      if (spoken) {
        setQuestion(spoken);
        submitQuestion(spoken);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  }

  return (
    <section
      aria-label="Ask the match AI analyst"
      className={bare ? 'p-4' : 'rounded-xl border border-slate-200 bg-white shadow-card p-4'}
    >
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-brand-500" aria-hidden="true" />
          Ask the Match
        </h2>
        <span className="text-[10px] font-semibold text-brand-700 bg-brand-50 px-2 py-0.5 rounded">
          Grounded AI
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => submitQuestion(s)}
            className="text-[11px] px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:border-brand-500 hover:text-brand-700 hover:bg-emerald-50 transition"
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(question);
        }}
        className="flex items-center gap-2"
      >
        <label htmlFor="ask-ai-input" className="sr-only">
          Ask a question about the match
        </label>
        <input
          id="ask-ai-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, batters, extras..."
          maxLength={400}
          className="flex-1 min-w-0 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-brand-500"
        />
        {SpeechRecognition ? (
          <button
            type="button"
            onClick={handleVoice}
            aria-label={listening ? 'Listening...' : 'Ask using voice'}
            title="Voice Ask the Match"
            className={`p-2 rounded-lg border transition shrink-0 ${
              listening
                ? 'border-wicket-500 bg-wicket-50 text-wicket-600 animate-pulse'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-brand-700 hover:border-brand-500'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        ) : null}
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Submit question"
          className="px-3 py-2 rounded-lg bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-40 transition shrink-0"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-2 text-xs text-wicket-600 font-medium">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-3 text-xs text-brand-700 font-medium animate-pulse">
          Checking verified match stats...
        </p>
      ) : null}

      {history.length > 0 ? (
        <div className="mt-3 space-y-2 max-h-64 overflow-y-auto scrollbar-thin pr-1">
          {history.map((item) => (
            <div
              key={item.id}
              className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs"
            >
              <p className="font-bold text-slate-900">{item.question}</p>
              <p className="text-slate-700 mt-1 leading-relaxed">{item.answer}</p>
              <span className="inline-block mt-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Source: {item.source}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
