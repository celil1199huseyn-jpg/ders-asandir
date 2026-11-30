import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchGemini, geminiConfigured, geminiKeysExhausted } from '../lib/gemini-keys.js';

test('Gemini quota errors rotate through three ordered key slots without logging key values', async () => {
  const envNames = ['GEMINI_API_KEY', 'GEMINI_API_KEY_2', 'GEMINI_API_KEY_3'];
  const saved = Object.fromEntries(envNames.map((name) => [name, process.env[name]]));
  const savedFetch = globalThis.fetch;
  const savedWarn = console.warn;
  const calls = [];
  const warnings = [];
  Object.assign(process.env, {
    GEMINI_API_KEY: 'test-secret-one',
    GEMINI_API_KEY_2: 'test-secret-two',
    GEMINI_API_KEY_3: 'test-secret-three'
  });
  globalThis.fetch = async (_url, init) => {
    const key = new Headers(init.headers).get('x-goog-api-key');
    calls.push(key);
    if (key !== 'test-secret-three') return new Response('quota exhausted', { status: 429 });
    return new Response('ok', { status: 200 });
  };
  console.warn = (message) => warnings.push(String(message));
  try {
    assert.equal(geminiConfigured(), true);
    const response = await fetchGemini('https://example.invalid/generate', { method: 'POST' });
    assert.equal(response.status, 200);
    assert.deepEqual(calls, ['test-secret-one', 'test-secret-two', 'test-secret-three']);
    assert.equal(warnings.some((message) => /test-secret/.test(message)), false);

    globalThis.fetch = async () => new Response('quota exhausted', { status: 429 });
    const exhaustedResponse = await fetchGemini('https://example.invalid/generate', { method: 'POST' });
    assert.equal(exhaustedResponse.status, 429);
    assert.equal(geminiKeysExhausted(), true);
    await assert.rejects(fetchGemini('https://example.invalid/generate', { method: 'POST' }), /quota-exhausted/);
  } finally {
    globalThis.fetch = savedFetch;
    console.warn = savedWarn;
    for (const name of envNames) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  }
});
