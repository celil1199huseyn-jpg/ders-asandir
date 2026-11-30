// School lesson videos (Riyaziyyat / Fizika / Kimya, 5-11-ci siniflər) in Azerbaijani.
//   node src/lesson.js <Riyaziyyat|Fizika|Kimya>
// Topic order: config/curriculum.json, progress: data/lessons-progress.json.
// Gemini writes the lesson as structured scenes; EVERY calculation is checked
// in code before anything is rendered (and the on-screen math in Remotion is
// computed by code, not by AI). Voice: Edge az-AZ neural. Video: Remotion.
import 'dotenv/config';
import { writeLessonScene, installScenes, reviewScenes, selectThumbnail } from './gen-scenes.js';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile, rm, mkdtemp, copyFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { completeJSON } from './lib/llm.js';
import { synthesize } from './lib/tts.js';
import { ffmpeg, probeDuration, probeMedia } from './lib/ffmpeg.js';
import { teacherVoice } from './lib/teacherVoice.js';

const SUBJECT = process.argv[2] || process.env.LESSON_SUBJECT || 'Riyaziyyat';
const REMOTION_DIR = process.env.REMOTION_DIR || path.resolve('..', '..', 'remotion-video');
const VOICE = process.env.LESSON_VOICE || 'az-AZ-BabekNeural';
const CUR_FILE = path.resolve(process.env.LESSON_CURRICULUM || path.join('config', 'curriculum.json'));
const PROG_FILE = path.resolve(process.env.LESSON_PROGRESS_FILE || path.join('data', 'lessons-progress.json'));
const OUT_DIR = path.resolve(process.env.LESSON_OUT_DIR || path.join('out', 'lessons'));
const OUT_REL = path.relative(process.cwd(), OUT_DIR).replaceAll('\\', '/');
const envNum = (v) => (v === undefined || v === '' ? undefined : Number(v));
const TYPES = ['title', 'explain', 'formula', 'steps', 'factor', 'gcdlcm', 'numberline', 'fraction', 'chart', 'summary', 'molar', 'board', 'reaction'];
const VISUAL = ['board', 'reaction', 'factor', 'gcdlcm', 'numberline', 'fraction', 'chart', 'molar'];
const AR = { H: 1, He: 4, Li: 7, Be: 9, B: 11, C: 12, N: 14, O: 16, F: 19, Ne: 20, Na: 23, Mg: 24, Al: 27, Si: 28,
  P: 31, S: 32, Cl: 35.5, Ar: 40, K: 39, Ca: 40, Mn: 55, Fe: 56, Cu: 64, Zn: 65, Br: 80, Ag: 108, I: 127, Ba: 137, Pb: 207 };

const readJson = async (f, d) => (existsSync(f) ? JSON.parse(await readFile(f, 'utf8')) : d);

