// Animated lesson video. Every scene is driven by props written by the
// backend (lesson.js). All numbers that are COMPUTED on screen (factor
// trees, GCD/LCM, fractions, charts) are calculated here in code, never by AI.
import React from 'react';
import { AbsoluteFill, Sequence, interpolate as rInterpolate, spring as rSpring, useCurrentFrame, useVideoConfig } from 'remotion';
// model-written numbers can give equal keyframes ([0,0]) or 0-length springs: never let that crash a render
const interpolate = (x, inR, outR, o) => {
  const r = []; inR.forEach((v, i) => { const n = Number.isFinite(v) ? v : 0; r.push(i ? Math.max(n, r[i - 1] + 1e-3) : n); });
  return rInterpolate(Number.isFinite(x) ? x : 0, r, outR.map((v) => (Number.isFinite(v) ? v : 0)), o);
};
const spring = (o) => rSpring({ ...o, ...(o.durationInFrames !== undefined ? { durationInFrames: Math.max(1, Math.round(o.durationInFrames) || 1) } : {}) });
import { Board, Reaction } from './Visual.jsx';
import GEN from './gen/index.js';
import { K } from './kit.jsx';

const C = {
  bg: '#0f1b2d', panel: '#16263d', text: '#f4f7fb', dim: '#9fb3c8',
  accent: '#ffc83d', green: '#3ddc97', blue: '#4aa8ff', red: '#ff6b6b', purple: '#b18cff'
};
const SUBJECT_COLOR = { Riyaziyyat: C.blue, Fizika: C.purple, Kimya: C.green };
const FONT = '"Segoe UI", "Noto Sans", Arial, "DejaVu Sans", sans-serif';

// ---------- math helpers (exact, integer) ----------
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => Math.abs(a * b) / gcd(a, b);
function primeFactors(n) {
  const f = [];
  let x = Math.abs(Math.round(n));
  for (let p = 2; p * p <= x; p++) while (x % p === 0) { f.push(p); x /= p; }
  if (x > 1) f.push(x);
  return f;
}

// ---------- animation helpers ----------
const useAppear = (delay = 0) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 120 } });
};
const Appear = ({ delay = 0, children, style }) => {
  const s = useAppear(delay);
  return (
    <div style={{ opacity: s, transform: `translateY(${(1 - s) * 30}px)`, ...style }}>{children}</div>
  );
};
// spread `count` items over the scene, leaving the last 20% for reading
// item i appears when the teacher starts sentence i (beats come from the voice track); otherwise spread evenly
const stagger = (i, count, total, s) => (s && Array.isArray(s.__beats) && Number.isFinite(s.__beats[i]) ? s.__beats[i] : Math.round((i * total * 0.8) / Math.max(1, count)));

const Frame = ({ subject, children, heading }) => {
  const { width, height } = useVideoConfig();
  const vertical = height > width; // Shorts: centre the content in the tall frame
  return (
  <AbsoluteFill style={{ background: C.bg, fontFamily: FONT, color: C.text, padding: vertical ? '120px 70px' : '60px 90px', justifyContent: vertical ? 'center' : 'flex-start' }}>
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 10, background: SUBJECT_COLOR[subject] || C.blue }} />
    {heading ? <Appear><div style={{ fontSize: 50, fontWeight: 800, marginBottom: 30, color: C.accent }}>{heading}</div></Appear> : null}
    {children}
  </AbsoluteFill>
  );
};

