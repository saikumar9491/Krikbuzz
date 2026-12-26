import React, { useState } from 'react';
import { Mic, MicOff, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '../api/client.js';
import { MediaImage } from './CricketAssets.jsx';

const SUGGESTIONS = [
  'Who is the top scorer?',
  'Who has taken the most wickets?',
  'What is the current run rate?',
  'What happened on the last ball?',
  'Which over produced the most runs?'
];

export function AskAIPanel({ matchId }) {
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
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          question: trimmed,
          answer: res.answer,
          source: res.source
        },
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
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    setError(null);

    rec.onresult = (event) => {
      const transcript = String(event.results?.[0]?.[0]?.transcript || '').trim();
      if (transcript) {
        setQuestion(transcript);
        if (transcript.split(/\s+/).length >= 3) {
          submitQuestion(transcript);
        }
      }
    };
    rec.onerror = () => {
      setError('Voice input failed. Please type your question.');
      setListening(false);
    };
    rec.onend = () => setListening(false);
    rec.start();
  }

  return (
    <section
      aria-label="Ask the match AI analyst"
      className="rounded-xl border border-[#DCE4F2] bg-white p-4 shadow-surface"
    >
      <div className="relative rounded-xl overflow-hidden border border-purple-200 mb-3">
        <MediaImage
          src="/images/stadiums/wankhede-panorama.webp"
          alt="Wankhede Stadium matchday overview"
          width={1280}
          height={960}
          className="w-full h-24 object-cover opacity-35"
        />
        <div
          className="absolute inset-0 flex items-center px-3.5"
          style={{ background: 'linear-gradient(135deg, rgba(181,23,232,0.92), rgba(101,23,201,0.88))' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#FFD600]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-display font-bold text-white leading-tight">
                Your Cricket AI Analyst
              </h2>
              <p className="text-[10px] text-purple-100 flex items-center gap-1 mt-0.5">
                <ShieldCheck className="w-3 h-3 text-[#FFD600]" aria-hidden="true" />
                Based on verified match data
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Suggested question chips */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => submitQuestion(s)}
            className="text-[11px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 text-slate-700 transition disabled:opacity-50"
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
        className="flex gap-2"
      >
        <label htmlFor="ask-ai-input" className="sr-only">
          Ask a question about the match
        </label>
        <input
          id="ask-ai-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, batters, overs…"
          maxLength={400}
          className="flex-1 min-w-0 rounded-xl bg-arena-950 border border-arena-700 px-3 py-2 text-xs text-ivory placeholder:text-slate-500 focus:border-boundary focus:outline-none"
        />
        {SpeechRecognition ? (
          <button
            type="button"
            onClick={handleVoice}
            aria-label={listening ? 'Listening…' : 'Ask using voice'}
            title="Voice Ask the Match"
            className={`p-2 rounded-xl border transition shrink-0 ${
              listening
                ? 'border-wicket bg-wicket/15 text-[#FF8591] animate-pulse'
                : 'border-arena-700 bg-arena-950 text-slate-300 hover:text-boundary-300 hover:border-boundary/50'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        ) : null}
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Submit question"
          style={{ background: 'linear-gradient(135deg, #B517E8, #6517C9)' }}
          className="px-3.5 py-2 rounded-xl text-white hover:brightness-110 disabled:opacity-40 transition shrink-0"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-2.5 text-xs text-red-700 font-medium">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="mt-3 rounded-xl bg-arena-950/70 border border-arena-700 p-3 space-y-2 animate-pulse">
          <div className="h-3 w-3/4 rounded bg-arena-800" />
          <div className="h-3 w-1/2 rounded bg-arena-800" />
        </div>
      ) : null}

      {history.length > 0 ? (
        <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto scrollbar-thin pr-1">
          {history.map((item) => {
            const isGemini = item.source === 'ai';
            return (
              <div
                key={item.id}
                className="rounded-xl bg-arena-950/80 border border-arena-700 p-3 text-xs animate-ball-in"
              >
                <p className="font-semibold text-slate-900">{item.question}</p>
                <p className="text-slate-700 mt-1.5 leading-relaxed">{item.answer}</p>
                <div className="mt-2 flex items-center justify-between text-[10px]">
                  <span
                    className={`px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider border ${
                      isGemini
                        ? 'bg-blue-50 border-blue-200 text-blue-700'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    }`}
                  >
                    Source: {item.source}
                  </span>
                  <span className="text-slate-500">
                    {isGemini ? 'Gemini · Grounded' : 'Verified DB Stats'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