// ---------- safe arithmetic checker ----------
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
function evalExpr(expr) {
  const e = String(expr).replace(/×|·/g, '*').replace(/÷|:/g, '/').replace(/\^/g, '**').replace(/π/g, 'pi').replace(/\s+/g, '');
  if (!/^[0-9+\-*/().,%a-z]*$/i.test(e)) throw new Error(`invalid characters in "${expr}"`);
  if (e.includes(',') && !/(gcd|lcm|pow)\(/.test(e)) throw new Error(`use a dot for decimals in "${expr}"`);
  const words = e.match(/[a-z]+/gi) || [];
  for (const w of words) if (!['gcd', 'lcm', 'sqrt', 'abs', 'pow', 'round', 'pi'].includes(w)) throw new Error(`unknown name "${w}" in "${expr}"`);
  // eslint-disable-next-line no-new-func
  return Function('gcd', 'lcm', 'sqrt', 'abs', 'pow', 'round', 'pi', `"use strict"; return (${e});`)(gcd, lcm, Math.sqrt, Math.abs, Math.pow, Math.round, Math.PI);
}
function formulaParts(f) {
  const stack = [{}]; let i = 0;
  const add = (o, el, n) => { o[el] = (o[el] || 0) + n; };
  while (i < f.length) {
    if (f[i] === '(') { stack.push({}); i++; continue; }
    if (f[i] === ')') {
      const m = f.slice(i + 1).match(/^\d*/)[0]; const k = m ? Number(m) : 1;
      const top = stack.pop(); for (const [el, n] of Object.entries(top)) add(stack[stack.length - 1], el, n * k);
      i += 1 + m.length; continue;
    }
    const m = f.slice(i).match(/^([A-Z][a-z]?)(\d*)/);
    if (!m) throw new Error(`bad formula ${f}`);
    add(stack[stack.length - 1], m[1], m[2] ? Number(m[2]) : 1); i += m[0].length;
  }
  return stack[0];
}


// "12 + 8 = 20", "503 = 500 + 3", "64π : 4 = 16π", "7 ≠ 5 + 1": true/false when every side is plain arithmetic, null otherwise
function autoCheck(text) {
  const t = String(text).replace(/\[[\w-]+\]/g, ' ').replace(/\([^)]*[a-zəğıöşüç]{3,}[^)]*\)/gi, ' ').replace(/−/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(/½/g, '(1/2)');
  // a single given value ("v = 20 m/s", "m = 5 kq") is data, not a calculation
  if ((t.match(/\d+(?:[.,]\d+)?/g) || []).length === 1 && !/\d\s*[+\-*/×·:÷^]|[+\-*/×·:÷^]\s*\d/.test(t)) return true;
  const neq = /≠|!=/.test(t);
  // variables and units (S, sm², m/s, kq) are words: drop them, compare the numeric sides
  const parts = t.split(/≠|!=|=|≈/)
    .map((x) => x.trim().replace(/\s*[a-zA-Zəğıöşüç]+(\^\d)?(\/[a-zA-Zəğıöşüç]+(\^\d)?)?\s*$/i, '').trim()) // trailing unit: 6 sm, 5 m/s
    .filter((x) => /\d/.test(x) && !/[a-zA-Zəğıöşüç]/i.test(x)); // sides with letters (x + 5, Mr(H2O)) are not plain numbers
  if (parts.length < 2) return null;
  const vals = [];
  for (const p of parts) {
    const e = p.replace(/(\d)\s*π/g, '$1*π').replace(/(\d)\s*\(/g, '$1*(');
    if (!/^[\d\s+\-*/×·:÷^().,π]+$/.test(e) || /\d\s+\d/.test(e)) return null;
    try { vals.push(evalExpr(e.replace(/,/g, '.'))); } catch { return null; }
  }
  const approx = /≈/.test(t);
  const same = (a, b) => Math.abs(a - b) <= (approx ? Math.max(0.006 * Math.abs(b), 0.006) : 1e-9 * Math.max(1, Math.abs(a)));
  return neq ? !same(vals[0], vals[1]) : vals.every((v) => same(v, vals[vals.length - 1]));
}

// Every scene speaks in sentences: say[k] is spoken while element k appears (board step k, bullet k, step k...).
// Older/short answers that only have "narration" are split into sentences.
function normalizeSay(s) {
  if (!s || typeof s !== 'object') return;
  if (Array.isArray(s.say)) s.say = s.say.map((x) => String(x || '').trim()).filter(Boolean);
  if (!Array.isArray(s.say) || !s.say.length) {
    const t = String(s.narration || '').trim();
    s.say = t ? (t.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [t]).map((x) => x.trim()).filter(Boolean) : [];
  }
  s.narration = s.say.join(' ');
  if (s.type === 'board' && s.say.length) { // a step can only start on a sentence
    const last = s.say.length - 1;
    for (const x of [...(s.shapes || []), ...(s.lines || [])]) if (x && Number(x.step) > last) x.step = last;
  }
}

function validate(lesson, minScenes = 12) {
  const errors = [];
  const scenes = lesson.scenes;
  for (const s of scenes || []) normalizeSay(s);
  // a title card only needs to be read out: give it a narration if the model left it short
  for (const s of scenes || []) {
    if (s?.type === 'title' && (!s.narration || s.narration.split(/\s+/).length < 5)) { s.narration = [s.title, s.subtitle].filter(Boolean).join('. ') + '.'; s.say = [s.narration]; }
  }
  if (!Array.isArray(scenes) || scenes.length < minScenes) errors.push(`need at least ${minScenes} scenes`);
  if (minScenes >= 5 && Array.isArray(scenes)) {
    const vis = scenes.filter((x) => VISUAL.includes(x?.type)).length;
    if (vis < Math.ceil(scenes.length * 0.35)) errors.push(`too few animated scenes (${vis}/${scenes.length}): at least 35% must be board/reaction/factor/fraction/numberline/chart/molar`);
  }
  (scenes || []).forEach((s, i) => {
    const at = `scene ${i} (${s.type})`;
    if (!TYPES.includes(s.type)) errors.push(`${at}: unknown type`);
    if (s.type !== 'title' && (!s.narration || s.narration.split(/\s+/).length < 5)) errors.push(`${at}: narration missing/too short`);
    const int = (v, lo, hi) => Number.isInteger(Number(v)) && Number(v) >= lo && Number(v) <= hi;
    if (s.type === 'gcdlcm' && !(int(s.a, 2, 1000) && int(s.b, 2, 1000))) errors.push(`${at}: a,b must be integers 2..1000`);
    if (s.type === 'factor' && !int(s.n, 2, 100000)) errors.push(`${at}: n must be an integer 2..100000`);
    if (s.type === 'fraction' && !(int(s.num, 0, 24) && int(s.den, 1, 24))) errors.push(`${at}: num 0..24, den 1..24 integers`);
    if (s.type === 'molar') {
      try { const p = formulaParts(String(s.formula)); for (const el of Object.keys(p)) if (!(el in AR)) errors.push(`${at}: element ${el} not in table`); }
      catch (e) { errors.push(`${at}: ${e.message}`); }
    }
    if (s.type === 'chart' && !((s.values || []).every((v) => Number.isFinite(Number(v))))) errors.push(`${at}: values must be numbers`);
    for (const c of s.checks || []) {
      try {
        const got = evalExpr(c.expr);
        if (!(Math.abs(got - Number(c.equals)) < 1e-9 * Math.max(1, Math.abs(got)))) errors.push(`${at}: ${c.expr} = ${got}, not ${c.equals}`);
      } catch (e) { errors.push(`${at}: ${e.message}`); }
    }
    if (s.type === 'steps' && !(s.checks || []).length) errors.push(`${at}: steps scene needs "checks" for every calculation`);
    if (s.type === 'board' && Array.isArray(s.say)) {
      // what the teacher says must match the screen: every number spoken must be visible in this scene
      const screen = JSON.stringify([s.lines, s.shapes, s.heading]).replace(/\s+/g, '');
      const said = (s.say.join(' ').match(/\d+(?:[.,]\d+)?(?!\s*-?\s*(?:c[iıuü]|ci|cı|cu|cü)\b)/g) || []).filter((n) => !/^(0|1)$/.test(n));
      const missing = [...new Set(said)].filter((n) => !screen.includes(n.replace(',', '.')) && !screen.includes(n));
      if (missing.length) errors.push(`${at}: the teacher says ${missing.join(', ')} but it is not on the board - show it in a line/label or don't say it`);
    }
    if (s.type === 'board') {
      if (Array.isArray(s.shapes)) s.shapes = s.shapes.filter((x) => x && typeof x === 'object' && x.kind); // drop empty/garbled shapes
      if (Array.isArray(s.lines)) s.lines = s.lines.filter((x) => x && typeof x.text === 'string' && x.text.trim());
      const shapes = Array.isArray(s.shapes) ? s.shapes : [];
      if (!shapes.length || shapes.length > 18) errors.push(`${at}: board needs 1-18 shapes`);
      const ids = new Set(shapes.map((x) => x.id));
      const KINDS = ['circle', 'sector', 'segment', 'arc', 'polygon', 'rect', 'line', 'arrow', 'rightangle', 'graph', 'text', 'point', 'atom',
        'figure', 'stairs', 'ladder', 'bar', 'coin', 'ball', 'ground', 'platform', 'counter'];
      shapes.forEach((x) => { if (!KINDS.includes(x.kind)) errors.push(`${at}: unknown shape kind ${x.kind}`); });
      (s.lines || []).forEach((l, li) => {
        for (const m of String(l.text || '').matchAll(/\[([\w-]+)\]/g)) if (!ids.has(m[1])) errors.push(`${at}: line ${li} uses [${m[1]}] but no shape has that id`);
        // any line that states a computed number must prove it
        if (!/\{\w+\}/.test(l.text || '') && (/[=≈≠]\s*[-−]?\s*\d/.test(l.text || '') || /!=/.test(l.text || ''))) {
          const auto = l.check ? null : autoCheck(l.text);
          if (auto === true) return;
          if (auto === false) { errors.push(`${at}: line ${li} "${l.text}" is arithmetically wrong`); return; }
          if (!l.check) errors.push(`${at}: line ${li} "${l.text}" needs "check":{"expr","equals"}`);
          else try {
            const got = evalExpr(l.check.expr); const want = Number(l.check.equals);
            const tol = /≈/.test(l.text) ? Math.max(0.006 * Math.abs(want), 0.006) : 1e-9 * Math.max(1, Math.abs(got));
            if (!(Math.abs(got - want) <= tol)) errors.push(`${at}: line ${li}: ${l.check.expr} = ${got}, not ${want}`);
          } catch (e) { errors.push(`${at}: line ${li}: ${e.message}`); }
        }
      });
    }
    if (s.type === 'reaction') {
      try {
        const [l, r] = String(s.equation || '').split(/->|→|=/);
        const side = (x) => { const c = {}; for (const t of String(x || '').split('+').map((q) => q.trim()).filter(Boolean)) {
          const m = /^(\d*)\s*(.+)$/.exec(t); const k = m[1] ? Number(m[1]) : 1;
          for (const [el, n] of Object.entries(formulaParts(m[2]))) { if (!(el in AR)) throw new Error(`element ${el} not in table`); c[el] = (c[el] || 0) + n * k; } } return c; };
        const a = side(l), b = side(r); const els = new Set([...Object.keys(a), ...Object.keys(b)]);
        if (!r || !els.size) errors.push(`${at}: equation must look like "2H2 + O2 -> 2H2O"`);
        for (const el of els) if (a[el] !== b[el]) errors.push(`${at}: not balanced for ${el} (${a[el] || 0} vs ${b[el] || 0})`);
        if (Object.values(a).reduce((x, y) => x + y, 0) > 40) errors.push(`${at}: too many atoms to animate - use small coefficients`);
      } catch (e) { errors.push(`${at}: ${e.message}`); }
    }
  });
  return errors;
}

// Last resort: drop only the scenes that fail a check (a wrong number never reaches the screen).
function repair(lesson, minScenes) {
  if (!Array.isArray(lesson?.scenes)) return false;
  const kept = lesson.scenes.filter((sc) => !validate({ scenes: [sc] }, 0).length);
  if (kept.length < minScenes || kept.length === lesson.scenes.length) return false;
  console.warn(`   [check] removed ${lesson.scenes.length - kept.length} scene(s) with errors`);
  lesson.scenes = kept;
  return !validate(lesson, minScenes).length;
}

const SCHEMA = `Every scene ALSO has "say": ["sentence 1", "sentence 2", ...] = what the teacher says, in Azerbaijani, sentence by sentence.
  The video is cut to the voice: sentence k is spoken EXACTLY while element k appears on screen:
    board -> sentence k explains step k (so use steps 0,1,2... = one step per sentence); explain -> bullet k; summary -> point k;
    steps -> say[0] = the problem, say[k] = steps[k-1], last = the answer; title/formula/other types -> 1-3 sentences.
  Write numbers as digits (12, 3.5) and say ONLY numbers that are visible in that scene, in the same moment they appear.
Scene types (use the fields exactly):
- {"type":"title","title":"...","subtitle":"..."}  (second scene only, right after the hook)
- {"type":"explain","heading":"...","bullets":["short line", ...max 4]}
- {"type":"formula","heading":"...","formula":"v = s / t","note":"what each letter means"}
- {"type":"steps","heading":"Nümunə","problem":"...","steps":["...", "..."],"answer":"...","checks":[{"expr":"36/4","equals":9}, ...]}
    checks: EVERY number you compute in steps/answer, as a plain arithmetic expression (decimals with a dot, e.g. 2.5) (+ - * / ^ ( ), gcd(a,b), lcm(a,b), sqrt(x)) and its exact value.
- {"type":"factor","n":360}                     (code draws the prime factor tree)
- {"type":"gcdlcm","a":12,"b":18}               (code computes ƏBOB/ƏKOB on screen - only for those topics)
- {"type":"numberline","heading":"...","from":0,"to":10,"step":1,"highlight":[3,7],"note":"..."}
- {"type":"fraction","heading":"...","num":3,"den":8,"note":"..."}  (code draws the pie)
- {"type":"chart","heading":"...","labels":["..."],"values":[3,5,2]}
- {"type":"molar","formula":"H2SO4"}            (chemistry: code computes Mr with school atomic masses)
- {"type":"summary","heading":"Yadda saxla","points":["...", ...max 4]}
- {"type":"board", ...}  ANIMATED BLACKBOARD (3Blue1Brown style) - the main tool for explaining and for EVERY worked example:
    {"type":"board","heading":"...","shapes":[{"id":"c","kind":"circle","cx":50,"cy":50,"r":30,"step":0}, ...],
     "lines":[{"text":"[c] = πr² = 64π","step":2,"check":{"expr":"pi*8^2/pi","equals":64}}, ...]}
    Canvas 0..100 x 0..100 (x right, y DOWN). Shape kinds and fields:
      circle{cx,cy,r} | sector{cx,cy,r,from,to} | segment{cx,cy,r,from,to} | arc{cx,cy,r,from,to}  (angles in degrees, 0 = right, counter-clockwise)
      polygon{points:[[x,y],...]} | rect{x,y,w,h} | line{x1,y1,x2,y2,dashed} | arrow{x1,y1,x2,y2} (forces, velocity, vectors)
      rightangle{x,y,size,rot} | point{x,y} | text{x,y,text,size} (labels like "8", "O", "F=10 N")
      graph{x,y,w,h,fn:"2*x+1",xmin,xmax,ymin,ymax} (draws y=f(x) in that box) | atom{x,y,el:"O"}
    STICK-FIGURE WORLD (glowing white figures on black - use it for real-life stories, word problems, motion, forces, growth):
      figure{x,y,pose,path:[[x,y],...],seconds,endPose,label,size} - (x,y) = FEET; pose: stand|walk|run|climb|push|cheer|sad|think|sit.
        With "path" the figure walks/runs/climbs along those points for "seconds", then takes "endPose". size = height (default 16).
      ground{y} (floor line) | stairs{x,y,w,h,steps} (bottom-left at x,y) | ladder{x,y,w,h,rungs} | platform{x,y,w,h,fill}
      bar{x,y,w,h,value,label,fill} (grows up from y; value written on top) | coin{x,y} (drops in) | ball{x,x2,y,r,r2,seconds} (rolls from x to x2 and grows)
      Examples: physics speed = figure running along a path with "v = 5 m/s"; force = figure "push" + arrow; math word problem = figures
      buying/sharing things; growth = bars. Put the ground at y=85 and keep figures on it (feet y = ground y).
    MOTION (the picture must ALWAYS be moving - this is what keeps students watching):
      - any number field can be KEYFRAMES that the shape glides through after it is drawn: "cx":[20,80], "r":[5,20,12], "to":[0,360]
        (a sector filling up), "rotate":[0,720] with "ox","oy" = pivot (spinning wheel, clock hand, pendulum), "scale":[1,1.5,1].
      - polygon "morph":[[[x,y],...same number of points...], ...] = the shape changes into another shape (cut & rearrange proofs).
      - scene "params":{"a":[1,2,0.5],"h":[0,3,-2]} glide over the whole scene; a graph "fn":"a*(x-h)^2" uses them, and a line
        "h = {h}  a = {a}" shows the LIVE values (like a slider moving). Great for functions, speed/time, proportions.
      - counter{x,y,from,to,prefix,suffix,decimals,seconds} = a number that ticks up live (counting, measuring, money, speed).
      - "animUntil": step when the keyframe motion should be finished (default: end of scene).
    Scene option "theme":"paper" = light paper-and-shadow look (real objects: wheels, scales, blocks); default is the dark board.
    Optional on every shape: "color" and "fill" (white, yellow, orange, teal, green, blue, purple, red, pink, gray), "step" (when it appears, 0,1,2...),
      "until" (step when it disappears), "move":{"dx":30,"dy":0,"delay":1,"seconds":2} (slides it: moving car/ball in physics).
    lines = equations written under/next to the drawing, appearing at their "step". Inside "text", [id] puts a SMALL COPY OF THAT SHAPE
      as a symbol, e.g. "[seg] = [sec] − [tri] = 16π − 32". Every line with "= number" or "≈ number" MUST have "check" (expr may use pi, sqrt, ^).
    Use 4-8 steps = 4-8 sentences in "say": the picture builds up exactly with the teacher's sentences. Keep something moving (figures walk, bars grow, balls roll).
- {"type":"reaction","heading":"...","equation":"2H2 + O2 -> 2H2O","note":"..."}  CHEMISTRY ONLY: code draws the real atoms, breaks the
    bonds and flies each atom into the product molecules. Must be balanced (code checks). Keep coefficients small (total atoms <= 40).`;

async function topicList(cur, subject, grade) {
  const list = cur[subject].grades[String(grade)];
  if (list && list.length) return list;
  // generated lists are cached per subject+grade (parallel cloud runs never edit the same file)
  const cache = path.join(path.dirname(PROG_FILE), `topics-${subject}-${grade}.json`);
  if (existsSync(cache)) return JSON.parse(await readFile(cache, 'utf8'));
  console.log(`   -> generating ${grade}-ci sinif ${subject} topic list`);
  const out = await completeJSON(`List, in teaching order, the lesson topics of the Azerbaijani state school curriculum (Azərbaycan Respublikası ümumi təhsil kurikulumu) for ${subject}, ${grade}-ci sinif, as in the current official textbook. 20-40 topics, Azerbaijani names, no numbering.
Return JSON: {"topics": ["...", ...]}`, { maxTokens: 1500, temperature: 0.2, mock: () => ({ topics: ['Mövzu 1'] }) });
  const topics = (out.topics || []).filter(Boolean);
  if (!topics.length) throw new Error(`no topics for ${subject} ${grade}`);
  await mkdir(path.dirname(cache), { recursive: true });
  await writeFile(cache, JSON.stringify(topics, null, 1));
  return topics;
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { shell: process.platform === 'win32', ...opts });
    let out = '';
    p.stdout?.on('data', (d) => { out += d; });
    p.stderr?.on('data', (d) => { out += d; });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} exited ${code}: ${out.slice(-1500)}`))));
  });
}

export let voiceUsed = '';
export let animUsed = '';
async function renderScenes(scenes, composition, work, tag, title, grade) {
  for (const sc of scenes) normalizeSay(sc);
  // 1) one audio clip per SENTENCE
  const sentences = []; // {scene, k, text}
  scenes.forEach((sc, i) => (sc.say.length ? sc.say : ['...']).forEach((text, k) => sentences.push({ scene: i, k, text })));
  let clips;
  try {
    const v = await teacherVoice(sentences.map((x) => x.text), work, tag);
    clips = v.wavs;
    voiceUsed = `Gemini (${v.model})`;
  } catch (e) {
    console.warn(`   [voice] Gemini teacher voice unavailable (${e.message.slice(0, 200)}) - using Edge`);
    clips = [];
    for (const [j, x] of sentences.entries()) {
      const mp3 = path.join(work, `${tag}-s${j}.mp3`);
      const provider = await synthesize(x.text, mp3, { voice: VOICE, rate: '-8%' });
      const wav = path.join(work, `${tag}-s${j}.wav`);
      await ffmpeg(['-i', mp3, '-ar', '24000', '-ac', '1', wav]);
      clips.push(wav);
      voiceUsed = provider === 'edge' ? 'Edge (Babək)' : provider;
    }
  }
  console.log(`   -> voice: ${voiceUsed} (${sentences.length} sentences)`);
  // 2) montage: a scene = its sentences with a short breath between them; beats = when each sentence starts
  const parts = [];
  for (const [i, sc] of scenes.entries()) {
    const mine = sentences.map((x, j) => ({ ...x, j })).filter((x) => x.scene === i);
    const beats = []; const subtitles = []; let t = 0.25; // a quarter second before the first word: the picture appears first
    const pieces = [];
    for (const [n, x] of mine.entries()) {
      beats.push(Number(t.toFixed(3)));
      const gap = n === mine.length - 1 ? 0.7 : 0.35;
      const piece = path.join(work, `${tag}-p${x.j}.wav`);
      await ffmpeg(['-i', clips[x.j], '-af', `adelay=${n === 0 ? 250 : 0}|${n === 0 ? 250 : 0},apad=pad_dur=${gap}`, '-ar', '24000', '-ac', '1', piece]);
      const spokenSeconds = await probeDuration(clips[x.j]);
      subtitles.push({ text: x.text, start: beats[n], end: Number((beats[n] + spokenSeconds).toFixed(3)) });
      t += spokenSeconds + gap;
      pieces.push(piece);
    }
    const lst = path.join(work, `${tag}-scene${i}.txt`);
    await writeFile(lst, pieces.map((x) => `file '${x.replaceAll('\\', '/')}'`).join('\n'));
    const wav = path.join(work, `${tag}-vo-${i}.wav`);
    await ffmpeg(['-f', 'concat', '-safe', '0', '-i', lst, '-ar', '24000', '-ac', '1', wav]);
    sc.beats = beats;
    sc.subtitles = subtitles;
    sc.seconds = await probeDuration(wav);
    parts.push(wav);
  }
  // free-form animation: every explaining scene is re-drawn by the AI for exactly its sentences, knowing when the teacher says each one
  const FREE = new Set(['board', 'explain', 'steps', 'formula', 'summary']);
  const codes = [];
  if (process.env.LESSON_FREEFORM !== '0') {
    for (const [i, sc] of scenes.entries()) {
      if (!FREE.has(sc.type) || !sc.say?.length) continue;
      try {
        const code = await writeLessonScene(sc, { vertical: composition === 'LessonShort', subject: SUBJECT, grade, topic: title, beats: sc.beats, T: sc.seconds });
        if (!code) { console.warn(`   [free] scene ${i + 1}: kept the classic drawing`); continue; }
        sc.heading = sc.heading || sc.title || ''; sc.index = codes.length; sc.type = 'code'; codes.push(code);
        console.log(`   [free] scene ${i + 1}/${scenes.length}: custom animation OK`);
      } catch (e) { console.warn(`   [free] scene ${i + 1}: ${String(e.message).slice(0, 100)} - classic drawing`); }
    }
    await installScenes(REMOTION_DIR, codes);
    // Render a real preview and inspect sampled frames from across the lesson, including classic scenes.
    if (process.env.LESSON_REVIEW !== '0') {
      try {
        const qq = (x) => (process.platform === 'win32' ? `"${x}"` : x);
        const pprops = path.join(work, `${tag}-pprops.json`); const preview = path.join(work, `${tag}-preview.mp4`);
        const renderPreview = async () => {
          await writeFile(pprops, JSON.stringify({ subject: SUBJECT, grade, title, scenes }));
          await run('npx', ['remotion', 'render', 'src/index.jsx', composition, qq(preview), `--props=${qq(pprops)}`, '--scale=0.5', `--concurrency=${process.env.REMOTION_CONCURRENCY || 2}`, '--log=error'], { cwd: REMOTION_DIR });
        };
        const sampleFrames = async () => {
          const selected = new Set(scenes.map((_, i) => i).filter((i, _, all) => all.length <= 16 || i % Math.ceil(all.length / 16) === 0 || scenes[i].type === 'code'));
          const items = []; let start = 0;
          for (const [i, sc] of scenes.entries()) {
            const sceneStart = start; start += sc.seconds;
            if (!selected.has(i)) continue;
            const beat = Array.isArray(sc.beats) && Number.isFinite(Number(sc.beats[0])) ? Number(sc.beats[0]) : 0.4;
            const second = sceneStart + Math.max(0, Math.min(Number(sc.seconds) - 0.2, beat + 0.8));
            const frame = path.join(work, `${tag}-review-${i}.jpg`);
            await ffmpeg(['-ss', second.toFixed(2), '-i', preview, '-frames:v', '1', '-q:v', '4', frame]);
            items.push({ scene: i, heading: sc.heading || sc.title || sc.type, sentence: sc.say?.[0] || sc.narration || sc.heading || sc.title || sc.type, frame });
          }
          return reviewScenes({ items, subject: SUBJECT, grade });
        };
        await renderPreview();
        let verdicts = await sampleFrames();
        const failed = verdicts.filter((v) => !v.ok);
        if (failed.length) {
          console.log(`   [review] ${failed.length} frame(s) need revision; repairing only those scenes`);
          for (const verdict of failed) {
            const sc = scenes[verdict.scene];
            const previousIndex = sc.type === 'code' ? Number(sc.index) : -1;
            const fixed = await writeLessonScene(sc, { vertical: composition === 'LessonShort', subject: SUBJECT, grade, topic: title, beats: sc.beats || [0.4], T: sc.seconds, critique: verdict.problems, prevCode: previousIndex >= 0 ? codes[previousIndex] : '' });
            if (!fixed) throw new Error(`Visual repair could not produce valid animation for scene ${verdict.scene + 1}: ${verdict.problems}`);
            if (previousIndex >= 0) codes[previousIndex] = fixed;
            else { sc.index = codes.length; codes.push(fixed); }
            sc.type = 'code';
          }
          await installScenes(REMOTION_DIR, codes);
          await renderPreview();
          verdicts = await sampleFrames();
          const remaining = verdicts.filter((v) => !v.ok);
          if (remaining.length) throw new Error(`Visual quality gate failed after one repair pass: ${remaining.map((v) => `scene ${v.scene + 1}: ${v.problems}`).join(' | ').slice(0, 900)}`);
        }
        console.log(`   [review] ${verdicts.length} rendered frames passed visual review`);
      } catch (e) {
        if (process.env.LESSON_REVIEW_REQUIRED === '1') throw new Error(`Required visual review failed: ${String(e.message).slice(0, 700)}`);
        console.warn(`   [review] unavailable: ${String(e.message).slice(0, 160)}`);
      }
    }
  }
  animUsed = `${codes.length}/${scenes.length} səhnə sərbəst (AI özü çəkib)`;
  const list = path.join(work, `${tag}-vo.txt`);
  await writeFile(list, parts.map((x) => `file '${x.replaceAll('\\', '/')}'`).join('\n'));
  const voice = path.join(work, `${tag}-voice.m4a`);
  await ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'aac', '-b:a', '160k', voice]);
  const props = path.join(work, `${tag}-props.json`);
  await writeFile(props, JSON.stringify({ subject: SUBJECT, grade, title, scenes }));
  const silent = path.join(work, `${tag}-silent.mp4`);
  const q = (x) => (process.platform === 'win32' ? `"${x}"` : x); // cmd.exe needs quotes, a direct spawn must not get them
  await run('npx', ['remotion', 'render', 'src/index.jsx', composition, q(silent), `--props=${q(props)}`,
    `--concurrency=${process.env.REMOTION_CONCURRENCY || 2}`, '--log=error'], { cwd: REMOTION_DIR });
  const final = path.join(work, `${tag}-final.mp4`);
  await ffmpeg(['-i', silent, '-i', voice, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', final]);
  const media = await probeMedia(final);
  const video = media.streams?.find((stream) => stream.codec_type === 'video');
  const audio = media.streams?.find((stream) => stream.codec_type === 'audio');
  const expected = composition === 'LessonShort' ? { width: 1080, height: 1920, fps: 30 } : { width: 1920, height: 1080, fps: 24 };
  if (!String(media.format?.format_name || '').split(',').includes('mp4')) throw new Error('Technical quality gate: output container is not MP4.');
  if (!video || video.width !== expected.width || video.height !== expected.height) throw new Error(`Technical quality gate: expected ${expected.width}x${expected.height}, got ${video?.width}x${video?.height}.`);
  if (!audio) throw new Error('Technical quality gate: rendered video has no audio stream.');
  const [num, den] = String(video.avg_frame_rate || video.r_frame_rate || '0/1').split('/').map(Number);
  const fps = den ? num / den : 0;
  if (Math.abs(fps - expected.fps) > 0.01) throw new Error(`Technical quality gate: expected ${expected.fps} fps, got ${fps}.`);
  const videoDuration = Number(video.duration || media.format?.duration);
  const audioDuration = Number(audio.duration || media.format?.duration);
  if (!(videoDuration > 0) || !(audioDuration > 0) || Math.abs(videoDuration - audioDuration) > 0.75) throw new Error(`Technical quality gate: audio/video duration mismatch (${videoDuration.toFixed(2)}s vs ${audioDuration.toFixed(2)}s).`);
  await ffmpeg(['-i', final, '-f', 'null', '-']); // full decode catches broken packets and truncated frames
  console.log(`   [quality] MP4 decode OK · ${expected.width}x${expected.height} · ${fps} fps · ${videoDuration.toFixed(1)} s`);
  return final;
}

async function generateLessonThumbnail({ work, outBase, subject, grade, lessonNumber, title }) {
  const candidates = [];
  const qq = (x) => (process.platform === 'win32' ? `"${x}"` : x);
  for (let variant = 0; variant < 3; variant++) {
    const props = path.join(work, `thumb-${variant}.json`);
    const png = path.join(work, `thumb-${variant}.png`);
    const jpg = `${outBase}-thumb-candidate-${String.fromCharCode(65 + variant)}.jpg`;
    await writeFile(props, JSON.stringify({ subject, grade, lessonNumber, title, variant }));
    await run('npx', ['remotion', 'still', 'src/index.jsx', 'LessonThumbnail', qq(png), `--props=${qq(props)}`, '--log=error'], { cwd: REMOTION_DIR });
    await ffmpeg(['-i', png, '-q:v', '2', jpg]);
    candidates.push(jpg);
  }
  let review;
  try { review = await selectThumbnail({ paths: candidates, subject, grade, title }); }
  catch (error) {
    console.warn(`   [thumbnail] AI comparison unavailable; storing all candidates for manual review: ${String(error.message).slice(0, 140)}`);
    review = { winner: 0, scores: [], manualReviewRequired: true };
  }
  const selected = candidates[review.winner];
  if (!selected || !(await stat(selected)).size) throw new Error('Thumbnail quality gate did not return a usable candidate.');
  if (review.scores.some((item) => Number(item.score) < 1 || Number(item.score) > 5)) throw new Error('Thumbnail quality gate returned invalid candidate scores.');
  await copyFile(selected, `${outBase}-thumb-A.jpg`);
  console.log(`   [thumbnail] selected candidate ${String.fromCharCode(65 + review.winner)}: ${review.scores.map((v, i) => `${String.fromCharCode(65 + i)}=${v.score}/5`).join(', ')}`);
  return { winner: review.winner, scores: review.scores };
}

const lessonRules = (grade) => `- Bütün mətn ədəbi Azərbaycan dilində, sadə və aydın, şagirdə "sən" deyə müraciət. ${grade}-ci sinif səviyyəsi.
- HƏR səhnənin "say" massivi MÜTLƏQ olsun: 3-7 cümlə, cəmi 30-70 söz (hook 12-25 söz). Cümlə k ekranda element k görünəndə deyilir: cümlə ekrandakını izah etsin, "niyə belə edirik" desin, gündəlik həyatdan misal gətirsin.
- Danışıqdakı hər rəqəm həmin anda ekranda da görünsün (eyni rəqəm!).
- ƏSAS OLAN MÜƏLLİMİN İZAHIDIR: hər səhnədə müəllim mövzunu sadə, ətraflı, addım-addım, mehriban dillə izah edir (niyə belədir, necə edilir, harada lazımdır).
- GÖZ YADDAŞI: hər cümlənin yanında ekranda MƏHZ o cümlədə deyilən şey görünsün və hərəkət etsin: deyilən fiqur çəkilir/parlayır,
  deyilən rəqəm və açar söz həmin anda yazılır, deyilən hərəkət (bölmək, toplamaq, qaçmaq, birləşmək) animasiya ilə baş verir.
  Səs ilə şəkil üst-üstə düşür: cümlə k = addım k. Şəkil danışıqdan qabağa getməsin, geri qalmasın.
