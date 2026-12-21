import { createGeminiProvider } from './geminiProvider.js';

/**
 * Configurable server-side AI provider abstraction.
 * Returns a disabled provider when keys are omitted or AI_PROVIDER=none so the
 * rest of the system stays deterministic and operational.
 */
export function createAIProvider(env) {
  if (env.aiProvider === 'gemini' && env.geminiApiKey && !env.geminiApiKey.startsWith('your-')) {
    return createGeminiProvider({
      apiKey: env.geminiApiKey,
      model: env.geminiModel,
      timeoutMs: env.aiTimeoutMs,
      maxRetries: env.aiMaxRetries ?? 2
    });
  }

  return {
    name: 'none',
    model: null,
    enabled: false,
    generateText: async () => {
      throw new Error('AI provider is not configured');
    }
  };
}
