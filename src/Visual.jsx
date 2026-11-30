// Animated "blackboard" scenes in the spirit of 3Blue1Brown/Manim:
//  - board:    shapes are drawn stroke-by-stroke, step by step, and equations
//              are written with the SHAPES THEMSELVES as symbols ([seg] = [sec] - [tri])
//  - reaction: chemistry - real atoms leave the reactant molecules and join into
//              the products (atom counts are taken from the equation by code)
import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

const INK = { bg: '#0b0d12', line: '#f2f4f8', dim: '#8b93a3' };
const PALETTE = { white: '#f2f4f8', yellow: '#ffc83d', orange: '#d9944a', teal: '#2f8f7a', green: '#3ddc97',
  blue: '#4aa8ff', purple: '#8a6fb8', red: '#ff6b6b', pink: '#ff8fb1', gray: '#8b93a3' };
const col = (c, d = PALETTE.white) => PALETTE[c] || (typeof c === 'string' && /^#/.test(c) ? c : d);
const SERIF = '"CMU Serif", "Latin Modern Roman", "Times New Roman", "DejaVu Serif", serif';
const SANS = '"Segoe UI", "Noto Sans", Arial, "DejaVu Sans", sans-serif';
const rad = (d) => (d * Math.PI) / 180;
// board coordinates: x right 0..100, y DOWN 0..100; angles in degrees, counter-clockwise from +x (math style)
const pt = (cx, cy, r, a) => [cx + r * Math.cos(rad(a)), cy - r * Math.sin(rad(a))];

// ---------- geometry -> svg path ----------
export function shapePath(s) {
  const n = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  switch (s.kind) {
    case 'circle': { const cx = n(s.cx, 50), cy = n(s.cy, 50), r = n(s.r, 20);
      return `M ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} Z`; }
    case 'sector': case 'segment': {
      const cx = n(s.cx, 50), cy = n(s.cy, 50), r = n(s.r, 20), a0 = n(s.from, 0), a1 = n(s.to, 90);
      const [x0, y0] = pt(cx, cy, r, a0), [x1, y1] = pt(cx, cy, r, a1);
      const large = Math.abs(a1 - a0) % 360 > 180 ? 1 : 0, sweep = a1 > a0 ? 0 : 1;
      const arc = `A ${r} ${r} 0 ${large} ${sweep} ${x1} ${y1}`;
      return s.kind === 'sector' ? `M ${cx} ${cy} L ${x0} ${y0} ${arc} Z` : `M ${x0} ${y0} ${arc} Z`;
    }
    case 'arc': { const cx = n(s.cx, 50), cy = n(s.cy, 50), r = n(s.r, 20), a0 = n(s.from, 0), a1 = n(s.to, 90);
      const [x0, y0] = pt(cx, cy, r, a0), [x1, y1] = pt(cx, cy, r, a1);
      return `M ${x0} ${y0} A ${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 0 : 1} ${x1} ${y1}`; }
    case 'polygon': { const p = (s.points || []).filter((q) => Array.isArray(q) && q.length === 2);
      return p.length ? `M ${p.map((q) => `${n(q[0])} ${n(q[1])}`).join(' L ')} Z` : ''; }
    case 'rect': { const x = n(s.x, 30), y = n(s.y, 30), w = n(s.w, 40), h = n(s.h, 30);
      return `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`; }
    case 'line': case 'arrow': return `M ${n(s.x1)} ${n(s.y1)} L ${n(s.x2)} ${n(s.y2)}`;
    case 'rightangle': { const x = n(s.x), y = n(s.y), k = n(s.size, 3), a = n(s.rot, 0);
      const u = [Math.cos(rad(a)) * k, -Math.sin(rad(a)) * k], v = [Math.cos(rad(a + 90)) * k, -Math.sin(rad(a + 90)) * k];
      return `M ${x + u[0]} ${y + u[1]} L ${x + u[0] + v[0]} ${y + u[1] + v[1]} L ${x + v[0]} ${y + v[1]}`; }
    case 'graph': return graphPath(s);
    default: return '';
  }
}

// points on the outline (for the size of an equation icon)
export function shapePoints(s) {
  const n = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const arc = (cx, cy, r, a0, a1) => Array.from({ length: 25 }, (_, i) => pt(cx, cy, r, a0 + ((a1 - a0) * i) / 24));
  switch (s.kind) {
    case 'circle': return arc(n(s.cx, 50), n(s.cy, 50), n(s.r, 20), 0, 360);
    case 'sector': return [[n(s.cx, 50), n(s.cy, 50)], ...arc(n(s.cx, 50), n(s.cy, 50), n(s.r, 20), n(s.from, 0), n(s.to, 90))];
    case 'segment': case 'arc': return arc(n(s.cx, 50), n(s.cy, 50), n(s.r, 20), n(s.from, 0), n(s.to, 90));
    case 'polygon': return (s.points || []).map((q) => [n(q[0]), n(q[1])]);
    case 'rect': return [[n(s.x, 30), n(s.y, 30)], [n(s.x, 30) + n(s.w, 40), n(s.y, 30) + n(s.h, 30)]];
    case 'line': case 'arrow': return [[n(s.x1), n(s.y1)], [n(s.x2), n(s.y2)]];
    case 'graph': return [[n(s.x, 10), n(s.y, 10)], [n(s.x, 10) + n(s.w, 80), n(s.y, 10) + n(s.h, 60)]];
    default: return [];
  }
}

// y = f(x) drawn inside the box {x,y,w,h} for x in [xmin,xmax], y in [ymin,ymax]
export function compileFn(src) {
  const e = String(src || 'x').toLowerCase().replace(/\s+/g, '').replace(/\^/g, '**').replace(/π|pi/g, '(Math.PI)')
    .replace(/(sin|cos|tan|sqrt|abs|log|exp)\(/g, 'Math.$1(').replace(/(\d)(x|\()/g, '$1*$2').replace(/\)(x|\d|\()/g, ')*$1');
  if (!/^[0-9x+\-*/().,a-z]*$/i.test(e) || /[a-z]{2,}/i.test(e.replace(/Math\.(sin|cos|tan|sqrt|abs|log|exp|PI)/g, ''))) return () => NaN;
  try { return Function('x', `"use strict"; return (${e});`); } catch { return () => NaN; }
}
function graphPath(s) {
  const f = compileFn(s.fn); const x = +s.x || 10, y = +s.y || 10, w = +s.w || 80, h = +s.h || 60;
  const x0 = +s.xmin || 0, x1 = Number.isFinite(+s.xmax) && +s.xmax !== x0 ? +s.xmax : x0 + 10;
  const y0 = +s.ymin || 0, y1 = Number.isFinite(+s.ymax) && +s.ymax !== y0 ? +s.ymax : y0 + 10;
  const pts = [];
  for (let i = 0; i <= 120; i++) {
    const vx = x0 + ((x1 - x0) * i) / 120; const vy = f(vx);
    if (!Number.isFinite(vy)) continue;
    const py = y + h - ((Math.min(Math.max(vy, y0), y1) - y0) / (y1 - y0)) * h;
    pts.push(`${(x + (w * i) / 120).toFixed(2)} ${py.toFixed(2)}`);
  }
  return pts.length ? `M ${pts.join(' L ')}` : '';
}

// ---------- timing ----------
const useStep = (frames, steps) => {
  const frame = useCurrentFrame();
  const per = (frames * 0.85) / Math.max(1, steps);
  return { frame, per, startOf: (k) => Math.round(Math.max(0, k) * per) };
};

function Shape({ s, start, frame, fps }) {
  const t = frame - start;
  if (t < 0) return null;
  const draw = interpolate(t, [0, fps * 0.9], [0, 1], { extrapolateRight: 'clamp' });
  const fill = interpolate(t, [fps * 0.6, fps * 1.3], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const stroke = col(s.color, PALETTE.white);
  const sw = (Number(s.width) || (s.kind === 'graph' ? 0.9 : 0.6));
  let dx = 0, dy = 0;
  if (s.move) {
    const m = spring({ frame: frame - start - Math.round((Number(s.move.delay) || 1) * fps), fps, config: { damping: 200 }, durationInFrames: Math.round((Number(s.move.seconds) || 2) * fps) });
    dx = (Number(s.move.dx) || 0) * m; dy = (Number(s.move.dy) || 0) * m;
  }
  const g = { transform: `translate(${dx}px, ${dy}px)` };
  if (s.kind === 'text' || s.kind === 'label') {
    const o = interpolate(t, [0, fps * 0.5], [0, 1], { extrapolateRight: 'clamp' });
    return <text x={+s.x || 0} y={+s.y || 0} fill={stroke} fontSize={+s.size || 5} fontFamily={SERIF} fontStyle={s.italic === false ? 'normal' : 'italic'}
      textAnchor="middle" dominantBaseline="middle" opacity={o} style={g}>{s.text}</text>;
  }
  if (s.kind === 'point') {
    const k = spring({ frame: t, fps, config: { damping: 12 } });
    return <circle cx={+s.x || 0} cy={+s.y || 0} r={(+s.r || 1) * k} fill={stroke} style={g} />;
  }
  if (s.kind === 'atom') return <Atom el={s.el} x={+s.x || 50} y={+s.y || 50} r={+s.r || 5} k={spring({ frame: t, fps, config: { damping: 12 } })} />;
  const d = shapePath(s);
  if (!d) return null;
  const filled = s.fill && !['line', 'arrow', 'arc', 'rightangle', 'graph'].includes(s.kind);
  return (
    <g style={g}>
      {filled ? <path d={d} fill={col(s.fill, PALETTE.orange)} opacity={fill * (Number(s.fillOpacity) || 0.85)} /> : null}
      {s.dashed
        ? <path d={d} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray="1.5 1.5" opacity={draw} />
        : <path d={d} fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
            pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />}
      {s.kind === 'arrow' ? <ArrowHead s={s} o={draw} color={stroke} sw={sw} /> : null}
    </g>
  );
}
function ArrowHead({ s, o, color, sw }) {
  const a = Math.atan2((+s.y2 || 0) - (+s.y1 || 0), (+s.x2 || 0) - (+s.x1 || 0)); const k = 2.6 + sw;
  const p = (da) => `${(+s.x2 || 0) - k * Math.cos(a + da)} ${(+s.y2 || 0) - k * Math.sin(a + da)}`;
  return <path d={`M ${p(0.45)} L ${+s.x2 || 0} ${+s.y2 || 0} L ${p(-0.45)}`} fill="none" stroke={color} strokeWidth={sw} opacity={o > 0.95 ? 1 : 0} strokeLinecap="round" />;
}

// a small copy of a board shape used as a symbol inside an equation
function Icon({ s, size }) {
  if (!s) return <span>?</span>;
  if (s.kind === 'atom') return <svg width={size} height={size} viewBox="0 0 20 20" style={{ verticalAlign: 'middle' }}><Atom el={s.el} x={10} y={10} r={8} k={1} /></svg>;
  const d = shapePath(s);
  const P = shapePoints(s);
  if (!d || !P.length) return <span>?</span>;
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const pad = 2; const minX = Math.min(...xs) - pad, minY = Math.min(...ys) - pad;
  const w = Math.max(...xs) - minX + pad, h = Math.max(...ys) - minY + pad;
  return (
    <svg width={size} height={size} viewBox={`${minX} ${minY} ${Math.max(w, h)} ${Math.max(w, h)}`} style={{ verticalAlign: 'middle', margin: '0 6px' }}>
      <path d={d} fill={s.fill ? col(s.fill) : 'none'} fillOpacity={0.9} stroke={col(s.color)} strokeWidth={Math.max(w, h) / 30} />
    </svg>
  );
}

function EqLine({ line, shapes, start, frame, fps, size }) {
  const t = frame - start;
  if (t < 0) return null;
  const k = spring({ frame: t, fps, config: { damping: 15, stiffness: 110 } });
  const parts = String(line.text || '').split(/(\[[\w-]+\])/g).filter(Boolean);
  return (
    <div style={{ fontFamily: SERIF, fontSize: size, color: col(line.color, INK.line), opacity: k, transform: `translateY(${(1 - k) * 18}px)`,
      display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginBottom: size * 0.35, justifyContent: 'center' }}>
      {parts.map((p, i) => {
        const m = /^\[([\w-]+)\]$/.exec(p);
        return m ? <Icon key={i} s={shapes.find((x) => x.id === m[1])} size={size * 1.25} /> : <span key={i} style={{ whiteSpace: 'pre' }}>{p}</span>;
      })}
    </div>
  );
}

export const Board = ({ s, frames, subject }) => {
  const { fps, width, height } = useVideoConfig();
  const vertical = height > width;
  const shapes = (s.shapes || []).filter((x) => x && x.kind);
  const lines = (s.lines || []).filter((x) => x && x.text);
  const steps = 1 + Math.max(0, ...shapes.map((x) => +x.step || 0), ...lines.map((x) => +x.step || 0));
  const { frame, startOf } = useStep(frames, steps);
  const boardSize = vertical ? width * 0.86 : height * 0.78;
  const eqSize = vertical ? 54 : 40;
  const heading = s.heading ? (
    <div style={{ fontFamily: SANS, fontSize: vertical ? 46 : 38, fontWeight: 800, color: PALETTE.yellow, textAlign: 'center',
      opacity: interpolate(frame, [0, 12], [0, 1], { extrapolateRight: 'clamp' }) }}>{s.heading}</div>
  ) : null;
  const board = (
    <svg width={boardSize} height={boardSize} viewBox="0 0 100 100" style={{ overflow: 'visible' }}>
      {shapes.map((sh, i) => (sh.until !== undefined && frame >= startOf(+sh.until)) ? null :
        <Shape key={sh.id || i} s={sh} start={startOf(+sh.step || 0)} frame={frame} fps={fps} />)}
    </svg>
  );
  const eqs = (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {lines.map((l, i) => <EqLine key={i} line={l} shapes={shapes} start={startOf(+l.step || 0) + Math.round(fps * 0.4)} frame={frame} fps={fps} size={eqSize} />)}
    </div>
  );
  return (
    <AbsoluteFill style={{ background: INK.bg, alignItems: 'center', justifyContent: 'center', padding: vertical ? '110px 40px' : '30px 60px' }}>
      {heading}
      <div style={{ display: 'flex', flexDirection: vertical ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: vertical ? 30 : 50, flex: 1, width: '100%' }}>
        {board}
        {lines.length ? <div style={{ flex: vertical ? 'none' : 1 }}>{eqs}</div> : null}
      </div>
    </AbsoluteFill>
  );
};

// ---------- chemistry ----------
const ATOM = { H: ['#f2f4f8', '#222'], O: ['#ff5a5a', '#fff'], C: ['#3a3f4b', '#fff'], N: ['#4a7dff', '#fff'], Cl: ['#3ddc97', '#111'],
  Na: ['#b18cff', '#fff'], S: ['#ffd23d', '#222'], Fe: ['#d9944a', '#fff'], Cu: ['#c8743a', '#fff'], Mg: ['#7ad1a1', '#111'],
  Ca: ['#9aa3b5', '#111'], K: ['#c48cff', '#fff'], Al: ['#bfc6d3', '#111'], Zn: ['#8fa8c8', '#111'], P: ['#ff9a3d', '#111'] };
function Atom({ el, x, y, r, k = 1 }) {
  const [bg, fg] = ATOM[el] || ['#9aa3b5', '#111'];
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <circle r={r} fill={bg} stroke="#000" strokeOpacity={0.35} strokeWidth={r * 0.08} />
      <circle cx={-r * 0.3} cy={-r * 0.35} r={r * 0.28} fill="#fff" opacity={0.25} />
      <text textAnchor="middle" dominantBaseline="central" fontFamily={SANS} fontWeight={800} fontSize={r * (el.length > 1 ? 0.8 : 1)} fill={fg}>{el}</text>
    </g>
  );
}

export function parseSide(side) {
  return String(side).split('+').map((t) => t.trim()).filter(Boolean).map((t) => {
    const m = /^(\d*)\s*(.+)$/.exec(t); const coef = m[1] ? Number(m[1]) : 1; const formula = m[2].trim();
    const atoms = []; const re = /([A-Z][a-z]?)(\d*)/g; let g;
    const expand = (f, mult) => { // supports one level of brackets, e.g. Ca(OH)2
      const br = /\(([^)]+)\)(\d*)/g; let rest = f; let b;
      while ((b = br.exec(f))) { expand(b[1], mult * (b[2] ? Number(b[2]) : 1)); rest = rest.replace(b[0], ''); }
      while ((g = re.exec(rest))) for (let i = 0; i < (g[2] ? Number(g[2]) : 1) * mult; i++) atoms.push(g[1]);
      re.lastIndex = 0;
    };
    expand(formula, 1);
    return { coef, formula, atoms };
  });
}
export function balanceInfo(eq) {
  const [l, r] = String(eq).split(/->|→|=/);
  const count = (side) => { const c = {}; for (const m of parseSide(side || '')) for (let i = 0; i < m.coef; i++) for (const a of m.atoms) c[a] = (c[a] || 0) + 1; return c; };
  const a = count(l), b = count(r);
  const els = new Set([...Object.keys(a), ...Object.keys(b)]);
  return { ok: [...els].every((e) => a[e] === b[e]) && els.size > 0, left: a, right: b };
}
// atom positions of one molecule around (cx, cy)
export function moleculeLayout(atoms, cx, cy, d) {
  if (atoms.length === 1) return [[cx, cy]];
  const counts = {}; atoms.forEach((a) => { counts[a] = (counts[a] || 0) + 1; });
  const uniq = Object.keys(counts);
  const centerEl = uniq.length > 1 ? uniq.find((e) => counts[e] === 1 && e !== 'H') || uniq.find((e) => counts[e] === 1) : null;
  if (!centerEl) { // A2, A3...: a chain / ring
    if (atoms.length === 2) return [[cx - d / 2, cy], [cx + d / 2, cy]];
    return atoms.map((_, i) => pt(cx, cy, d * 0.7, 90 + (360 * i) / atoms.length));
  }
  const others = atoms.map((a, i) => i).filter((i) => i !== atoms.indexOf(centerEl));
  const out = new Array(atoms.length);
  out[atoms.indexOf(centerEl)] = [cx, cy];
  const spread = others.length === 2 ? [210, 330] : others.map((_, i) => 90 + (360 * i) / others.length); // H2O-like bend
  others.forEach((ai, i) => { out[ai] = pt(cx, cy, d, spread[i]); });
  return out;
}
function bondsOf(atoms) {
  if (atoms.length < 2) return [];
  const counts = {}; atoms.forEach((a) => { counts[a] = (counts[a] || 0) + 1; });
  const uniq = Object.keys(counts);
  const c = uniq.length > 1 ? (uniq.find((e) => counts[e] === 1 && e !== 'H') || uniq.find((e) => counts[e] === 1)) : null;
  if (!c) return atoms.length === 2 ? [[0, 1]] : atoms.map((_, i) => [i, (i + 1) % atoms.length]);
  const ci = atoms.indexOf(c);
  return atoms.map((_, i) => i).filter((i) => i !== ci).map((i) => [ci, i]);
}

export const Reaction = ({ s, frames }) => {
  const { fps, width, height } = useVideoConfig();
  const frame = useCurrentFrame();
  const vertical = height > width;
  const [lhs, rhs] = String(s.equation || '').split(/->|→|=/);
  const L = parseSide(lhs || ''), R = parseSide(rhs || '');
  // landscape: reactants left -> products right; Shorts: reactants top -> products bottom
  const W = vertical ? 100 : 160, H = vertical ? 150 : 90, r = vertical ? 6 : 5.4, d = vertical ? 11 : 10;
  // one row per substance, its molecules side by side (2H2 -> two H2 in a row)
  const place = (side, x0, x1, y0, y1) => {
    const rows = side.length; const out = [];
    side.forEach((m, ri) => {
      const k = Math.min(m.coef, 6); const cy = y0 + ((y1 - y0) * (ri + 0.5)) / Math.max(1, rows);
      for (let i = 0; i < k; i++) {
        const cx = x0 + ((x1 - x0) * (i + 0.5)) / k;
        const pos = moleculeLayout(m.atoms, cx, cy, d);
        out.push({ m, cx, cy, atoms: m.atoms.map((el, q) => ({ el, x: pos[q][0], y: pos[q][1] })), bonds: bondsOf(m.atoms) });
      }
    });
    return out;
  };
  const left = vertical ? place(L, 4, 96, 8, 62) : place(L, 4, 68, 8, 82);
  const right = vertical ? place(R, 4, 96, 88, 142) : place(R, 92, 156, 8, 82);
  // pair every reactant atom with a product atom of the same element
  const pool = {}; right.forEach((mol, mi) => mol.atoms.forEach((a, ai) => { (pool[a.el] ||= []).push([mi, ai]); }));
  const flights = []; const used = new Set();
  left.forEach((mol) => mol.atoms.forEach((a) => {
    const target = (pool[a.el] || []).shift();
    if (target) { flights.push({ el: a.el, from: [a.x, a.y], to: [right[target[0]].atoms[target[1]].x, right[target[0]].atoms[target[1]].y] }); used.add(target.join(':')); }
  }));
  const T = (p) => Math.round(frames * p);
  const appear = spring({ frame, fps, config: { damping: 14 } });
  const breakK = interpolate(frame, [T(0.25), T(0.32)], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fly = interpolate(frame, [T(0.3), T(0.62)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (x) => 1 - (1 - x) ** 3 });
  const formK = interpolate(frame, [T(0.6), T(0.7)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const glow = interpolate(frame, [T(0.66), T(0.74), T(0.85)], [0, 1, 0.35], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const eqK = spring({ frame: frame - T(0.7), fps, config: { damping: 15 } });
  const info = balanceInfo(s.equation);
  const pretty = (side) => parseSide(side || '').map((m) => <span key={m.formula + m.coef}>{m.coef > 1 ? <b style={{ color: PALETTE.yellow }}>{m.coef}</b> : null}
    {m.formula.split(/(\d+)/).map((p, i) => (/^\d+$/.test(p) ? <sub key={i} style={{ fontSize: '0.6em' }}>{p}</sub> : p))}</span>)
    .reduce((acc, x, i) => (i ? [...acc, <span key={`p${i}`} style={{ margin: '0 0.35em' }}>+</span>, x] : [x]), []);
  const svgW = Math.min(vertical ? width * 0.9 : width * 0.85, (height * (vertical ? 0.58 : 0.62) * W) / H);
  return (
    <AbsoluteFill style={{ background: INK.bg, alignItems: 'center', justifyContent: 'center', fontFamily: SANS, color: INK.line }}>
      {s.heading ? <div style={{ position: 'absolute', top: vertical ? 140 : 40, fontSize: vertical ? 50 : 40, fontWeight: 800, color: PALETTE.yellow, opacity: appear }}>{s.heading}</div> : null}
      <svg width={svgW} height={(svgW * H) / W} viewBox={`0 0 ${W} ${H}`}>
        <path d={vertical ? "M 50 68 L 50 80 M 46 76 L 50 80 L 54 76" : "M 74 45 L 86 45 M 82 41 L 86 45 L 82 49"} stroke={INK.dim} strokeWidth={0.8} fill="none" opacity={appear} />
        {/* reactant bonds break */}
        {left.map((mol, mi) => mol.bonds.map(([a, b], bi) => (
          <line key={`lb${mi}-${bi}`} x1={mol.atoms[a].x} y1={mol.atoms[a].y} x2={mol.atoms[b].x} y2={mol.atoms[b].y} stroke="#d9dde6" strokeWidth={1.6} opacity={breakK * appear} />)))}
        {/* product bonds form */}
        {right.map((mol, mi) => mol.bonds.map(([a, b], bi) => (
          <line key={`rb${mi}-${bi}`} x1={mol.atoms[a].x} y1={mol.atoms[a].y} x2={mol.atoms[b].x} y2={mol.atoms[b].y} stroke="#d9dde6" strokeWidth={1.6} opacity={formK} />)))}
        {right.map((mol, mi) => <circle key={`g${mi}`} cx={mol.cx} cy={mol.cy} r={d * 1.7} fill={PALETTE.yellow} opacity={glow * 0.18} />)}
        {/* the atoms themselves travel */}
        {flights.map((f, i) => {
          const x = f.from[0] + (f.to[0] - f.from[0]) * fly; const y = f.from[1] + (f.to[1] - f.from[1]) * fly - Math.sin(Math.PI * fly) * 10;
          return <Atom key={i} el={f.el} x={x} y={y} r={r} k={appear} />;
        })}
      </svg>
      <div style={{ fontSize: vertical ? 64 : 52, fontFamily: SERIF, marginTop: 20, opacity: eqK, transform: `scale(${0.85 + 0.15 * eqK})`, display: 'flex', alignItems: 'baseline' }}>
        {pretty(lhs)}<span style={{ margin: '0 0.5em', color: INK.dim }}>→</span>{pretty(rhs)}
      </div>
      {s.note ? <div style={{ fontSize: vertical ? 40 : 30, color: INK.dim, marginTop: 14, opacity: eqK, textAlign: 'center', maxWidth: '85%' }}>{s.note}</div> : null}
      {!info.ok ? <div style={{ position: 'absolute', bottom: 30, color: PALETTE.red, fontSize: 24 }}>⚠</div> : null}
    </AbsoluteFill>
  );
};