- Açar sözləri və nəticələri lövhədə qısa yaz (1-4 söz, rəqəm, düstur) ki, şagird həm eşitsin, həm görsün. Uzun mətn yazma.
- Ekranda həmişə yumşaq hərəkət olsun (keyframe, move, counter, params, morph), amma diqqəti izahdan yayındırmasın.
- Hər 3-4 səhnədən bir şagirdə qısa sual ver və cavabı animasiya ilə göstər.
- Rəqəmlərdə SƏHV OLMAMALIDIR. Kiçik, rahat rəqəmlər seç. Ekran mətni qısa olsun (sətirdə 8 sözə qədər).
- Gündəlik həyat misallarını, məsələ şərtlərini, hərəkəti və qüvvəni ÇÖP ADAM fiqurları ilə (figure, ground, stairs, bar, coin, ball) canlandır.
- Dərslikdən mətn köçürmə, öz izahını və öz nümunələrini yaz.
${SUBJECT === 'Kimya' ? '- Kimya: reaksiyaları "reaction" ilə (atomlar ayrılıb yenidən birləşir), molekulları "board" daxilində atom fiqurları ilə göstər.' : ''}
${SUBJECT === 'Fizika' ? '- Fizika: hərəkəti "move" ilə (cisim sürüşsün), qüvvələri "arrow" ilə, asılılıqları "graph" ilə göstər.' : ''}
${SUBJECT === 'Riyaziyyat' ? '- Riyaziyyat: həndəsəni fiqurlarla, ədədləri ədəd oxu/kəsr/diaqramla, ifadələri addım-addım board sətirləri ilə göstər.' : ''}`;

// Two stages, because one huge JSON answer from a small model comes back short and text-heavy:
// 1) a scene plan (types are fixed by code: at least half animated), 2) the scenes, 4 at a time, each batch checked.
async function writeLesson(topic, grade, prev) {
  let plan; let perr = ['none'];
  for (let attempt = 0; attempt < 3 && perr.length; attempt++) {
    plan = await completeJSON(`Sən Azərbaycanda ${grade}-ci sinif ${SUBJECT} müəllimisən. "${topic}" mövzusunda 5-8 dəqiqəlik ANİMASİYALI video-dərsin PLANINI qur.