// Sentence-level captions use the exact synthesized clip durations saved by
// pipeline/lesson.js, so the text follows the teacher's actual delivery.
const Captions = ({ s }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const active = (s.subtitles || []).find((c) => frame / fps >= c.start && frame / fps < c.end);
  if (!active) return null;
  const vertical = height > width;
  return (
    <div style={{ position: 'absolute', left: vertical ? '7%' : '8%', right: vertical ? '18%' : '8%',
      bottom: vertical ? height * 0.22 : height * 0.065, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <div style={{ maxWidth: '100%', padding: vertical ? '16px 22px' : '14px 22px', borderRadius: 14,
        borderLeft: '5px solid #ffc83d', background: 'rgba(5, 11, 20, 0.86)', color: '#fff',
        fontFamily: FONT, fontSize: vertical ? 38 : 34, fontWeight: 700, lineHeight: 1.24,
        textAlign: 'center', textShadow: '0 2px 8px #000', overflowWrap: 'anywhere' }}>{active.text}</div>
    </div>
  );
};

// ---------- scenes ----------
const Title = ({ s, subject, grade }) => {
  const k = useAppear(0);
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: FONT, color: C.text, justifyContent: 'center', alignItems: 'center' }}>
      <div style={{ fontSize: 34, color: SUBJECT_COLOR[subject] || C.blue, fontWeight: 700, opacity: k }}>
        {subject} · {grade}-ci sinif
      </div>
      <div style={{ fontSize: 84, fontWeight: 900, textAlign: 'center', marginTop: 20, transform: `scale(${0.8 + 0.2 * k})`, opacity: k, maxWidth: 1100 }}>
        {s.title}
      </div>
      {s.subtitle ? <Appear delay={15}><div style={{ fontSize: 36, color: C.dim, marginTop: 24, textAlign: 'center' }}>{s.subtitle}</div></Appear> : null}
    </AbsoluteFill>
  );
};

const Explain = ({ s, subject, frames }) => (
  <Frame subject={subject} heading={s.heading}>
    {(s.bullets || []).map((b, i) => (
      <Appear key={i} delay={stagger(i, s.bullets.length, frames, s)}>
        <div style={{ display: 'flex', gap: 22, fontSize: 40, lineHeight: 1.35, marginBottom: 24 }}>
          <span style={{ color: C.accent, fontWeight: 900 }}>●</span><span>{b}</span>
        </div>
      </Appear>
    ))}
  </Frame>
);

const Formula = ({ s, subject }) => {
  const k = useAppear(5);
  return (
    <Frame subject={subject} heading={s.heading}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ fontSize: 88, fontWeight: 800, background: C.panel, padding: '40px 70px', borderRadius: 28,
          border: `4px solid ${C.accent}`, transform: `scale(${0.7 + 0.3 * k})`, opacity: k }}>{s.formula}</div>
        {s.note ? <Appear delay={30}><div style={{ fontSize: 36, color: C.dim, marginTop: 40, textAlign: 'center' }}>{s.note}</div></Appear> : null}
      </div>
    </Frame>
  );
};

const Steps = ({ s, subject, frames }) => {
  const n = (s.steps || []).length + 1;
  return (
    <Frame subject={subject} heading={s.heading || 'Nümunə'}>
      <Appear><div style={{ fontSize: 40, background: C.panel, padding: '22px 32px', borderRadius: 18, marginBottom: 28 }}>{s.problem}</div></Appear>
      {(s.steps || []).map((st, i) => (
        <Appear key={i} delay={stagger(i + 1, n, frames, s)}>
          <div style={{ fontSize: 38, marginBottom: 16, display: 'flex', gap: 18 }}>
            <span style={{ color: C.blue, fontWeight: 800 }}>{i + 1}.</span><span>{st}</span>
          </div>
        </Appear>
      ))}
      {s.answer ? (
        <Appear delay={stagger(n - 1, n, frames, s) + 10}>
          <div style={{ fontSize: 46, fontWeight: 900, color: C.green, marginTop: 18 }}>Cavab: {s.answer}</div>
        </Appear>
      ) : null}
    </Frame>
  );
};

const FactorTree = ({ n, delay = 0 }) => {
  const f = primeFactors(n);
  let rest = n;
  const rows = f.map((p) => { const row = { p, rest }; rest /= p; return row; });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
      {rows.map((r, i) => (
        <Appear key={i} delay={delay + i * 12}>
          <div style={{ fontSize: 42, fontFamily: 'Consolas, monospace' }}>
            <span style={{ display: 'inline-block', width: 110, textAlign: 'right' }}>{r.rest}</span>
            <span style={{ color: C.dim }}> │ </span>
            <span style={{ color: C.accent, fontWeight: 800 }}>{r.p}</span>
          </div>
        </Appear>
      ))}
      <Appear delay={delay + rows.length * 12}>
        <div style={{ fontSize: 42, fontFamily: 'Consolas, monospace' }}>
          <span style={{ display: 'inline-block', width: 110, textAlign: 'right' }}>1</span>
        </div>
      </Appear>
      <Appear delay={delay + rows.length * 12 + 10}>
        <div style={{ fontSize: 40, marginTop: 10, color: C.green }}>{n} = {f.join(' · ')}</div>
      </Appear>
    </div>
  );
};

