import { describe, it, expect } from 'vitest';
import { getEnv } from '../src/config/env.js';
import { createGeminiProvider } from '../src/ai/geminiProvider.js';

const env = getEnv();
const hasRealKey = Boolean(env.geminiApiKey && !env.geminiApiKey.startsWith('your-'));

/**
 * Separate live-provider integration test.
 * Skipped automatically when GEMINI_API_KEY is not configured in the environment.
 */
describe.skipIf(!hasRealKey)('Live Google Gemini Provider Integration', () => {
  it('generates a grounded single-line response from real Gemini API', async () => {
    const provider = createGeminiProvider({
      apiKey: env.geminiApiKey,
      model: env.geminiModel,
      timeoutMs: env.aiTimeoutMs,
      maxRetries: 1
    });

    const text = await provider.generateText({
      systemInstruction: 'Reply with a single short sentence only using the provided data.',
      prompt: 'Batter R. Sharma scored 4 runs off bowler M. Starc. Score is 4/0.',
      temperature: 0.2,
      maxOutputTokens: 50
    });

    expect(typeof text).toBe('string');
    expect(text.length).toBeGreaterThan(5);
  });
});