Əvvəlki dərslər: ${prev.join(', ') || 'yoxdur'}.
${process.env.FEEDBACK ? `Sahibin əvvəlki versiya haqqında qeydi (mütləq tətbiq et): ${process.env.FEEDBACK}\\n` : ''}Plan qaydaları:
- 16-20 səhnə. 1-ci səhnə HOOK (type "board": təəccüblü sual/məsələ şəkillə, "Salam" yox). 2-ci səhnə "title". Sonuncu "summary".
- Ardıcıllıq: hook -> title -> anlayış (şəkillə) -> qayda/düstur -> 3-4 həll olunmuş nümunə (asandan çətinə, hər biri "board") -> tipik səhv -> "Özün yoxla" sualı və həlli -> summary. Hook-dakı sualın cavabını dərsin içində ver.
- Hər səhnənin idea-sı: müəllim nəyi izah edir VƏ ekranda bu izaha uyğun nə hərəkət edir/dəyişir/böyüyür yaz (məs. təkər yuvarlanır və keçdiyi yol sayğacda artır; parabola h dəyişdikcə sağa-sola sürüşür; kvadrat 4 hissəyə kəsilib düzbucaqlıya çevrilir).
- Ən azı 2 səhnə gündəlik həyatdan kiçik hekayə olsun: çöp adam fiqurları ilə "board" (adam qaçır, alır, bölür, itələyir, pilləkən qalxır).
- Səhnələrin ən azı 60%-i animasiya: board, reaction (yalnız kimya), factor, gcdlcm, fraction, numberline, chart, molar (yalnız kimya). "explain" ən çox 3 dəfə, ardıcıl iki "explain" olmasın.
Mövcud tiplər: ${TYPES.join(', ')}
Return JSON: {"title":"dərsin başlığı","seoTitle":"YouTube başlığı (<= 90 simvol, axtarışa uyğun: '${grade}-ci sinif ${SUBJECT.toLowerCase()}: ...')","description":"2-3 cümləlik YouTube təsviri","plan":[{"type":"board","idea":"bu səhnədə nə göstərilir və deyilir (1-2 cümlə)"}, ...]}`,
      { maxTokens: 3000, temperature: 0.5, mock: () => ({ title: topic, plan: [] }) });
    const items = Array.isArray(plan?.plan) ? plan.plan.filter((x) => x && TYPES.includes(x.type)) : [];
    perr = items.length < 12 ? [`plan has ${items.length} usable scenes, need 16-20`] : [];
    if (!perr.length) plan.plan = items; else console.warn(`   [plan] attempt ${attempt + 1}: ${perr[0]}`);
  }
  if (perr.length) throw new Error(`could not plan the lesson: ${perr[0]}`);
  // the code, not the model, guarantees the animated share: surplus explain scenes become boards
  let explains = 0;
  plan.plan.forEach((p, i) => {
    if (p.type === 'explain' && (++explains > 3 || plan.plan[i - 1]?.type === 'explain')) p.type = 'board';
    if (!['Kimya'].includes(SUBJECT) && ['reaction', 'molar'].includes(p.type)) p.type = 'board';
  });
  if (plan.plan[1]?.type !== 'title') plan.plan.splice(1, 0, { type: 'title', idea: topic });
  console.log(`   -> plan: ${plan.plan.map((p) => p.type).join(', ')}`);

  const scenes = [];
  const outline = plan.plan.map((p, i) => `${i + 1}. [${p.type}] ${p.idea}`).join('\\n');
  for (let from = 0; from < plan.plan.length; from += 4) {
    const part = plan.plan.slice(from, from + 4);
    let got = []; let errs = ['none']; let fix = '';
    for (let attempt = 0; attempt < 3 && errs.length; attempt++) {
      const out = await completeJSON(`Sən ${grade}-ci sinif ${SUBJECT} müəllimisən. "${topic}" animasiyalı video-dərsinin bir hissəsini yaz.
