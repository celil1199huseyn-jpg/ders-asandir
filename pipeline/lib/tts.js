// Free AI voice. Primary: Microsoft Edge neural TTS via msedge-tts (no key,
// best quality, unofficial endpoint). Backup: Cloudflare MeloTTS on the
// same free Workers AI account, so an Edge outage (the 2026-10-12 403
// incident paused channel1 for a week) no longer stops publishing.
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import { spawn } from 'child_process';
import path from 'path';
import { melotts, cloudflareConfigured } from './cloudflare.js';
import { ffmpeg } from './ffmpeg.js';
import { MOCK } from './llm.js';
import { fetchGemini, geminiConfigured, geminiKeysExhausted } from './gemini-keys.js';

const DEFAULT_VOICE = 'en-US-AndrewMultilingualNeural';
const DEFAULT_RATE = '-5%';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function edgeOnce(text, voice, rate) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text, { rate });
  const chunks = [];
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('edge tts timed out')), 60_000);
    audioStream.on('data', (c) => chunks.push(c));
    audioStream.on('end', () => { clearTimeout(timer); resolve(); });
    audioStream.on('error', (e) => { clearTimeout(timer); reject(e); });
  });
  tts.close?.();
  const buf = Buffer.concat(chunks);
  if (buf.length < 1000) throw new Error('edge tts returned empty audio');
  return buf;
}

let edgeDown = false;

// Gemini TTS (free AI Studio key) - backup voice when Edge is rate-limited.
const GEMINI_TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const GEMINI_TTS_VOICE = process.env.GEMINI_TTS_VOICE || 'Charon';
async function geminiTts(text, outPath) {
  const res = await fetchGemini(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_TTS_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Say in a confident, natural, engaging narrator voice: ${text}` }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: GEMINI_TTS_VOICE } } } }
    }),
    signal: AbortSignal.timeout(120_000)
  });
  if (!res.ok) throw new Error(`gemini tts ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
  const data = await res.json();
  const b64 = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData?.data;
  if (!b64) throw new Error('gemini tts returned no audio');
  const raw = `${outPath}.pcm`;
  await writeFile(raw, Buffer.from(b64, 'base64'));
  await ffmpeg(['-f', 's16le', '-ar', '24000', '-ac', '1', '-i', raw, '-c:a', 'libmp3lame', '-b:a', '96k', outPath]);
}
let geminiTtsDown = false;

// Piper: open-source offline TTS (github.com/rhasspy/piper). Runs on the
// laptop's CPU, no internet, no quota - the voice that never runs out.
const PIPER_BIN = process.env.PIPER_BIN || path.resolve('..', 'tools', 'piper', 'piper.exe');
const PIPER_MODEL = process.env.PIPER_MODEL || path.resolve('..', 'tools', 'piper-voices', 'en_US-ryan-high.onnx');
export function piperAvailable() {
  return existsSync(PIPER_BIN) && existsSync(PIPER_MODEL);
}
function piperTts(text, outPath) {
  return new Promise((resolve, reject) => {
    const wav = `${outPath}.wav`;
    const p = spawn(PIPER_BIN, ['--model', PIPER_MODEL, '--output_file', wav, '--length_scale', '0.95'], { cwd: path.dirname(PIPER_BIN) });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', reject);
    p.on('close', async (code) => {
      if (code !== 0 || !existsSync(wav)) return reject(new Error(`piper exited ${code}: ${err.slice(-300)}`));
      try {
        await ffmpeg(['-i', wav, '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', outPath]);
        resolve();
      } catch (e) { reject(e); }
    });
    p.stdin.end(text.replace(/\s+/g, ' '), 'utf8');
  });
}

// Writes speech for `text` to outPath (mp3). Returns the provider used.
export async function synthesize(text, outPath, { voice = DEFAULT_VOICE, rate = DEFAULT_RATE } = {}) {
  if (MOCK) {
    // ~2.6 spoken words/sec, as a quiet tone so timing is realistic offline.
    const seconds = Math.max(1.5, text.split(/\s+/).length / 2.6);
    await ffmpeg(['-f', 'lavfi', '-i', `sine=frequency=220:duration=${seconds.toFixed(2)}`,
      '-af', 'volume=0.05', '-c:a', 'libmp3lame', '-b:a', '64k', outPath]);
    return 'mock';
  }

  const errors = [];
  if (!edgeDown) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await writeFile(outPath, await edgeOnce(text, voice, rate));
        return 'edge';
      } catch (error) {
        errors.push(`edge: ${error.message}`);
        // 429 = rate limited: back off longer
        await sleep(3000 * (attempt + 1));
      }
    }
    edgeDown = true; // don't spend 3 retries on every remaining scene
    console.warn(`[tts] Edge TTS failing (${errors.at(-1)}) - switching to offline Piper`);
  }

  if (String(voice).startsWith('en') && piperAvailable()) {
    try {
      await piperTts(text, outPath);
      return 'piper';
    } catch (error) {
      errors.push(`piper: ${error.message}`);
    }
  }

  if (geminiConfigured() && process.env.LESSON_TTS !== 'edge' && !geminiTtsDown) {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (geminiKeysExhausted()) { geminiTtsDown = true; break; }
      try {
        await geminiTts(text, outPath);
        return 'gemini-tts';
      } catch (error) {
        errors.push(`gemini-tts: ${error.message}`);
        if (geminiKeysExhausted()) { geminiTtsDown = true; break; }
        await sleep((/429/.test(error.message) ? 20000 : 3000) * (attempt + 1));
      }
    }
    geminiTtsDown = true;
  }

  if (cloudflareConfigured() && process.env.USE_MELOTTS === '1') {
    try {
      const raw = await melotts(text);
      const tmp = `${outPath}.raw`;
      await writeFile(tmp, raw);
      await ffmpeg(['-i', tmp, '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', outPath]);
      return 'melotts';
    } catch (error) {
      errors.push(`melotts: ${error.message}`);
    }
  }
  throw new Error(`[tts] all voices failed:\n${errors.join('\n')}`);
}
