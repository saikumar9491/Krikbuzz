/**
 * Google Gemini REST provider with configurable timeout, AbortController,
 * and exponential backoff retries for transient failures (429 / 5xx / timeout).
 * Never exposes keys to clients; called strictly server-side.
 */
export function createGeminiProvider({
  apiKey,
  model = 'gemini-3.5-flash-lite',
  timeoutMs = 6000,
  maxRetries = 2
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  async function singleAttempt({ systemInstruction, prompt, temperature, maxOutputTokens }) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens
        }
      };

      if (systemInstruction) {
        body.systemInstruction = {
          parts: [{ text: systemInstruction }]
        };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Send key via header so it never appears in URLs, proxy logs, or network error strings
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        const err = new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`);
        err.status = res.status;
        err.retryable = res.status === 429 || res.status >= 500;
        throw err;
      }

      const data = await res.json();
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p) => p?.text || '')
          .join('')
          .trim() || '';

      if (!text) {
        throw new Error('Gemini returned an empty response');
      }

      return text;
    } finally {
      clearTimeout(timer);
    }
  }

  async function generateText({ systemInstruction, prompt, temperature = 0.2, maxOutputTokens = 200 }) {
    let lastError;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        return await singleAttempt({ systemInstruction, prompt, temperature, maxOutputTokens });
      } catch (err) {
        lastError = err;
        const isAbort = err?.name === 'AbortError';
        const retryable = isAbort || err?.retryable === true;
        if (!retryable || attempt >= maxRetries) {
          throw err;
        }
        const backoffMs = 250 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, backoffMs));
      }
    }
    throw lastError;
  }

  return {
    name: 'gemini',
    model,
    enabled: Boolean(apiKey),
    timeoutMs,
    maxRetries,
    generateText
  };
}
