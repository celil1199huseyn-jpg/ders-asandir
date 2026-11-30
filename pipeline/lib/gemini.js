// Google Gemini (AI Studio free tier) - JSON text generation.
// Used first when GEMINI_API_KEY is set; models are tried in order.
// GEMINI_MODEL / GEMINI_FALLBACK_MODEL override the defaults.
// Free-tier daily limits differ a lot per model: Flash-Lite allows far more
// requests/day than Flash, so it goes first. Unknown names (404) are skipped.
export const GEMINI_MODELS = (process.env.GEMINI_MODELS ||
  'gemini-3.1-flash-lite,gemini-3.1-flash-lite-preview,gemini-2.5-flash-lite,gemini-3-flash,gemini-2.5-flash')
  .split(',').map((m) => m.trim()).filter(Boolean);
const dead = new Set(); // models that 404'd or ran out of quota this process

export function geminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

async function callModel(model, system, prompt, { maxTokens, temperature, json }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        // 2.5-class models spend output tokens on thinking; leave room.
        maxOutputTokens: Math.max(maxTokens * 4, 4096),
        ...(json ? { responseMimeType: 'application/json' } : {})
      }
    }),
    signal: AbortSignal.timeout(180_000)
  });
  if (!res.ok) {
    const body = (await res.text().catch(() => '')).slice(0, 300);
    const err = new Error(`[gemini] ${model} ${res.status} ${body}`);
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
  if (!text) throw new Error(`[gemini] ${model} returned no text (finish: ${data.candidates?.[0]?.finishReason || 'unknown'})`);
  return text;
}

export async function geminiComplete(system, prompt, { maxTokens = 1500, temperature = 0.8, json = true } = {}) {
  const errors = [];
  for (const model of GEMINI_MODELS) {
    if (dead.has(model)) continue;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await callModel(model, system, prompt, { maxTokens, temperature, json });
      } catch (error) {
        errors.push(error.message.slice(0, 200));
        const quota = error.status === 429 && /quota|exhaust/i.test(error.message);
        if (error.status === 404 || error.status === 400 || quota) { dead.add(model); break; }
        await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
      }
    }
  }
  throw new Error(`[gemini] all models failed:\n${errors.slice(-4).join('\n')}`);
}

// Raw generateContent with the same model chain (research grounding, images).
export async function geminiRaw(body, { timeout = 120_000 } = {}) {
  const errors = [];
  for (const model of GEMINI_MODELS) {
    if (dead.has(model)) continue;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(body), signal: AbortSignal.timeout(timeout)
    }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
    if (res.ok) return res.json();
    const msg = (await res.text().catch(() => '')).slice(0, 200);
    errors.push(`${model} ${res.status} ${msg}`);
    if (res.status === 404 || res.status === 400 || (res.status === 429 && /quota|exhaust/i.test(msg))) dead.add(model);
  }
  throw new Error(`[gemini] ${errors.slice(-3).join(' | ')}`);
}
