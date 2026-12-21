import { describe, it, expect, vi, afterEach } from 'vitest';
import { createGeminiProvider } from '../src/ai/geminiProvider.js';
import { createCommentaryService } from '../src/ai/commentaryService.js';

describe('AI Sustainability, Header Auth & Quota/Retry Safety', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends GEMINI_API_KEY via x-goog-api-key header (never query string) and retries 429', async () => {
    const fakeKey = 'test-fake-gemini-key-never-real-12345';
    const seenCalls = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, opts) => {
        seenCalls.push({ url, headers: opts.headers });
        if (seenCalls.length === 1) {
          return {
            ok: false,
            status: 429,
            text: async () => 'Resource exhausted'
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: 'Clean factual commentary.' }] } }]
          })
        };
      })
    );

    const provider = createGeminiProvider({
      apiKey: fakeKey,
      model: 'gemini-2.5-flash',
      timeoutMs: 2000,
      maxRetries: 2
    });

    const result = await provider.generateText({ prompt: 'ball facts' });
    expect(result).toBe('Clean factual commentary.');
    expect(seenCalls).toHaveLength(2);
    expect(seenCalls[0].url).not.toContain(fakeKey);
    expect(seenCalls[0].url).not.toContain('key=');
    expect(seenCalls[0].headers['x-goog-api-key']).toBe(fakeKey);
  });

  it('never leaks API key when quota exhaustion exceeds maxRetries', async () => {
    const fakeKey = 'test-fake-gemini-key-quota-99999';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 429,
        text: async () => 'Quota exceeded'
      }))
    );

    const provider = createGeminiProvider({
      apiKey: fakeKey,
      model: 'gemini-2.5-flash',
      timeoutMs: 2000,
      maxRetries: 1
    });

    let errMsg = '';
    try {
      await provider.generateText({ prompt: 'ball facts' });
    } catch (err) {
      errMsg = String(err?.message || '');
    }
    expect(errMsg).toContain('429');
    expect(errMsg).not.toContain(fakeKey);
  });

  it('caps commentary jobs per minute and reserves final slots for wickets/boundaries', () => {
    const mockAi = { name: 'mock', enabled: true, generateText: async () => 'Valid line.' };
    const svc = createCommentaryService({
      aiProvider: mockAi,
      enabled: true,
      maxPerMinute: 4,
      maxRetries: 0
    });

    // Limit is 4, so routine balls get at most 2 slots (reserving 2 for high-impact events)
    expect(svc.enqueueBallCommentary('demo', { seq: 1, runsOffBat: 0, isWicket: false })).toBe(true);
    expect(svc.enqueueBallCommentary('demo', { seq: 2, runsOffBat: 1, isWicket: false })).toBe(true);
    expect(svc.enqueueBallCommentary('demo', { seq: 3, runsOffBat: 0, isWicket: false })).toBe(false);

    // High-impact boundary & wicket still get the reserved slots!
    expect(svc.enqueueBallCommentary('demo', { seq: 4, runsOffBat: 4, isWicket: false })).toBe(true);
    expect(svc.enqueueBallCommentary('demo', { seq: 5, runsOffBat: 0, isWicket: true })).toBe(true);
    // Budget completely exhausted -> falls back cleanly
    expect(svc.enqueueBallCommentary('demo', { seq: 6, runsOffBat: 6, isWicket: false })).toBe(false);
  });
});
