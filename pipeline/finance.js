// Finance Secrets Short: original stickman animation with natural American-English narration.
//   node pipeline/finance.js            (env: FIN_TOPIC, VIDEO_BRIEF, FEEDBACK, PARENT_JOB)
// Writes out/lessons/<stamp>-fin-short.mp4 (+ .json, -thumb-A.jpg) - the bot picks it up like a lesson.
import 'dotenv/config';
import { mkdtemp, writeFile, mkdir, copyFile, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { completeJSON } from './lib/llm.js';
import { ffmpeg, probeDuration, probeMedia } from './lib/ffmpeg.js';
import { geminiRaw } from './lib/gemini.js';
import { musicFor } from './lib/music.js';
import { teacherVoice } from './lib/teacherVoice.js';
import { synthesize } from './lib/tts.js';
import { authorStory, writeSceneCode, installScenes } from './gen-scenes.js';

const REMOTION_DIR = path.resolve(process.env.REMOTION_DIR || path.join('..', '..', 'remotion-video'));
const OUT_DIR = path.resolve(process.env.LESSON_OUT_DIR || path.join('out', 'lessons'));
const HISTORY = path.resolve(process.env.FIN_HISTORY || path.join('data', 'finance-history.json'));
const KINDS = ['jar', 'figure', 'trend', 'ladder', 'stairs', 'bar', 'coin', 'pile', 'ball', 'ground', 'platform', 'terrain', 'counter', 'text',
  'line', 'arrow', 'circle', 'rect', 'polygon', 'point', 'graph'];

async function financeVoice(texts, work) {
  try { return await teacherVoice(texts, work, 'finance-voice'); }
  catch (error) {
    const voice = process.env.FIN_EDGE_VOICE || 'en-US-AndrewMultilingualNeural';
    console.warn(`   [voice] Gemini finance voice unavailable (${String(error.message).slice(0, 120)}) - using Edge (${voice})`);
    const wavs = [];
    for (const [i, text] of texts.entries()) {
      const mp3 = path.join(work, `finance-voice-edge-${i}.mp3`);
      await synthesize(text, mp3, { voice, rate: '-5%' });
      const wav = path.join(work, `finance-voice-edge-${i}.wav`);
      await ffmpeg(['-i', mp3, '-ar', '24000', '-ac', '1', wav]);
      wavs.push(wav);
    }
    return { wavs, model: `Edge (${voice})` };
  }
}

// The model does NOT draw: it picks ready-made RECIPES (clear, big, proven layouts) and fills in the words and numbers.
const STYLE = `STYLE: pure black screen, ONE gold glowing stick-figure hero who appears in every scene, natural American-English narration and short English captions.
The viewer must understand the story with the sound off. So every scene shows ONE literal cause-and-effect picture: money going into a jar, a person climbing stairs while the money counter grows, two people side by side with different results, a chart that dips and recovers.
Never use generic headings like "The Problem" / "The Struggle" / "The Result": the heading is a concrete 2-4 word phrase ("$5 a day", "Same salary", "One bad day").`;

const CFPB_SOURCE = 'https://www.consumerfinance.gov/an-essential-guide-to-building-an-emergency-fund/';
const OFFLINE_FINANCE = (topic) => ({
  topic,
  seoTitle: 'One Surprise Bill Can Change Everything #shorts',
  description: `A small emergency cushion can help a surprise expense stay a one-time problem. Based on CFPB consumer guidance; general education, not personal financial advice. ${CFPB_SOURCE}\n#personalfinance #saving #shorts`,
  tags: ['emergency fund', 'personal finance', 'saving', 'money habits', 'financial education', 'shorts'],
  sources: [CFPB_SOURCE],
  scenes: [
    { heading: 'The surprise', seconds: 7, narration: 'A sudden repair can arrive before payday, when every dollar already has a job.', picture: 'A receipt slams onto a road as the hero runs toward it.', captions: [{ text: 'A surprise bill', from: 0.2, to: 2.9 }, { text: 'Before payday', from: 3.1, to: 6.4 }, { text: 'Every dollar is spoken for', from: 6.5, to: 9.2 }] },
    { heading: 'The costly patch', seconds: 7, narration: 'Putting it on credit may solve today’s problem, while interest and fees can make repayment harder.', picture: 'The hero pushes an oversized card that drags a heavy chain.', captions: [{ text: 'Credit can help now', from: 0.2, to: 2.9 }, { text: 'Interest adds weight', from: 3.1, to: 6.5 }, { text: 'Repayment gets heavier', from: 6.6, to: 10.2 }] },
    { heading: 'A buffer helps', seconds: 7, narration: 'The CFPB explains that emergency savings can reduce reliance on credit or loans for a shock.', picture: 'A gold reserve catches the falling bill before it hits the hero.', captions: [{ text: 'Savings absorb a shock', from: 0.2, to: 2.9 }, { text: 'Less pressure to borrow', from: 3.1, to: 6.5 }, { text: 'A cushion buys breathing room', from: 6.6, to: 12.3 }] },
    { heading: 'Start small', seconds: 7, narration: 'Start with an amount that fits your budget, then rebuild the cushion after you use it.', picture: 'The hero places coins one by one to build a glowing safety wall.', captions: [{ text: 'Start with what fits', from: 0.2, to: 2.9 }, { text: 'Rebuild as you can', from: 3.1, to: 6.5 }, { text: 'At a pace that fits', from: 6.6, to: 12.5 }] }
  ]
});

const OFFLINE_SCENE_CODES = [
`export default function Scene({ t, K }) {
 const p = K.ease(Math.min(1, t / 1.5)); const billY = 50 + p * 45;
 return <g>
  <defs><linearGradient id="storm" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#30151d"/><stop offset="1" stopColor="#08090f"/></linearGradient></defs>
  <rect x="0" y="56" width="100" height="122" fill="url(#storm)"/><path d="M0 146 Q28 139 48 148 T100 143" fill="none" stroke="#596170" strokeWidth="1"/>
  <path d="M75 56 L68 82 L78 76 L71 99" fill="none" stroke="#ff5a6c" strokeWidth="1.2" opacity={0.45 + 0.35 * Math.sin(t * 7)}/>
  <K.Figure x={18 + 20 * K.ease(Math.min(1,t/2))} y={147} size={18} pose={t < 1.7 ? 'run' : 'sad'} t={t} color="#ffc83d"/>
  <g transform={"translate(67 " + billY + ") rotate(" + (Math.sin(t*2)*7) + ")"}><rect x="-12" y="-10" width="24" height="17" rx="1" fill="#f1f1ed" stroke="#ff697a" strokeWidth="1"/><path d="M-8 -4 H8 M-8 0 H2" stroke="#983b4a" strokeWidth="0.8"/><circle cx="7" cy="4" r="1.8" fill="#ffc83d"/></g>
  <circle cx="67" cy="141" r={2 + p*5} fill="none" stroke="#ff697a" opacity={0.75-p*0.4}/>
 </g>;
}`,
`export default function Scene({ t, K }) {
 const drift = Math.sin(t*1.8)*2; const chain = Array.from({length:8},(_,i)=><ellipse key={i} cx={42+i*4} cy={127+Math.sin(t*2+i*.7)*1.6} rx="2.7" ry="1.25" transform={"rotate(-18 " + (42+i*4) + " " + (127+Math.sin(t*2+i*.7)*1.6) + ")"} fill="none" stroke="#ff6473" strokeWidth=".7"/>);
 return <g><rect x="0" y="58" width="100" height="120" fill="#0b0a10"/><path d="M0 151 H100" stroke="#5b5360" strokeWidth="1"/>
  <K.Figure x={19+drift} y={151} size={18} pose="push" t={t} color="#ffc83d"/>
  <g transform={"translate("+(48+drift)+" "+(99+Math.sin(t*2)*2)+") rotate("+(-5+Math.sin(t)*4)+")"}><rect x="-20" y="-13" width="40" height="25" rx="3" fill="#151d2d" stroke="#6ac8ff" strokeWidth="1.2" style={{filter:K.glow('#6ac8ff')}}/><rect x="-15" y="-7" width="19" height="2" fill="#9be4ff" opacity=".8"/><rect x="-15" y="-2" width="28" height="1.5" fill="#5f718c"/><circle cx="14" cy="6" r="2.5" fill="#ffc83d"/><path d="M-13 13 v5 M13 13 v5" stroke="#a1acbc" strokeWidth="1"/></g>
  {chain}<path d="M71 81 Q84 87 78 100 M78 100 l-4 -4 M78 100 l4 -4" fill="none" stroke="#ff6473" strokeWidth="1" opacity={.45+.4*Math.sin(t*3)}/>
 </g>;
}`,
`export default function Scene({ t, K }) {
 const rise = K.ease(Math.min(1,t/3)); const bill = 76-rise*39;
 return <g><defs><radialGradient id="safe"><stop stopColor="#14352a"/><stop offset="1" stopColor="#070b10"/></radialGradient></defs><rect y="58" width="100" height="120" fill="url(#safe)"/>
  <path d="M0 150 H100" stroke="#6b857e" strokeWidth="1"/>
  <path d={"M50 75 L"+(70-rise*4)+" 88 V112 Q69 134 50 143 Q31 134 30 112 V88 Z"} fill="#124b38" stroke="#6ef0b1" strokeWidth="1.1" style={{filter:K.glow('#35d98e')}}/>
  <path d="M50 88 L52 99 L62 100 L54 107 L57 118 L50 112 L43 118 L46 107 L38 100 L48 99 Z" fill="#b8ffe0" opacity={.45+.3*Math.sin(t*2)}/>
  <g transform={"translate(78 "+bill+") rotate(10)"}><rect x="-7" y="-8" width="14" height="12" rx="1" fill="#f2f2ed" stroke="#ffc83d"/><path d="M-4 -3 H4 M-4 0 H1" stroke="#7d724d" strokeWidth=".6"/></g>
  <K.Figure x={13+rise*7} y={150} size={17} pose={t<2?'walk':'think'} t={t} color="#ffc83d"/>
 </g>;
}`,
`export default function Scene({ t, K }) {
 const n=Math.min(8,Math.floor(t*1.4)); const climb=K.pathAt([[12,150],[30,140],[47,126],[64,112],[82,94]],K.ease(Math.min(1,t/5)));
 return <g><rect y="58" width="100" height="120" fill="#101018"/><defs><linearGradient id="dawn" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#30220f"/><stop offset="1" stopColor="#111a22"/></linearGradient></defs>
  <path d="M0 151 H100" stroke="#a18760" strokeWidth="1"/><path d="M10 151 L27 139 L43 139 L58 126 L74 126 L90 108 L100 108 V151 Z" fill="url(#dawn)" stroke="#ffc83d" strokeWidth=".6"/>
  <K.Figure x={climb[0]} y={climb[1]} size={16} pose="climb" t={t} color="#ffc83d"/>
  {Array.from({length:n},(_,i)=><K.Coin key={i} x={31+(i%4)*14} y={146-Math.floor(i/4)*7-(i%2)*2} r={2.8} label="$" opacity={.9}/>)}
  <circle cx="81" cy="78" r={9+Math.sin(t*1.3)*1.4} fill="none" stroke="#ffc83d" strokeWidth=".8" opacity=".8" style={{filter:K.glow('#ffc83d')}}/>
  <path d="M73 78 H89 M81 70 V86" stroke="#ffc83d" strokeWidth=".6"/>
 </g>;
}`
];

const SCHEMA = `Write 4-5 scenes. Each scene is one RECIPE (pick the best for the idea) with its numbers:
 {"recipe":"jar","heading":"$5 a day","captions":["Save $5 every day","Day 365: $1,825"],"from":0,"to":1825,"prefix":"$","startLabel":"Day 1","endLabel":"Day 365","coinLabel":"$5"}
     -> a big glass jar fills with gold coins while a counter ticks from "from" to "to"; hero stands beside it.
 {"recipe":"climb","heading":"Ten years later","captions":["Same $5 a day","Climbing..."],"from":0,"to":100000,"prefix":"$","startLabel":"Year 1","endLabel":"Year 10"}
     -> hero climbs a long staircase while the money counter grows with every step.
 {"recipe":"compare","heading":"Same salary","captions":["Two people","One saves $5 a day"],"leftLabel":"Him","rightLabel":"You","leftValue":0,"rightValue":1825,"prefix":"$","leftPose":"sad","rightPose":"cheer"}
     -> two figures side by side, a bar grows next to each with its money counter on top; the hero is always the right one.
 {"recipe":"chart","heading":"One bad day","captions":["It hurts","...then it recovers"],"series":[3,4,5,6,7,6,3,4,6,8,10,12,15],"startLabel":"Day 1","endLabel":"Year 5"}
     -> a stock-style line draws itself (red where it falls, gold where it rises) with the hero riding it; series = 10-20 numbers.
 {"recipe":"leak","heading":"Where it goes","captions":["Money slips away","$4,200 a year on small stuff"],"from":4200,"to":0,"prefix":"$","startLabel":"Payday","endLabel":"Gone"}
     -> a jar fills the other way: coins DRAIN out of the bottom while the counter falls (hidden spending).
 {"recipe":"snowball","heading":"Compound interest","captions":["Small at first","Then it rolls by itself"],"from":100,"to":50000,"prefix":"$","startLabel":"Year 1","endLabel":"Year 30"}
     -> a snowball rolls down a slope and grows bigger and bigger with a counter.
 {"recipe":"push","heading":"Hard now, easy later","captions":["Pushing up the hill","Then it rolls for you"],"label":"$"}
     -> hero pushes a heavy crate up a hill, at the top the crate rolls down the other side by itself.
 {"recipe":"fork","heading":"Two paths","captions":["Spend it all","Invest it"],"leftLabel":"$0","rightLabel":"$250,000"}
     -> a road splits; the gray path ends in nothing, the gold path rises to a coin pile; the hero chooses the gold one.
 {"recipe":"streak","heading":"30 days","captions":["Show up daily","Habit = wealth"],"days":30,"prefix":"Day "}
     -> a calendar grid lights up day after day with a "Day N" counter (consistency).
 {"recipe":"ladders","heading":"Excuses vs action","captions":["Excuses: short ladder","Action: climbs higher"],"leftLabel":"Excuses","rightLabel":"Action"}
     -> two ladders, a short gray one and a tall gold one; the hero climbs the gold one to the top.
 {"recipe":"bars","heading":"It multiplies","captions":["Each year bigger","10x in 20 years"],"values":[1,2,4,8,16],"labels":["Y1","Y5","Y10","Y15","Y20"],"prefix":"$","unit":"k"}
     -> 3-6 bars grow one after another, each taller (growth/compounding/comparison over time).
 {"recipe":"race","heading":"Slow beats fast","captions":["He sprints, then quits","You never stop"],"leftLabel":"Him","rightLabel":"You"}
     -> two runners on two tracks: the gray one sprints then stops, the gold hero keeps steady and wins.
 {"recipe":"finale","heading":"Start today","captions":["Small steps","Big freedom"],"endValue":"$100,000"}
     -> hero cheering next to a big coin pile, final big number; use ONLY as the last scene.
Rules: captions = 1-3 captions of 1-6 words, shown one at a time in order. Numbers must be real/consistent with the research and with the captions. Use a DIFFERENT recipe for every scene (never the same one twice) and choose the metaphor that fits the idea best. The first scene must show the hook (what is at stake) in a picture.`;

// ---- recipe -> board scene ------------------------------------------------------------------
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
const txt = (x, y, text, step, color = 'white', size = 6) => ({ kind: 'text', x, y, text: String(text).slice(0, 14), size, italic: false, color, step });
function build(r) {
  const caps = (Array.isArray(r.captions) ? r.captions : []).map((c) => String(c)).filter(Boolean).slice(0, 3);
  const lines = caps.map((text, step) => ({ text, step }));
  const last = Math.max(0, caps.length - 1);
  const pre = r.prefix ? String(r.prefix).slice(0, 2) : '';
  const sh = [{ kind: 'ground', y: 150, x1: 0, x2: 100, step: 0 }];
  let secs = 6;
  switch (r.recipe) {
    case 'jar': {
      secs = 6;
      sh.push({ kind: 'figure', x: 16, y: 150, size: 16, color: 'yellow', pose: 'stand', step: 0 });
      sh.push({ kind: 'jar', x: 60, y: 150, w: 50, h: 56, seconds: secs - 1.2, coinLabel: r.coinLabel || '$5', step: Math.min(1, last) });
      sh.push({ kind: 'counter', x: 55, y: 84, from: num(r.from, 0), to: num(r.to, 1825), prefix: pre, seconds: secs - 1.4, size: 9, color: 'yellow', step: Math.min(1, last) });
      if (r.startLabel) sh.push(txt(25, 166, r.startLabel, 0, 'gray'));
      if (r.endLabel) sh.push(txt(75, 166, r.endLabel, Math.min(1, last), 'yellow'));
      break;
    }
    case 'climb': {
      secs = 7;
      sh.push({ kind: 'stairs', x: 4, y: 150, w: 92, h: 78, steps: 14, color: 'white', step: 0 });
      sh.push({ kind: 'figure', x: 8, y: 150, size: 15, color: 'yellow', pose: 'stand', step: 0 });
      sh.push({ kind: 'figure', x: 8, y: 150, size: 15, color: 'yellow', pose: 'climb', path: [[30, 134], [52, 110], [74, 88], [91, 72]], seconds: secs - 2, endPose: 'cheer', step: Math.min(1, last) });
      sh.push({ kind: 'counter', x: 36, y: 90, from: num(r.from, 0), to: num(r.to, 100000), prefix: pre, seconds: secs - 2, size: 9, color: 'yellow', step: Math.min(1, last) });
      if (r.startLabel) sh.push(txt(14, 166, r.startLabel, 0, 'gray'));
      if (r.endLabel) sh.push(txt(86, 166, r.endLabel, Math.min(1, last), 'yellow'));
      break;
    }
    case 'compare': {
      secs = 6.5;
      const lv = num(r.leftValue, 0), rv = num(r.rightValue, 1000), mx = Math.max(lv, rv, 1);
      sh.push({ kind: 'figure', x: 30, y: 150, size: 16, color: 'gray', pose: r.leftPose || 'sad', label: String(r.leftLabel || 'Him').slice(0, 10), step: 0 });
      sh.push({ kind: 'figure', x: 72, y: 150, size: 16, color: 'yellow', pose: r.rightPose || 'cheer', label: String(r.rightLabel || 'You').slice(0, 10), step: 0 });
      sh.push({ kind: 'bar', x: 6, y: 150, w: 10, h: Math.max(2, (lv / mx) * 52), fill: 'gray', step: Math.min(1, last) });
      sh.push({ kind: 'bar', x: 88, y: 150, w: 10, h: Math.max(2, (rv / mx) * 52), fill: 'yellow', step: Math.min(1, last) });
      sh.push({ kind: 'counter', x: 22, y: 84, from: 0, to: lv, prefix: pre, seconds: 3, size: 8, color: 'gray', step: Math.min(1, last) });
      sh.push({ kind: 'counter', x: 74, y: 84, from: 0, to: rv, prefix: pre, seconds: 3, size: 8, color: 'yellow', step: Math.min(1, last) });
      break;
    }
    case 'chart': {
      secs = 7;
      const ser = (Array.isArray(r.series) ? r.series : []).map(Number).filter(Number.isFinite);
      const series = ser.length >= 6 ? ser.slice(0, 24) : [3, 4, 5, 6, 7, 6, 3, 4, 6, 8, 10, 12, 15];
      sh.splice(0, 1, { kind: 'ground', y: 150, x1: 0, x2: 100, step: 0 });
      sh.push({ kind: 'trend', x: 4, y: 68, w: 92, h: 72, series, seconds: secs - 1, rider: { at: series.length - 1, pose: 'cheer', color: 'yellow' }, step: 0 });
      if (r.startLabel) sh.push(txt(18, 166, r.startLabel, 0, 'gray'));
      if (r.endLabel) sh.push(txt(82, 166, r.endLabel, last, 'yellow'));
      break;
    }
    case 'leak': {
      secs = 6;
      sh.push({ kind: 'figure', x: 16, y: 150, size: 16, color: 'yellow', pose: 'sad', step: 0 });
      sh.push({ kind: 'jar', x: 60, y: 150, w: 50, h: 52, drain: true, seconds: secs - 1.2, step: Math.min(1, last) });
      sh.push({ kind: 'counter', x: 55, y: 78, from: num(r.from, 4200), to: num(r.to, 0), prefix: pre, seconds: secs - 1.4, size: 9, color: 'red', step: Math.min(1, last) });
      break;
    }
    case 'snowball': {
      secs = 7;
      sh.splice(0, 1, { kind: 'terrain', points: [[0, 100], [100, 148]], bottom: 180, id: 'sl', step: 0 });
      sh.push({ kind: 'ball', x: 6, y: 100, x2: 80, r: 2, r2: 11, seconds: secs - 2, step: Math.min(1, last) });
      sh.push({ kind: 'figure', x: 8, y: 150, size: 15, color: 'yellow', pose: 'run', path: [[60, 150]], seconds: secs - 2, step: Math.min(1, last) });
      sh.push({ kind: 'counter', x: 30, y: 80, from: num(r.from, 100), to: num(r.to, 50000), prefix: pre, seconds: secs - 2, size: 9, color: 'yellow', step: Math.min(1, last) });
      break;
    }
    case 'push': {
      secs = 8;
      sh.splice(0, 1, { kind: 'terrain', points: [[0, 140], [45, 90], [100, 140]], bottom: 180, id: 'hl', step: 0 });
      sh.push({ kind: 'crate', x: 24, y: 114, w: 14, path: [[42, 92]], seconds: 3, label: String(r.label || '$'), step: 0 });
      sh.push({ kind: 'crate', x: 42, y: 92, w: 14, path: [[75, 122], [92, 138]], seconds: 3, label: String(r.label || '$'), step: Math.min(1, last) });
      sh.push({ kind: 'figure', x: 14, y: 124, size: 15, color: 'yellow', pose: 'push', path: [[30, 104]], seconds: 3, endPose: 'cheer', step: 0 });
      break;
    }
    case 'fork': {
      secs = 7;
      sh.push({ kind: 'line', x1: 50, y1: 150, x2: 50, y2: 120, color: 'white', step: 0 });
      sh.push({ kind: 'line', x1: 50, y1: 120, x2: 18, y2: 100, color: 'gray', step: 0 });
      sh.push({ kind: 'line', x1: 50, y1: 120, x2: 82, y2: 84, color: 'yellow', step: 0 });
      sh.push(txt(18, 90, r.leftLabel || '$0', 0, 'gray', 7));
      sh.push({ kind: 'pile', x: 82, y: 84, w: 10, count: 10, step: Math.min(1, last) });
      sh.push(txt(80, 66, r.rightLabel || '$250,000', Math.min(1, last), 'yellow', 7));
      sh.push({ kind: 'figure', x: 50, y: 150, size: 14, color: 'yellow', pose: 'walk', path: [[50, 120], [82, 84]], seconds: 4, endPose: 'cheer', step: Math.min(1, last) });
      break;
    }
    case 'streak': {
      secs = 7;
      sh.push({ kind: 'grid', x: 8, y: 80, w: 84, h: 56, cols: 10, rows: 3, seconds: secs - 2, step: 0 });
      sh.push({ kind: 'counter', x: 50, y: 150, from: 1, to: num(r.days, 30), prefix: r.prefix || 'Day ', seconds: secs - 2, size: 9, color: 'yellow', step: 0 });
      break;
    }
    case 'ladders': {
      secs = 7;
      sh.push({ kind: 'ladder', x: 14, y: 150, w: 16, h: 40, rungs: 6, color: 'gray', step: 0 });
      sh.push({ kind: 'ladder', x: 64, y: 150, w: 16, h: 82, rungs: 12, color: 'yellow', step: 0 });
      sh.push(txt(22, 166, r.leftLabel || 'Excuses', 0, 'gray', 5));
      sh.push(txt(72, 166, r.rightLabel || 'Action', 0, 'yellow', 5));
      sh.push({ kind: 'figure', x: 50, y: 150, size: 14, color: 'yellow', pose: 'climb', path: [[72, 148], [72, 110], [72, 72]], seconds: 4.5, endPose: 'cheer', step: Math.min(1, last) });
      break;
    }
    case 'bars': {
      secs = 7;
      const vals = (Array.isArray(r.values) ? r.values : [1, 2, 4, 8, 16]).map(Number).filter(Number.isFinite).slice(0, 6);
      const mx = Math.max(...vals, 1); const m = vals.length; const bw = 84 / m - 3;
      vals.forEach((v, i) => sh.push({ kind: 'bar', id: `b${i}`, x: 8 + i * (84 / m), y: 150, w: bw, h: Math.max(3, (v / mx) * 80), fill: i === m - 1 ? 'yellow' : 'white', value: `${pre}${v}${r.unit || ''}`, label: Array.isArray(r.labels) ? String(r.labels[i] || '') : '', seconds: 1.2, step: Math.min(1, last) }));
      break;
    }
    case 'race': {
      secs = 8;
      sh.push({ kind: 'ground', y: 112, x1: 0, x2: 100, color: 'gray', step: 0 });
      sh.push({ kind: 'figure', x: 8, y: 112, size: 13, color: 'gray', pose: 'run', path: [[50, 112], [52, 112]], seconds: 2.5, endPose: 'sad', label: r.leftLabel || 'Him', step: 0 });
      sh.push({ kind: 'figure', x: 8, y: 150, size: 13, color: 'yellow', pose: 'walk', path: [[88, 150]], seconds: 5.5, endPose: 'cheer', label: r.rightLabel || 'You', step: 0 });
      break;
    }
    default: { // finale
      secs = 6;
      sh.push({ kind: 'figure', x: 28, y: 150, size: 19, color: 'yellow', pose: 'cheer', step: 0 });
      sh.push({ kind: 'pile', x: 72, y: 150, w: 22, count: 16, step: 0 });
      if (r.endValue) sh.push({ kind: 'text', x: 50, y: 84, text: String(r.endValue).slice(0, 10), size: 12, italic: false, color: 'yellow', step: Math.min(1, last) });
    }
  }
  return { type: 'board', full: true, heading: String(r.heading || '').slice(0, 30), lines, shapes: sh, minSeconds: secs + (last >= 1 && r.recipe !== 'chart' && r.recipe !== 'finale' ? 3 : 0) };
}

const run = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
  const p = spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', ...opts });
  p.on('error', reject); p.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`${cmd} exited ${c}`))));
});
const readJson = async (f, d) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return d; } };