Bütün dərsin planı:
${outline}
${scenes.length ? `Əvvəlki səhnənin danışığı (davam etdir, təkrarlama): "${scenes[scenes.length - 1].narration}"` : ''}
İNDİ YALNIZ ${from + 1}-${from + part.length} nömrəli səhnələri yaz, bu tiplərlə və bu ardıcıllıqla: ${part.map((p) => p.type).join(', ')}.
${lessonRules(grade)}
${SCHEMA}
${fix}
Return JSON: {"scenes":[...${part.length} scenes...]}`, { maxTokens: 7000, temperature: 0.45, mock: () => ({ scenes: [] }) });
      got = Array.isArray(out?.scenes) ? out.scenes.slice(0, part.length) : [];
      errs = validate({ scenes: got }, 0);
      if (got.length < part.length) errs.push(`expected ${part.length} scenes, got ${got.length}`);
      got.forEach((sc, k) => { if (sc?.type !== part[k].type) errs.push(`scene ${k} must be type "${part[k].type}", not "${sc?.type}"`); });
      if (errs.length) {
        console.warn(`   [check] scenes ${from + 1}-${from + part.length}, attempt ${attempt + 1}: ${errs.slice(0, 4).join(' | ')}`);
        fix = `ƏVVƏLKİ CƏHDDƏ BU SƏHVLƏR TAPILDI, DÜZƏLT: ${errs.slice(0, 10).join('; ')}`;
      }
    }
    // keep only correct scenes of this batch (a wrong number never reaches the screen)
    const ok = got.filter((sc) => sc && !validate({ scenes: [sc] }, 0).length);
    if (ok.length < got.length) console.warn(`   [check] dropped ${got.length - ok.length} scene(s) in batch ${from + 1}`);
    scenes.push(...ok);
  }
  return { title: plan.title || topic, seoTitle: plan.seoTitle, description: plan.description, scenes };
}

function repairMojibake(value) {
  const cp = (...n) => String.fromCodePoint(...n);
  const map = [
    [cp(0x00c9, 0x2122), cp(0x0259)], [cp(0x00c6, 0x008f), cp(0x018f)],
    [cp(0x00c4, 0x00b1), cp(0x0131)], [cp(0x00c4, 0x0178), cp(0x011f)],
    [cp(0x00c3, 0x00b6), cp(0x00f6)], [cp(0x00c3, 0x00bc), cp(0x00fc)],
    [cp(0x00c5, 0x0178), cp(0x015f)], [cp(0x00c3, 0x00a7), cp(0x00e7)],
    [cp(0x00c3, 0x2014), cp(0x00d7)],
    [cp(0x00c3, 0x2014), cp(0x00d7)], [cp(0x00e2, 0x2020, 0x2019), cp(0x2192)],
    [cp(0x00e2, 0x20ac, 0x2019), cp(0x2019)], [cp(0x00e2, 0x20ac, 0x201c), cp(0x201c)],
    [cp(0x00e2, 0x20ac, 0x201d), cp(0x201d)], [cp(0x00e2, 0x20ac, 0x2013), cp(0x2013)],
    [cp(0x00e2, 0x20ac, 0x2014), cp(0x2014)], [cp(0x00c2, 0x00b7), cp(0x00b7)],
    [cp(0x0436, 0x04e9, 0x0434), 'yuz'], ['Yedi', 'Yeddi']
  ];
  if (typeof value === 'string') return map.reduce((text, [bad, good]) => text.replaceAll(bad, good), value);
  if (Array.isArray(value)) return value.map(repairMojibake);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, repairMojibake(item)]));
  return value;
}

function offlineLesson(topic) {
  const board = (heading, say, shapes, lines = []) => ({ type: 'board', heading, say, shapes, lines });
  const ground = { kind: 'ground', y: 85, step: 0 };
  return repairMojibake({
    title: topic,
    seoTitle: '5-ci sinif Riyaziyyat: Natural ədədlər və mərtəbə qiyməti',
    description: 'Natural ədədləri, onluq say sistemini və rəqəmin mərtəbə qiymətini animasiyalarla öyrənək.',
    scenes: [
      board('Rəqəm niyə dəyişir?', ['Eyni rəqəm fərqli yerdə dayananda tam başqa qiymət göstərə bilər.', 'Gəlin rəqəmlərin yerini dəyişdirib bu sirri açaq.'], [ground, { kind: 'figure', x: 22, y: 85, size: 12, pose: 'think' }, { kind: 'text', x: 78, y: 42, text: '7', size: 18, color: 'yellow' }, { kind: 'counter', x: 78, y: 70, from: 7, to: 7000, seconds: 6, prefix: '', size: 8, step: 0 }]),
      { type: 'title', title: topic, subtitle: '5-ci sinif · Riyaziyyat', say: ['Natural ədədlər və onluq say sistemi.'], seconds: 5 },
      { type: 'explain', heading: 'Rəqəm və ədəd', bullets: ['Rəqəm yazı işarəsidir', 'Ədəd rəqəmlərlə yazılır', 'Sıfır da rəqəmdir'], say: ['Rəqəmlər əlifbanın hərfləri kimidir, ədədlər isə onlardan qurulan sözlərə bənzəyir.', 'Sıfır rəqəmdir, amma saymada heç bir əşyanın olmadığını da göstərə bilər.'], seconds: 12 },
      board('Onluq sistem', ['Onluq say sistemində on ayrı rəqəm var: sıfırdan doqquza qədər.', 'Hər növbəti mərtəbə sağdakından on dəfə böyükdür.'], [ground, { kind: 'rect', x: 28, y: 32, w: 20, h: 27, fill: 'blue', step: 0 }, { kind: 'rect', x: 50, y: 32, w: 20, h: 27, fill: 'purple', step: 0 }, { kind: 'rect', x: 72, y: 32, w: 20, h: 27, fill: 'yellow', step: 0 }, { kind: 'text', x: 28, y: 48, text: '100', size: 9 }, { kind: 'text', x: 50, y: 48, text: '10', size: 9 }, { kind: 'text', x: 72, y: 48, text: '1', size: 9 }, { kind: 'figure', x: 15, y: 85, size: 11, pose: 'walk' }]),
      board('Mərtəbələr', ['Ədədin sağından başlayaraq təklik, onluq, yüzlük və minlik mərtəbələrini sayırıq.', 'Rəqəmin hansı mərtəbədə olması onun qiymətini müəyyən edir.'], [ground, { kind: 'text', x: 50, y: 27, text: '3 508', size: 14, color: 'yellow' }, { kind: 'bar', x: 25, y: 80, w: 14, h: 42, value: 3, label: 'minlik', fill: 'purple' }, { kind: 'bar', x: 43, y: 80, w: 14, h: 29, value: 5, label: 'yüzlük', fill: 'blue' }, { kind: 'bar', x: 61, y: 80, w: 14, h: 16, value: 0, label: 'onluq', fill: 'gray' }, { kind: 'bar', x: 79, y: 80, w: 14, h: 21, value: 8, label: 'təklik', fill: 'yellow' }]),
      board('3 508 necə oxunur?', ['Burada üç minlik, beş yüzlük, sıfır onluq və səkkiz təklik var.', 'Boş onluq mərtəbəsini sıfır qoruyur.'], [ground, { kind: 'text', x: 50, y: 25, text: '3 508', size: 15, color: 'yellow' }, { kind: 'counter', x: 50, y: 56, from: 3000, to: 3508, seconds: 5, prefix: '', size: 8 }, { kind: 'figure', x: 22, y: 85, size: 12, pose: 'think' }, { kind: 'coin', x: 75, y: 70 }], [{ text: '3 000 + 500 + 8 = 3 508', step: 0, check: { expr: '3000+500+8', equals: 3508 } }]),
      { type: 'explain', heading: 'Sıfırın işi', bullets: ['Sıfır mərtəbəni saxlayır', 'Onluq yoxdur', 'Digər rəqəmlər yerində qalır'], say: ['Sıfırı silsək, ədədi dəyişmiş olarıq.', 'Sıfır bu nümunədə onluqların olmadığını göstərir.'], seconds: 11 },
      board('7-nin qiyməti', ['Qırx yeddi min iki yüz üç ədədində yeddi minlik mərtəbəsindədir.', 'Deməli, bu rəqəmin qiyməti yeddi mindir.'], [ground, { kind: 'text', x: 50, y: 29, text: '47 203', size: 15, color: 'yellow' }, { kind: 'figure', x: 17, y: 85, size: 11, pose: 'think' }, { kind: 'arrow', x1: 43, y1: 38, x2: 43, y2: 57, color: 'yellow', step: 0 }, { kind: 'bar', x: 43, y: 82, w: 18, h: 37, value: 7, label: 'minlik', fill: 'yellow' }, { kind: 'counter', x: 73, y: 56, from: 0, to: 7000, seconds: 6, prefix: '', size: 7 }]),
      board('Rəqəmləri ayıraq', ['Mərtəbə qiymətlərini toplasaq, başlanğıc ədədi alarıq.', 'Bu yazılış ədədi hissələrə ayırır, qiymətini isə dəyişmir.'], [ground, { kind: 'text', x: 50, y: 27, text: '6 241', size: 14, color: 'yellow' }, { kind: 'figure', x: 17, y: 85, size: 11, pose: 'walk' }, { kind: 'stairs', x: 29, y: 79, w: 63, h: 36, steps: 4, color: 'blue' }, { kind: 'counter', x: 61, y: 55, from: 6000, to: 6241, seconds: 5, prefix: '', size: 7 }], [{ text: '6 000 + 200 + 40 + 1 = 6 241', step: 0, check: { expr: '6000+200+40+1', equals: 6241 } }]),
      board('Böyük ədədi müqayisə et', ['Əvvəl minliklərə baxırıq; bərabərdirsə, yüzlükləri müqayisə edirik.', 'Dörd min beş yüz səkkiz, dörd min beş yüz səksəndən kiçikdir.'], [ground, { kind: 'text', x: 38, y: 30, text: '4 508', size: 12, color: 'blue' }, { kind: 'text', x: 70, y: 30, text: '4 580', size: 12, color: 'yellow' }, { kind: 'figure', x: 16, y: 85, size: 11, pose: 'think' }, { kind: 'arrow', x1: 50, y1: 53, x2: 66, y2: 53, color: 'yellow' }, { kind: 'text', x: 50, y: 70, text: '<', size: 12, color: 'white' }], [{ text: '4 508 < 4 580', step: 0 }]),
      { type: 'numberline', heading: 'Ədədlər sırası', from: 3000, to: 4000, step: 200, highlight: [3400, 3600], note: 'İrəli getdikcə ədədlər böyüyür', say: ['Ədəd oxunda sağa doğru hərəkət etdikcə ədədlər böyüyür.', 'Hər bölgü eyni addımı göstərir.'], seconds: 12 },
      board('Minlik blokları', ['Dörd minlik bloku dörd min edir.', 'Yüzlük, onluq və təklikləri əlavə etdikdə tam ədəd alınır.'], [ground, { kind: 'figure', x: 18, y: 85, size: 11, pose: 'push' }, { kind: 'bar', x: 38, y: 82, w: 12, h: 45, value: 4, label: 'minlik', fill: 'purple' }, { kind: 'bar', x: 53, y: 82, w: 12, h: 28, value: 3, label: 'yüzlük', fill: 'blue' }, { kind: 'bar', x: 68, y: 82, w: 12, h: 19, value: 6, label: 'onluq', fill: 'green' }, { kind: 'bar', x: 83, y: 82, w: 10, h: 14, value: 2, label: 'təklik', fill: 'yellow' }, { kind: 'counter', x: 65, y: 39, from: 4000, to: 4362, seconds: 6, prefix: '', size: 7 }], [{ text: '4 000 + 300 + 60 + 2 = 4 362', step: 0, check: { expr: '4000+300+60+2', equals: 4362 } }]),
      board('Özün yoxla', ['Onluq say sistemində hər mərtəbə sola keçdikcə qiymət böyüyür.', 'Altı min iki yüz qırx bir ədədində iki hansı qiymətdədir?'], [ground, { kind: 'text', x: 50, y: 27, text: '6 241', size: 15, color: 'yellow' }, { kind: 'figure', x: 17, y: 85, size: 11, pose: 'think' }, { kind: 'arrow', x1: 56, y1: 36, x2: 56, y2: 52, color: 'yellow' }, { kind: 'counter', x: 58, y: 66, from: 0, to: 200, seconds: 4, prefix: '', size: 8 }]),
      board('Cavab: 200', ['İki yüzlük rəqəmi iki yüz qiymətini verir.', 'Rəqəmin özü iki, mərtəbə qiyməti isə iki yüzdür.'], [ground, { kind: 'text', x: 50, y: 26, text: '6 241', size: 14, color: 'white' }, { kind: 'text', x: 51, y: 52, text: '2 × 100 = 200', size: 10, color: 'yellow' }, { kind: 'figure', x: 20, y: 85, size: 12, pose: 'cheer' }, { kind: 'counter', x: 71, y: 72, from: 0, to: 200, seconds: 3, prefix: '', size: 8 }], [{ text: '2 × 100 = 200', step: 0, check: { expr: '2*100', equals: 200 } }]),
      { type: 'summary', heading: 'Yadda saxla', points: ['Rəqəmin yeri qiymətini göstərir', 'Hər mərtəbə on dəfə böyüyür', 'Sıfır boş mərtəbəni qoruyur'], say: ['Rəqəmin yerini tap, mərtəbə qiymətini müəyyən et və sıfırın rolunu unutma.'], seconds: 10 }
    ]
  });
}

function offlineShort(lesson, topic, grade, variant) {
  const scenes = variant === 0 ? [
    { type: 'board', heading: 'Bir rəqəm, fərqli dəyər', say: ['Yeddi rəqəmi birlərdə olsa yeddi, minliklərdə olsa yeddi mindir.'], shapes: [{ kind: 'figure', x: 18, y: 150, size: 16, pose: 'think' }, { kind: 'counter', x: 59, y: 70, from: 7, to: 7000, seconds: 5, size: 9 }, { kind: 'text', x: 59, y: 39, text: '7 → 7 000', size: 12, color: 'yellow' }] },
    { type: 'board', heading: 'Baxdığı yer vacibdir', say: ['Rəqəmin mərtəbəsi onun qiymətini müəyyən edir.'], shapes: [{ kind: 'ground', y: 150 }, { kind: 'figure', x: 20, y: 150, size: 15, pose: 'think' }, { kind: 'stairs', x: 32, y: 143, w: 57, h: 43, steps: 5, color: 'blue' }, { kind: 'counter', x: 62, y: 76, from: 1, to: 10000, seconds: 5, size: 9 }] },
    { type: 'board', heading: 'Onluq sistem', say: ['Hər sola keçəndə mərtəbə on dəfə böyüyür.'], shapes: [{ kind: 'bar', x: 30, y: 148, w: 12, h: 16, value: 1, label: 'təklik', fill: 'blue' }, { kind: 'bar', x: 50, y: 148, w: 12, h: 32, value: 10, label: 'onluq', fill: 'purple' }, { kind: 'bar', x: 70, y: 148, w: 12, h: 50, value: 100, label: 'yüzlük', fill: 'yellow' }] },
    { type: 'board', heading: 'Qiymət böyüyür', say: ['Hər addımda mərtəbə on dəfə böyüyür.'], shapes: [{ kind: 'stairs', x: 22, y: 145, w: 64, h: 50, steps: 5, color: 'yellow' }, { kind: 'figure', x: 16, y: 150, size: 15, pose: 'climb' }, { kind: 'counter', x: 63, y: 75, from: 10, to: 10000, seconds: 5, size: 9 }] },
    { type: 'board', heading: 'Sola keç', say: ['Rəqəmi soldakı mərtəbəyə köçürəndə qiyməti on dəfə artır.'], shapes: [{ kind: 'figure', x: 17, y: 150, size: 15, pose: 'run' }, { kind: 'arrow', x1: 35, y1: 85, x2: 82, y2: 65, color: 'yellow' }, { kind: 'counter', x: 59, y: 106, from: 7, to: 7000, seconds: 5, size: 9 }] },
    { type: 'summary', heading: 'Yadda saxla', points: ['Mərtəbəni müəyyən et', 'Qiymətini söylə'], say: ['Ədədin görünüşü ilə rəqəmin qiymətini qarışdırma.'] }
  ] : [
    { type: 'board', heading: 'Sıfır nə edir?', say: ['Sıfır mərtəbədə rəqəm olmadığını göstərib sonrakıları yerində saxlayır.'], shapes: [{ kind: 'figure', x: 15, y: 150, size: 15, pose: 'walk' }, { kind: 'text', x: 56, y: 65, text: '3 508', size: 14, color: 'yellow' }, { kind: 'counter', x: 58, y: 100, from: 3000, to: 3508, seconds: 5, size: 9 }, { kind: 'bar', x: 78, y: 145, w: 10, h: 18, value: 8, label: 'təklik', fill: 'yellow' }] },
    { type: 'board', heading: 'Boş onluq', say: ['Bu ədəddə onluq yoxdur, ona görə sıfır həmin yeri tutur.'], shapes: [{ kind: 'text', x: 50, y: 44, text: '3 508', size: 16, color: 'white' }, { kind: 'circle', cx: 54, cy: 44, r: 6, color: 'red', to: 360, step: 0 }, { kind: 'figure', x: 20, y: 150, size: 16, pose: 'think' }, { kind: 'counter', x: 58, y: 95, from: 0, to: 500, seconds: 4, size: 9 }] },
    { type: 'board', heading: 'Sıfırı silmə', say: ['Sıfır olmasa rəqəmlər yer dəyişmiş kimi görünər.'], shapes: [{ kind: 'text', x: 50, y: 44, text: '3 508', size: 16, color: 'yellow' }, { kind: 'figure', x: 20, y: 150, size: 16, pose: 'think' }, { kind: 'circle', cx: 54, cy: 44, r: 7, color: 'red', to: 360 }, { kind: 'counter', x: 58, y: 95, from: 0, to: 500, seconds: 4, size: 9 }] },
    { type: 'board', heading: 'Ədədi aç', say: ['Mərtəbə qiymətlərini toplayıb başlanğıc ədədi yenidən qururuq.'], shapes: [{ kind: 'counter', x: 49, y: 63, from: 0, to: 3508, seconds: 5, size: 10 }, { kind: 'stairs', x: 20, y: 144, w: 66, h: 45, steps: 5, color: 'yellow' }, { kind: 'figure', x: 15, y: 150, size: 15, pose: 'climb' }], lines: [{ text: '3 000 + 500 + 8 = 3 508', step: 0, check: { expr: '3000+500+8', equals: 3508 } }] },
    { type: 'summary', heading: 'Tam dərs kanalda', points: ['Sıfır yeri qoruyur', 'Rəqəmin yeri qiymətini göstərir'], say: ['Tam izahı kanalımızdakı dərsdə öyrən.'] }
  ];
  return repairMojibake({ seoTitle: `${variant === 0 ? 'Rəqəmin mərtəbə qiyməti' : 'Sıfırın gizli işi'} #shorts`, scenes });
}