const FactorScene = ({ s, subject }) => (
  <Frame subject={subject} heading={s.heading || `${s.n} ədədini sadə vuruqlara ayıraq`}>
    <FactorTree n={s.n} delay={10} />
  </Frame>
);

const GcdLcm = ({ s, subject, frames }) => {
  const g = gcd(s.a, s.b);
  const l = lcm(s.a, s.b);
  const late = Math.round(frames * 0.55);
  return (
    <Frame subject={subject} heading={s.heading || `ƏBOB(${s.a}, ${s.b}) və ƏKOB(${s.a}, ${s.b})`}>
      <div style={{ display: 'flex', gap: 60, flexWrap: 'wrap' }}>
        <FactorTree n={s.a} delay={5} />
        <FactorTree n={s.b} delay={20} />
      </div>
      <div style={{ display: 'flex', gap: 60, marginTop: 30 }}>
        <Appear delay={late}><div style={{ fontSize: 46, fontWeight: 900, color: C.blue }}>ƏBOB = {g}</div></Appear>
        <Appear delay={late + 20}><div style={{ fontSize: 46, fontWeight: 900, color: C.accent }}>ƏKOB = {l}</div></Appear>
      </div>
    </Frame>
  );
};

const NumberLine = ({ s, subject }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const from = Number(s.from ?? 0);
  const to = Number(s.to ?? 10);
  const W = height > width ? width - 200 : 1050;
  const x = (v) => ((v - from) / (to - from)) * W;
  const ticks = [];
  for (let v = from; v <= to; v += Number(s.step || 1)) ticks.push(Math.round(v * 1000) / 1000);
  const grow = interpolate(frame, [0, 25], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <Frame subject={subject} heading={s.heading}>
      <div style={{ position: 'relative', height: 260, marginTop: 80, marginLeft: 20 }}>
        <div style={{ position: 'absolute', top: 100, left: 0, width: W * grow, height: 6, background: C.text }} />
        {ticks.map((v, i) => (
          <div key={i} style={{ position: 'absolute', left: x(v) - 30, top: 80, width: 60, textAlign: 'center', opacity: grow }}>
            <div style={{ width: 4, height: 46, background: C.text, margin: '0 auto' }} />
            <div style={{ fontSize: 30, marginTop: 8 }}>{v}</div>
          </div>
        ))}
        {(s.highlight || []).map((v, i) => (
          <Appear key={`h${i}`} delay={30 + i * 15} style={{ position: 'absolute', left: x(Number(v)) - 22, top: 22 }}>
            <div style={{ width: 44, height: 44, borderRadius: 22, background: C.accent }} />
          </Appear>
        ))}
      </div>
      {s.note ? <Appear delay={40}><div style={{ fontSize: 36, color: C.dim }}>{s.note}</div></Appear> : null}
    </Frame>
  );
};

