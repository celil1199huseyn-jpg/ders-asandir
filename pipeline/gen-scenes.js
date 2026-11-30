// Free-form scene author: for EVERY video the AI designs a unique visual story and writes the animation code of each scene itself
// (no fixed templates). Every scene is compiled and executed in a test before rendering; errors go back to the AI to fix.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { completeJSON } from './lib/llm.js';
import * as M from '../src/kitmath.js';

const KIT_DOC = `The scene is a React component in an SVG with viewBox 0 0 100 178 (x 0..100 left->right, y 0..178 top->bottom = the whole vertical phone screen; the TOP 0-58 is reserved for the heading + caption, keep it empty). Ground is around y 150.
It receives {t, K}: t = seconds since the scene started (it is called every frame - make EVERYTHING a function of t), K = the drawing kit:
  K.Figure({x,y,size,pose,t,color,dir})  stick figure, (x,y)=FEET, size 12-20 (auto-enlarged: 16 = about a third of the screen), pose stand|walk|run|climb|push|cheer|sad|think|sit, color 'gold'|'white'|'gray'|'red'|hex
  K.Coin({x,y,r,label,opacity})  gold coin (label like "$5")      K.Txt({x,y,size,color,opacity},children)  big glowing text that always fits (size 6-12)
  K.Line({x1,y1,x2,y2,color,w,p})  line drawn p (0..1) of the way     K.glow(color)  CSS filter string for style={{filter:K.glow('#ffc83d')}}
  K.prog(t,a,b) -> 0..1 progress between seconds a and b      K.ease(p) / K.easeOut(p) smooth curves      K.lerp(a,b,p)
  K.pathAt([[x,y],...],p) -> [x,y] along a polyline          K.fmt(n,'$') -> "$1,825"       K.wave(t,speed,amp) -> sin motion
  K.COLORS = {gold:'#ffc83d', white, gray, red, green, blue}
You may also use any plain SVG: <rect>, <circle>, <path>, <polygon>, <line>, <text>, <g transform>, <defs><linearGradient>. Use strokeWidth 0.5-1, glow with style={{filter:K.glow(color)}}.`;

const EXAMPLE = `export default function Scene({ t, K }) {
  // idea: a coin drops into a jar every second and the savings counter grows
  const n = Math.min(5, Math.floor(t));            // coins already inside
  const fall = t - Math.floor(t);                  // 0..1 progress of the coin in the air
  const level = (n / 5) * 46;
  return (<g>
    <line x1="0" y1="150" x2="100" y2="150" stroke="#f2f4f8" strokeWidth="0.6" style={{filter:K.glow('#f2f4f8')}} />
    <rect x="30" y={148 - level} width="40" height={level} fill="#ffc83d" opacity="0.9" />
    <path d="M30 100 V148 Q30 150 33 150 H67 Q70 150 70 148 V100" fill="none" stroke="#fff" strokeWidth="0.7" style={{filter:K.glow('#fff')}} />
    {n < 5 ? <K.Coin x={50} y={70 + K.ease(fall) * (78 - level - 70 + 70 - 70) } r={4.5} label="$5" /> : null}
    <K.Figure x={14} y={150} size={16} pose={n < 5 ? 'stand' : 'cheer'} t={t} />
    <K.Txt x={50} y={88} size={10} color="gold">{K.fmt(n * 365 / 5 * 5, '$')}</K.Txt>
  </g>);
}`;

export async function authorStory({ topic, research, brief, feedback }) {
  return completeJSON(`You are the creative director of "Finance Secrets", an English YouTube Shorts channel. Topic: "${topic}".
${research ? `Real facts to use (do not invent other numbers):\n${research}\n` : ''}${brief ? `Owner's notes: ${brief}\n` : ''}${feedback ? `Owner's feedback on the last version (MUST apply): ${feedback}\n` : ''}
Design a 25-40 second motivational video with NO voice: a viewer must fully understand it from the moving pictures + short captions, with the sound off.
Plan 4-5 scenes that tell ONE story with ONE recurring gold stick-figure hero: hook (what is at stake) -> struggle / the smart habit shown as movement -> the result -> a memorable line.
Every scene gets its OWN unique visual metaphor for exactly this idea (invent it; do not fall back on the usual jar/stairs unless it truly fits). One cause-and-effect action per scene; the objects are big and fill the screen.
For each scene write "picture": a precise description of what is on screen and EXACTLY what moves when (with seconds), so a programmer can animate it.
Return JSON: {"seoTitle":"<=70 chars, curiosity, ends with #shorts","description":"2 sentences + 3 hashtags","tags":["..."],
 "scenes":[{"heading":"2-4 words, concrete","seconds":6,"picture":"...","captions":[{"text":"1-6 words","from":0.3,"to":3},{"text":"...","from":3,"to":5.8}]}]}`,
  { maxTokens: 5000, temperature: 0.9, mock: () => ({ scenes: [] }) });
}