function validate(v) {
  const errors = [];
  const scenes = Array.isArray(v?.scenes) ? v.scenes : [];
  if (scenes.every((x) => x && x.recipe)) { v.scenes = scenes.map(build); }
  scenes.splice(0, scenes.length, ...v.scenes);
  if (scenes.length < 3 || scenes.length > 6) errors.push(`need 4-5 scenes, got ${scenes.length}`);
  let total = 0;
  scenes.forEach((sc, i) => {
    sc.type = 'board'; sc.full = true;
    sc.shapes = (Array.isArray(sc.shapes) ? sc.shapes : []).filter((x) => x && typeof x === 'object' && KINDS.includes(x.kind));
    sc.lines = (Array.isArray(sc.lines) ? sc.lines : []).filter((x) => x && typeof x.text === 'string' && x.text.trim());
    if (!sc.lines.length) errors.push(`scene ${i}: needs 1-3 captions`);
    for (const l of sc.lines) if (l.text.split(/\s+/).length > 9) errors.push(`scene ${i}: caption "${l.text}" is too long (max 7 words)`);
    const steps = 1 + Math.max(0, ...[...sc.shapes, ...sc.lines].map((x) => Number(x.step) || 0));
    // how long each step stays: the model's "holds", else reading time of that step's caption
    sc.beats = []; let t = 0.15;
    for (let k = 0; k < steps; k++) {
      sc.beats.push(Number(t.toFixed(2)));
      const words = sc.lines.filter((l) => (Number(l.step) || 0) === k).reduce((a, l) => a + l.text.split(/\s+/).length, 0);
      const h = Number(Array.isArray(sc.holds) ? sc.holds[k] : NaN);
      t += Number.isFinite(h) ? Math.min(4.5, Math.max(1.4, h)) : Math.min(4, 1.6 + words * 0.32);
    }
    sc.seconds = Number(Math.max(t + 0.5, sc.minSeconds || 0).toFixed(2));
    total += sc.seconds;
  });
  if (total < 15 || total > 58) errors.push(`video must be 20-50 seconds long, got ${Math.round(total)} s - change the number of steps/holds`);
  return errors;
}