async function writeShort(lesson, topic, grade, variant = 0) {
  if (process.env.LESSON_OFFLINE === '1') return offlineShort(lesson, topic, grade, variant);
  let short; let errors = ['not generated']; let fix = '';
  for (let attempt = 0; attempt < 3 && errors.length; attempt++) {
    short = await completeJSON(`Bu dərsdən 45-55 saniyəlik şaquli YouTube Shorts hazırla (Azərbaycan dilində).
Dərs: ${SUBJECT}, ${grade}-ci sinif, "${topic}".
Dərsin səhnələri: ${JSON.stringify(lesson.scenes.map(({ seconds, ...x }) => x)).slice(0, 9000)}
Tələblər: 5-7 səhnə, ümumi danışıq 110-140 söz. ÜSLUB: 3Blue1Brown kimi - qara lövhə, hərəkət edən fiqurlar və rəqəmlər, demək olar ki, mətn yox.
Səhnələrin ən azı 70%-i "board" (Kimyada "reaction" da) olsun, ən azı biri çöp adam (figure) səhnəsi olsun; hər board-da 4-7 addım, fiqurlar addım-addım çəkilsin, bərabərliklər fiqur simvolları ilə yazılsın.
1-ci səhnə ilk 2 saniyədə tutan hook: board üzərində sual ("[seg] = ?" kimi) + qısa (8-15 söz) təəccüblü sual, salamsız.
Dərsin ən maraqlı 1 məsələsini vizual həll et. Son səhnə (summary, 1-2 qısa sətir): "Tam dərs kanalımızda" çağırışı.
Rəqəmlər SƏHVSİZ olsun, hər hesablamanı checks-də yaz.
${SCHEMA}
${fix}
Return JSON: {"seoTitle":"Shorts başlığı (<= 80 simvol)","scenes":[...]}`, { maxTokens: 7000, temperature: 0.6, mock: () => ({ scenes: [] }) });
    errors = validate(short, 5);
    if (errors.length) fix = `ƏVVƏLKİ CƏHDDƏ SƏHVLƏR: ${errors.slice(0, 10).join('; ')}`;
  }
  if (errors.length && repair(short, 5)) errors = [];
  if (errors.length) throw new Error(`Short failed verification: ${errors.slice(0, 3).join(' | ')}`);
  return short;
}