const FractionPie = ({ s, subject }) => {
  const frame = useCurrentFrame();
  const num = Math.max(0, Math.round(s.num));
  const den = Math.max(1, Math.round(s.den));
  const shown = Math.min(num, Math.floor(interpolate(frame, [10, 10 + num * 10], [0, num], { extrapolateRight: 'clamp' })));
  const R = 190; const cx = 220; const cy = 220;
  const slice = (i) => {
    const a0 = (i / den) * 2 * Math.PI - Math.PI / 2;
    const a1 = ((i + 1) / den) * 2 * Math.PI - Math.PI / 2;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return `M${cx},${cy} L${cx + R * Math.cos(a0)},${cy + R * Math.sin(a0)} A${R},${R} 0 ${large} 1 ${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)} Z`;
  };
  return (
    <Frame subject={subject} heading={s.heading || 'Kəsr'}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 90 }}>
        <svg width={440} height={440}>
          {Array.from({ length: den }, (_, i) => (
            <path key={i} d={den === 1 ? '' : slice(i)} fill={i < shown ? C.accent : C.panel} stroke={C.text} strokeWidth={4} />
          ))}
          {den === 1 ? <circle cx={cx} cy={cy} r={R} fill={num ? C.accent : C.panel} stroke={C.text} strokeWidth={4} /> : null}
        </svg>
        <div style={{ textAlign: 'center', fontSize: 120, fontWeight: 900 }}>
          <div style={{ color: C.accent }}>{num}</div>
          <div style={{ height: 8, background: C.text, margin: '6px 0' }} />
          <div>{den}</div>
        </div>
      </div>
      {s.note ? <Appear delay={30}><div style={{ fontSize: 36, color: C.dim, marginTop: 10 }}>{s.note}</div></Appear> : null}
    </Frame>
  );
};

const BarChart = ({ s, subject }) => {
  const frame = useCurrentFrame();
  const vals = (s.values || []).map(Number);
  const max = Math.max(1, ...vals);
  return (
    <Frame subject={subject} heading={s.heading}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 30, height: 400, marginTop: 20, flexWrap: 'wrap' }}>
        {vals.map((v, i) => {
          const h = interpolate(frame, [i * 8, i * 8 + 25], [0, (v / max) * 330], { extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 140 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>{v}</div>
              <div style={{ width: 110, height: h, background: [C.blue, C.accent, C.green, C.purple, C.red][i % 5], borderRadius: 10 }} />
              <div style={{ fontSize: 28, marginTop: 10, color: C.dim, textAlign: 'center' }}>{(s.labels || [])[i]}</div>
            </div>
          );
        })}
      </div>
    </Frame>
  );
};

const Summary = ({ s, subject, frames }) => (
  <Frame subject={subject} heading={s.heading || 'Yadda saxla'}>
    {(s.points || []).map((p, i) => (
      <Appear key={i} delay={stagger(i, s.points.length, frames, s)}>
        <div style={{ fontSize: 40, background: C.panel, padding: '18px 28px', borderRadius: 16, marginBottom: 18, borderLeft: `8px solid ${C.green}` }}>✓ {p}</div>
      </Appear>
    ))}
  </Frame>
);

// relative atomic masses as used in school textbooks
const AR = { H: 1, He: 4, Li: 7, Be: 9, B: 11, C: 12, N: 14, O: 16, F: 19, Ne: 20, Na: 23, Mg: 24, Al: 27, Si: 28,
  P: 31, S: 32, Cl: 35.5, Ar: 40, K: 39, Ca: 40, Mn: 55, Fe: 56, Cu: 64, Zn: 65, Br: 80, Ag: 108, I: 127, Ba: 137, Pb: 207 };
export function parseFormula(f) {
  const stack = [{}];
  let i = 0;
  const add = (o, el, n) => { o[el] = (o[el] || 0) + n; };
  while (i < f.length) {
    const ch = f[i];
    if (ch === '(') { stack.push({}); i++; continue; }
    if (ch === ')') {
      const m = f.slice(i + 1).match(/^\d*/)[0]; const k = m ? Number(m) : 1;
      const top = stack.pop(); for (const [el, n] of Object.entries(top)) add(stack[stack.length - 1], el, n * k);
      i += 1 + m.length; continue;
    }
    const m = f.slice(i).match(/^([A-Z][a-z]?)(\d*)/);
    if (!m) { i++; continue; }
    add(stack[stack.length - 1], m[1], m[2] ? Number(m[2]) : 1);
    i += m[0].length;
  }
  return stack[0];
}

