/**
 * Google Gemini REST provider with strict timeout and AbortController.
 * Never exposes keys to clients; called strictly server-side.
 */
export function createGeminiProvider({ apiKey, model = 'gemini-2.5-flash', timeoutMs = 6000 }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  async function generateText({ systemInstruction, prompt, temperature = 0.2, maxOutputTokens = 200 }) {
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`);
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

  return {
    name: 'gemini',
    model,
    enabled: Boolean(apiKey),
    generateText
  };
}