async function main() {
  const cur = await readJson(CUR_FILE, null);
  if (!cur?.[SUBJECT]) throw new Error(`curriculum has no subject ${SUBJECT}`);
  const prog = await readJson(PROG_FILE, {});
  const p = prog[SUBJECT] || { grade: cur[SUBJECT].startGrade, index: 0 };
  let grade = envNum(process.env.LESSON_GRADE) ?? p.grade;
  let index = envNum(process.env.LESSON_INDEX) ?? p.index;
  let topics = await topicList(cur, SUBJECT, grade);
  if (index >= topics.length) { grade += 1; index = 0; if (grade > 11) throw new Error(`${SUBJECT}: bütün siniflər bitib`); topics = await topicList(cur, SUBJECT, grade); }
  const topic = process.env.LESSON_OFFLINE === '1' ? String.fromCodePoint(0x004e,0x0061,0x0074,0x0075,0x0072,0x0061,0x006c,0x0020,0x0259,0x0064,0x0259,0x0064,0x006c,0x0259,0x0072,0x0020,0x0076,0x0259,0x0020,0x006d,0x0259,0x0072,0x0074,0x0259,0x0062,0x0259,0x0020,0x0071,0x0069,0x0079,0x006d,0x0259,0x0074,0x0069) : topics[index];
  const prev = topics.slice(Math.max(0, index - 3), index);
  console.log('[1/8] topic...');
  console.log(`   -> ${SUBJECT} ${grade}-ci sinif, ${index + 1}/${topics.length}: ${topic}`);

  console.log('[2/8] writing lesson...');
  const lesson = process.env.LESSON_OFFLINE === '1' ? offlineLesson(topic) : await writeLesson(topic, grade, prev);
  let errors = validate(lesson, 10);
  if (errors.length && repair(lesson, 10)) errors = [];
  if (errors.length) console.warn(`   [check] final: ${errors.slice(0, 6).join(' | ')}`);
  if (errors.length) throw new Error(`Lesson failed verification: ${errors.slice(0, 5).join(' | ')}`);
  console.log(`   -> ${lesson.scenes.length} scenes, all calculations verified`);

  const work = await mkdtemp(path.join(tmpdir(), 'lesson-'));
  try {
    if (!existsSync(path.join(REMOTION_DIR, 'node_modules', 'remotion'))) throw new Error(`Remotion is not installed in ${REMOTION_DIR} - run DERS_QUR.bat`);
    console.log('[4/8] recording voice...');
    console.log('[5/8] animating lesson (Remotion)...');
    const final = await renderScenes(lesson.scenes, 'Lesson', work, 'long', lesson.title, grade);
    const longVoice = voiceUsed; const longAnim = animUsed;
    console.log('[6/8] making the Shorts version...');
    const shorts = [];
    for (let variant = 0; variant < 2; variant++) {
      try {
        const shortTopic = `${topic}; angle: ${variant === 0 ? 'why place value changes a digit' : 'how zero holds a place in a number'}`;
        const short = await writeShort(lesson, shortTopic, grade, variant);
        const shortFinal = await renderScenes(short.scenes, 'LessonShort', work, `short-${variant + 1}`, lesson.title, grade);
        shorts.push({ short, final: shortFinal, variant });
      } catch (e) {
        console.warn(`   [short ${variant + 1}] skipped: ${e.message.slice(0, 300)}`);
      }
    }
    if (shorts.length < 2) throw new Error(`Only ${shorts.length} Shorts passed generation; two are required.`);
    console.log('[7/8] saving...');
    const outDir = OUT_DIR;
    await mkdir(outDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const base = path.join(outDir, `${stamp}-long`);
    const thumbnailReview = await generateLessonThumbnail({ work, outBase: base, subject: SUBJECT, grade, lessonNumber: index + 1, title: topic });
    await copyFile(final, `${base}.mp4`);
    const seo = {
      title: (lesson.seoTitle || `${SUBJECT} ${grade}-ci sinif: ${topic}`).slice(0, 95),
      description: `${lesson.description || ''}\n\n${SUBJECT} · ${grade}-ci sinif · Mövzu ${index + 1}: ${topic}\n\n#${SUBJECT.toLowerCase()} #${grade}cisinif #dərs`,
      tags: [SUBJECT, `${grade}-ci sinif`, topic, 'dərs', 'izah'], hashtags: [], commentCta: 'Sualın varsa, şərhdə yaz!'
    };
    await writeFile(`${base}.json`, JSON.stringify({ topicInfo: { topic, subject: SUBJECT, grade, index, voice: longVoice, anim: longAnim, parent: process.env.PARENT_JOB || null }, seo, thumbnailReview, script: { scenes: lesson.scenes } }, null, 2));
    for (const { short, final: shortFinal, variant } of shorts) {
      const sb = path.join(outDir, `${stamp}-short-${variant + 1}`);
      await copyFile(shortFinal, `${sb}.mp4`);
      await ffmpeg(['-ss', '1', '-i', shortFinal, '-frames:v', '1', '-q:v', '3', `${sb}-thumb-A.jpg`]);
      const sseo = { title: (short.seoTitle || `${topic} — 1 dəqiqədə`).slice(0, 95), description: `${SUBJECT} · ${grade}-ci sinif: ${topic}\nTam dərs kanalımızda!\n\n#shorts #${SUBJECT.toLowerCase()} #dərs`,
        tags: [SUBJECT, topic, 'shorts', 'dərs'], hashtags: [], commentCta: '' };
      await writeFile(`${sb}.json`, JSON.stringify({ topicInfo: { topic, subject: SUBJECT, grade, index, isShort: true, shortNumber: variant + 1, voice: voiceUsed, anim: animUsed, parent: process.env.PARENT_JOB || null }, seo: sseo, script: { scenes: short.scenes } }, null, 2));
      console.log(`   -> short saved to ${OUT_REL}/${stamp}-short-${variant + 1}.mp4`);
    }
    console.log(`[8/8] ${SUBJECT} ${grade}: ${topic}`);
    console.log(`   -> saved to ${OUT_REL}/${stamp}-long.mp4`);
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((e) => { console.error('[pipeline] FAILED:', e.message); process.exit(1); });