// a simple but always-working scene (hero + falling coins + growing counter), used only when the AI's code for a scene keeps failing
const FALLBACK_SCENE = `export default function Scene({ t, K }) {
  const n = Math.min(12, Math.floor(t * 2.2));
  return (<g>
    <K.Line x1={0} y1={150} x2={100} y2={150} />
    <K.Figure x={26} y={150} size={17} pose={n >= 12 ? 'cheer' : 'stand'} t={t} />
    {Array.from({ length: n }, (_, i) => <K.Coin key={i} x={62 + ((i * 7) % 5) * 5} y={146 - Math.floor(i / 5) * 8} r={3.6} label="$" />)}
    {n < 12 ? <K.Coin x={70} y={70 + K.ease((t * 2.2) % 1) * 60} r={4} label="$" /> : null}
    <K.Txt x={50} y={100} size={11} color="gold">{K.fmt(n * 150, '$')}</K.Txt>
  </g>);
}`;

async function main() {
  const history = await readJson(HISTORY, []);
  let topic = (process.env.FIN_TOPIC || '').trim();
  if (!topic) {
    const pick = process.env.FIN_OFFLINE === '1' ? { topic: 'How an emergency fund can soften a surprise bill' } : await completeJSON(`You run "Finance Secrets", an English YouTube Shorts channel about money mindset, saving, investing, side hustles and wealth habits (US/UK audience).
Pick ONE fresh, high-retention Short topic: a single money IDEA that can be shown as one visual metaphor with a stick figure (e.g. 'Why a $5 coffee costs you $50,000', 'The 24-hour rule before buying', 'Pay yourself first'). NOT a list ('5 ideas', 'top 10'), NO years, no news, no celebrities, no sports.
Already made (do not repeat or rephrase): ${history.slice(-60).map((h) => h.topic).join(' | ') || 'none'}
${process.env.VIDEO_BRIEF ? `Owner's notes: ${process.env.VIDEO_BRIEF}` : ''}
Return JSON: {"topic":"..."}`, { maxTokens: 300, temperature: 0.9, mock: () => ({ topic: 'One bad day is not a bad life' }) });
    topic = pick.topic || 'Small steps build wealth';
  }
  console.log(`[1/5] topic: ${topic}`);
  // research the story with Google Search, so the facts and numbers are real
  let research = '';
  if (process.env.FIN_OFFLINE === '1') {
    research = 'CFPB consumer guidance: emergency savings can help avoid relying on credit or loans for unexpected expenses; interest and fees can increase the cost. Source: ' + CFPB_SOURCE;
  } else try {
    const r = await geminiRaw({ contents: [{ role: 'user', parts: [{ text: `Research for a 30-second motivational money YouTube Short about: "${topic}".
Find 3-5 striking, TRUE facts, numbers or a short real story (with the year/source) that make the point hit hard. Plain text, max 120 words.` }] }],
      tools: [{ google_search: {} }], generationConfig: { maxOutputTokens: 600, temperature: 0.4 } });
    research = (r.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim().slice(0, 1500);
  } catch (e) { console.warn(`   [research] skipped: ${e.message.slice(0, 120)}`); }
  if (research) console.log(`   -> research: ${research.slice(0, 200).replace(/\s+/g, ' ')}...`);

  console.log('[2/5] designing a unique animation for every scene (free-form)...');
  let free = null;
  if (process.env.FIN_OFFLINE === '1') {
    const story = OFFLINE_FINANCE(topic);
    free = { story, codes: OFFLINE_SCENE_CODES };
    console.log(`   -> ${story.scenes.length} original authored stickman scenes; AI provider usage disabled for this run`);
  } else if (process.env.FIN_TEMPLATES !== '1') {
    try {
      const story = await authorStory({ topic, research, brief: process.env.VIDEO_BRIEF, feedback: process.env.FEEDBACK });
      const sc = (story.scenes || []).filter((x) => x && x.picture && Array.isArray(x.captions));
      if (sc.length >= 3 && sc.length <= 6) {
        story.topic = topic; story.scenes = sc;
        const codes = [];
        for (let i = 0; i < sc.length; i++) {
          sc[i].seconds = Math.min(10, Math.max(4, Number(sc[i].seconds) || 6));
          let code = await writeSceneCode(sc[i], story, i);
          if (!code) { console.warn(`   scene ${i + 1}: code failed the tests, using a safe built-in scene`); code = FALLBACK_SCENE; }
          codes.push(code); console.log(`   scene ${i + 1}/${sc.length}: ${sc[i].heading} ${code === FALLBACK_SCENE ? 'FALLBACK' : 'OK'}`);
        }
        free = { story, codes };
      } else console.warn(`   [free-form] storyboard had ${sc.length} usable scenes, using recipes`);
    } catch (e) { console.warn(`   [free-form] failed (${String(e.message).slice(0, 160)}), using recipes`); }
  }

  console.log('[2/5] writing the short...');
  let v; let scenes;
  if (free) { v = free.story; scenes = v.scenes; } else {
  let errors = ['not generated']; let fix = '';
  for (let a = 0; a < 3 && errors.length; a++) {
    v = await completeJSON(`Create a 20-45 second MOTIVATIONAL YouTube Short for "Finance Secrets": "${topic}".
${research ? `Research (use these real facts/numbers, do not invent others):\n${research}\n` : ''}
${process.env.VIDEO_BRIEF ? `Owner's notes (follow them): ${process.env.VIDEO_BRIEF}\n` : ''}${process.env.FEEDBACK ? `Owner's feedback on the previous version (MUST apply): ${process.env.FEEDBACK}\n` : ''}
Write natural American-English narration for each scene. Keep the idea understandable from the animation + short English captions with sound off.
Tell it as a small STORY with a turn: problem -> struggle -> the smart choice -> the result (motivating, hopeful).
The first scene must hook in under 2 seconds (a striking picture + a bold 2-5 word caption). The last scene = a short memorable line.
Use short on-screen words where they help: "+$5 per day", "Day 1", "Year 10", "$0 -> $100,000".
4-5 scenes, each with 1-3 steps.
${STYLE}
${SCHEMA}
${fix}
Return JSON: {"seoTitle":"YouTube title <= 70 chars, curiosity, ends with #shorts","description":"2 sentences + 3 hashtags","tags":["..."],"narration":["one 8-20 word spoken line per scene"],"scenes":[...]}`,
      { maxTokens: 7000, temperature: 0.7, mock: () => ({ scenes: [] }) });
    errors = validate(v);
    if (errors.length) { console.warn(`   [check] attempt ${a + 1}: ${errors.slice(0, 5).join(' | ')}`); fix = `FIX THESE PROBLEMS FROM YOUR LAST TRY: ${errors.join('; ')}`; }
  }
  if (errors.length) throw new Error(`short failed checks: ${errors.slice(0, 3).join(' | ')}`);
  scenes = v.scenes;

  }

  let narrationLines = scenes.map((scene) => scene.narration?.trim() || '');
  if (narrationLines.some((line) => !line)) {
    const response = await completeJSON(`Write one natural American-English narration line (8-20 words) for each Finance Secrets scene below. Keep claims limited to provided research and captions. Return JSON only: {"narration":["..."]}.\nTopic: ${topic}\nResearch: ${research || 'No verified research; avoid new numeric claims.'}\nScenes: ${JSON.stringify(scenes.map((s) => ({ heading: s.heading, captions: s.captions, seconds: s.seconds })))}\n`, { maxTokens: 1200, temperature: 0.5 });
    if (!Array.isArray(response.narration) || response.narration.length !== scenes.length || response.narration.some((line) => typeof line !== 'string' || !line.trim())) throw new Error('Finance narration did not match the scene count');
    narrationLines = response.narration;
  }

  const work = await mkdtemp(path.join(tmpdir(), 'fin-'));
  try {
    // no voice; music only if FIN_MUSIC=1 (normally the owner adds music himself and sends the video back to the bot)
    let total = scenes.reduce((a, sc) => a + sc.seconds, 0);
    let voice; let voiceUsed;
    if (process.env.FIN_MUSIC === '1') {
      console.log('[3/5] music...');
      const music = await musicFor(total, work, 'music'); voice = music.path; voiceUsed = `musiqi: ${music.source}`;
    } else {
      console.log('[3/5] silent track (music is added by the owner)...');
      voice = path.join(work, 'silence.m4a');
      await ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', String(total), '-c:a', 'aac', '-b:a', '64k', voice]);
      voiceUsed = 'musiqisiz (musiqini sən əlavə edəcəksən)';
    }
    const voicePack = await financeVoice(narrationLines, work);
    const voiceLengths = await Promise.all(voicePack.wavs.map((p) => probeDuration(p)));
    for (let i = 0; i < scenes.length; i++) if (voiceLengths[i] > scenes[i].seconds - 0.25) scenes[i].seconds = Number((voiceLengths[i] + 0.55).toFixed(2));
    total = scenes.reduce((a, sc) => a + sc.seconds, 0);
    if (total > 58) throw new Error(`Narration exceeds the Short duration limit (${total.toFixed(1)} seconds)`);
    const music = await musicFor(total, work, 'finance-music');
    voiceUsed = `${voicePack.model} + ${music.source}`;
    console.log(`   -> ${voiceUsed}, ${total.toFixed(1)} s`);
    console.log('[4/5] animating (Remotion)...');
    const props = path.join(work, 'fin-props.json');
    let comp = 'LessonShort';
    if (free) {
      await installScenes(REMOTION_DIR, free.codes); comp = 'GenShort';
      await writeFile(props, JSON.stringify({ items: scenes.map((x, i) => ({ seconds: x.seconds, heading: x.heading, captions: x.captions, index: i })) }));
    } else await writeFile(props, JSON.stringify({ subject: 'Finance', grade: 0, title: topic, scenes }));
    const silent = path.join(work, 'fin-silent.mp4');
    const q = (x) => (process.platform === 'win32' ? `"${x}"` : x);
    await run('npx', ['remotion', 'render', 'src/index.jsx', comp, q(silent), `--props=${q(props)}`,
      `--concurrency=${process.env.REMOTION_CONCURRENCY || 2}`, '--log=error'], { cwd: REMOTION_DIR });
    const final = path.join(work, 'fin-final.mp4');
    const audioInputs = voicePack.wavs.flatMap((audio) => ['-i', audio]);
    audioInputs.push('-i', music.path);
    const audioFilters = voicePack.wavs.map((_, i) => {
      const delay = Math.round((scenes.slice(0, i).reduce((n, scene) => n + scene.seconds, 0) + 0.18) * 1000);
      return `[${i + 1}:a]adelay=${delay}|${delay},volume=1[voice${i}]`;
    });
    audioFilters.push(`[${voicePack.wavs.length + 1}:a]volume=0.12[bed]`);
    audioFilters.push(`${voicePack.wavs.map((_, i) => `[voice${i}]`).join('')}[bed]amix=inputs=${voicePack.wavs.length + 1}:duration=longest:normalize=0:dropout_transition=0,alimiter=limit=0.95,atrim=0:${total}[aout]`);
    await ffmpeg(['-i', silent, ...audioInputs, '-filter_complex', audioFilters.join(';'), '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-t', String(total), '-movflags', '+faststart', final]);
    const media = await probeMedia(final);
    const video = media.streams?.find((stream) => stream.codec_type === 'video');
    const audio = media.streams?.find((stream) => stream.codec_type === 'audio');
    if (!String(media.format?.format_name || '').split(',').includes('mp4') || video?.width !== 1080 || video?.height !== 1920 || !audio) throw new Error('Finance quality gate failed: MP4, 1080x1920 video, and audio are all required.');
    const [fpsN, fpsD] = String(video.avg_frame_rate || video.r_frame_rate || '0/1').split('/').map(Number);
    if (!fpsD || Math.abs(fpsN / fpsD - 30) > 0.01) throw new Error(`Finance quality gate failed: expected 30 fps, got ${fpsN}/${fpsD}.`);
    await ffmpeg(['-i', final, '-f', 'null', '-']);
    console.log(`   [quality] MP4 decode OK · 1080x1920 · 30 fps · ${Number(video.duration || media.format.duration).toFixed(1)} s · audio present`);

    console.log('[5/5] saving...');
    await mkdir(OUT_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const base = path.join(OUT_DIR, `${stamp}-fin-short`);
    await copyFile(final, `${base}.mp4`);
    const qq = (x) => (process.platform === 'win32' ? `"${x}"` : x);
    const thumbnailCandidates = [];
    for (let variant = 0; variant < 3; variant++) {
      const props = path.join(work, `finance-thumb-${variant}.json`);
      const png = path.join(work, `finance-thumb-${variant}.png`);
      const jpg = `${base}-thumb-candidate-${String.fromCharCode(65 + variant)}.jpg`;
      await writeFile(props, JSON.stringify({ variant, title: topic }));
      await run('npx', ['remotion', 'still', 'src/index.jsx', 'FinanceThumbnail', qq(png), `--props=${qq(props)}`, '--log=error'], { cwd: REMOTION_DIR });
      await ffmpeg(['-i', png, '-q:v', '2', jpg]);
      thumbnailCandidates.push(jpg);
    }
    await copyFile(thumbnailCandidates[0], `${base}-thumb-A.jpg`);
    const seo = { title: (v.seoTitle || topic).slice(0, 95), description: v.description || '', tags: Array.isArray(v.tags) ? v.tags.slice(0, 15) : [], hashtags: [], commentCta: '' };
    await writeFile(`${base}.json`, JSON.stringify({ topicInfo: { kind: 'finance', topic, voice: voiceUsed, parent: process.env.PARENT_JOB || null }, sources: v.sources || (research ? [CFPB_SOURCE] : []), seo,
      thumbnailReview: { status: 'manual visual review required before selection', candidates: thumbnailCandidates.map((file) => path.basename(file)), selected: path.basename(thumbnailCandidates[0]) },
      script: { scenes, narration: narrationLines } }, null, 2));
    history.push({ topic, at: new Date().toISOString() });
    await mkdir(path.dirname(HISTORY), { recursive: true });
    await writeFile(HISTORY, JSON.stringify(history.slice(-300), null, 1));
    console.log(`   -> short saved to ${path.relative(process.cwd(), base).replaceAll('\\', '/')}.mp4`);
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((e) => { console.error(`[pipeline] FAILED: ${e.message}`); process.exit(1); });
