// Ordered Gemini API-key failover. Values stay in ignored .env / Actions secrets;
// logs identify slot numbers only and never print key material.
const NAMES = ['GEMINI_API_KEY', 'GEMINI_API_KEY_2', 'GEMINI_API_KEY_3'];
const exhausted = new Set();
let active = 0;

export function geminiKeys() {
  return NAMES.map((name, index) => ({ name, index, value: String(process.env[name] || '').trim() }))
    .filter((x) => x.value);
}

export function geminiConfigured() { return geminiKeys().length > 0; }
export function geminiKeysExhausted() {
  const keys = geminiKeys();
  return keys.length > 0 && keys.every((key) => exhausted.has(key.name));
}

const quotaFailure = (status, body) => status === 429 ||
  (status === 403 && /quota|resource[_ ]exhausted|rate.?limit/i.test(body));

export async function fetchGemini(url, init = {}) {
  const keys = geminiKeys();
  if (!keys.length) throw new Error('No Gemini API key is configured.');
  const ordered = keys.filter((key) => !exhausted.has(key.name));
  if (!ordered.length) throw new Error('All configured Gemini API key slots are quota-exhausted for this run.');
  const start = ordered.findIndex((key) => key.index >= active);
  const rotated = start > 0 ? [...ordered.slice(start), ...ordered.slice(0, start)] : ordered;
  let lastResponse;
  for (const key of rotated) {
    const headers = new Headers(init.headers || {});
    headers.set('x-goog-api-key', key.value);
    const response = await fetch(url, { ...init, headers });
    if (response.ok) { active = key.index; return response; }
    const body = await response.clone().text().catch(() => '');
    lastResponse = response;
    if (!quotaFailure(response.status, body)) return response;
    exhausted.add(key.name);
    console.warn(`[gemini] key slot ${key.index + 1} reached a rate/quota limit; trying the next configured slot.`);
  }
  return lastResponse;
}