// compile + run the scene at several times; return a list of problems (empty = ok)
export async function testScene(code) {
  const problems = [];
  if (!/export\s+default/.test(code)) return ['the file must contain `export default function Scene({ t, K }) {...}`'];
  let out;
  try {
    const { transform } = await import('esbuild');
    out = (await transform(code, { loader: 'jsx', format: 'cjs', jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment' })).code;
  } catch (e) { return [`syntax error: ${String(e.message).split('\n').slice(0, 3).join(' ')}`]; }
  let Scene;
  try { const mod = { exports: {} }; new Function('module', 'exports', 'React', 'require', out)(mod, mod.exports, React, () => ({})); Scene = mod.exports.default; }
  catch (e) { return [`could not load: ${e.message}`]; }
  const stub = () => null;
  const K = { ...M, Figure: stub, Coin: stub, Txt: stub, Line: stub, glow: () => 'none', glowOf: () => 'none' };
  let nonEmpty = 0;
  for (const t of [0, 0.4, 1.3, 2.7, 4.1, 5.5, 7.9]) {
    try { const html = renderToStaticMarkup(React.createElement('svg', null, React.createElement(Scene, { t, K }))); if (html.length > 40) nonEmpty++; }
    catch (e) { problems.push(`runtime error at t=${t}: ${String(e.message).slice(0, 160)}`); break; }
  }
  if (!problems.length && !nonEmpty) problems.push('the scene draws nothing');
  return problems;
}

export async function writeSceneCode(sc, story, idx, prevProblems = '', critique = '') {
  let problems = prevProblems; let code = '';
  for (let a = 0; a < 3; a++) {
    const r = await completeJSON(`Write the animation of ONE scene of a Short as a React component (JSX).
Video: "${story.topic}". Scene ${idx + 1} of ${story.scenes.length}: heading "${sc.heading}", length ${sc.seconds} s.
WHAT MUST BE SEEN (exactly this, with this timing): ${sc.picture}
Captions (drawn by the system, do not draw them): ${JSON.stringify(sc.captions)}
${KIT_DOC}
Rules: everything animates continuously from t=0 to t=${sc.seconds} (smooth, purposeful motion: objects travel, grow, fall, draw themselves; numbers count with K.fmt); big shapes (use the whole width 4-96 and a tall area 60-160); the gold hero figure (size 15-18) is the focus; nothing important in y<58; NO imports, NO external data, only the props t and K; a number on screen must equal the number in the captions.
${problems ? `YOUR PREVIOUS CODE FAILED: ${problems}\nPrevious code:\n${code}\n` : ''}${critique ? `A reviewer watched the rendered scene and said: ${critique}\nFix exactly this.\n` : ''}
Example of the required file shape (a different idea; copy the style of code, not the content):
${EXAMPLE}
Return JSON: {"code":"<the complete file text>"}`, { maxTokens: 4500, temperature: 0.6, mock: () => ({ code: '' }) });
    code = String(r.code || '').replace(/^```[a-z]*\n?|```$/g, '').trim();
    const p = await testScene(code);
    if (!p.length) return code;
    problems = p.join(' | ');
  }
  return null;
}

// write the generated scenes where Remotion bundles them from
export async function installScenes(remotionDir, codes) {
  const dir = path.join(remotionDir, 'src', 'gen'); await mkdir(dir, { recursive: true });
  await Promise.all(codes.map((c, i) => writeFile(path.join(dir, `s${i}.jsx`), `import React from 'react';\n${c}`)));
  await writeFile(path.join(dir, 'index.js'), `${codes.map((_, i) => `import S${i} from './s${i}.jsx';`).join('\n')}\nexport default [${codes.map((_, i) => `S${i}`).join(', ')}];\n`);
}