const Molar = ({ s, subject, frames }) => {
  const parts = Object.entries(parseFormula(s.formula));
  const total = parts.reduce((t, [el, n]) => t + (AR[el] || 0) * n, 0);
  return (
    <Frame subject={subject} heading={s.heading || `Mr(${s.formula}) hesablayaq`}>
      {parts.map(([el, n], i) => (
        <Appear key={el} delay={stagger(i, parts.length + 1, frames)}>
          <div style={{ fontSize: 44, marginBottom: 14 }}>
            <span style={{ color: C.accent, fontWeight: 800 }}>{el}</span>: {n} · {AR[el] ?? '?'} = <b>{Math.round(n * (AR[el] || 0) * 10) / 10}</b>
          </div>
        </Appear>
      ))}
      <Appear delay={stagger(parts.length, parts.length + 1, frames)}>
        <div style={{ fontSize: 54, fontWeight: 900, color: C.green, marginTop: 20 }}>Mr({s.formula}) = {Math.round(total * 10) / 10}</div>
      </Appear>
    </Frame>
  );
};


// a scene whose animation was written by the AI for exactly this lesson sentence by sentence (src/gen)
class CodeSceneBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.warn(`[visual] custom scene ${this.props.index} failed; using its checked board artwork: ${String(error?.message || error).slice(0, 140)}`); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const Code = ({ s, frames, subject }) => {
  const frame = useCurrentFrame(); const { fps, width, height } = useVideoConfig(); const t = frame / fps;
  const vertical = height > width; const Comp = GEN[s.index];
  const beats = Array.isArray(s.beats) ? s.beats.map(Number) : [];
  const fallback = <Board s={s} subject={subject} frames={frames} />;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 40%, #1a2a44 0%, #0b1424 80%)', fontFamily: FONT }}>
      <svg width="100%" height="100%" viewBox={vertical ? '0 0 100 178' : '0 0 178 100'} style={{ position: 'absolute', inset: 0 }}>
        <CodeSceneBoundary index={s.index} fallback={fallback}>
          {Comp ? <Comp t={t} K={K} beats={beats} T={frames / fps} W={vertical ? 100 : 178} H={vertical ? 178 : 100} /> : fallback}
        </CodeSceneBoundary>
      </svg>
      {s.heading ? <div style={{ position: 'absolute', top: vertical ? 170 : 26, left: 40, right: 40, textAlign: 'center', fontSize: vertical ? 52 : 40, fontWeight: 800, color: '#ffc83d', textShadow: '0 0 16px rgba(255,200,61,0.4)', opacity: Math.min(1, t / 0.3) }}>{s.heading}</div> : null}
    </AbsoluteFill>
  );
};

const SCENES = { code: Code, title: Title, explain: Explain, formula: Formula, steps: Steps, factor: FactorScene, gcdlcm: GcdLcm,
  numberline: NumberLine, fraction: FractionPie, chart: BarChart, summary: Summary, molar: Molar,
  board: Board, reaction: Reaction };

// a slow push-in on every scene: the picture is never completely still
const Drift = ({ frames, children }) => {
  const frame = useCurrentFrame();
  const k = interpolate(frame, [0, frames], [1, 1.035], { extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ transform: `scale(${k})` }}>{children}</AbsoluteFill>;
};

export const Lesson = ({ subject, grade, scenes }) => {
  const { fps, width, height } = useVideoConfig();
  const scale = width / 1280;
  // Keep the 1280px design grid, but extend it to the actual portrait height.
  // Previously the 720px landscape canvas was simply scaled to phone width,
  // leaving most of every Short as empty background.
  const designHeight = height / scale;
  // scene boundaries from the running total of seconds, so video and voice never drift apart
  let acc = 0;
  const bounds = scenes.map((s) => { const a = Math.round(acc * fps); acc += Number(s.seconds) || 4; return [a, Math.round(acc * fps)]; });
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <div style={{ width: 1280, height: designHeight, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        {scenes.map((s, i) => {
          const from = bounds[i][0];
          const frames = Math.max(1, bounds[i][1] - bounds[i][0]);
          const Comp = SCENES[s.type] || Explain;
          const sc = { ...s, __beats: Array.isArray(s.beats) ? s.beats.map((b) => Math.round(Number(b) * fps)) : null };
          return (
            <Sequence key={i} from={from} durationInFrames={frames}>
              <Drift frames={frames}><Comp s={sc} subject={subject} grade={grade} frames={frames} /></Drift>
              <Captions s={sc} />
            </Sequence>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
