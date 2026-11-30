// Animated "blackboard" scenes in the spirit of 3Blue1Brown/Manim:
//  - board:    shapes are drawn stroke-by-stroke, step by step, and equations
//              are written with the SHAPES THEMSELVES as symbols ([seg] = [sec] - [tri])
//  - reaction: chemistry - real atoms leave the reactant molecules and join into
//              the products (atom counts are taken from the equation by code)
import React from 'react';
import { AbsoluteFill, interpolate as rInterpolate, spring as rSpring, useCurrentFrame, useVideoConfig } from 'remotion';
// model-written numbers can give equal keyframes ([0,0]) or 0-length springs: never let that crash a render
const interpolate = (x, inR, outR, o) => {
  const r = []; inR.forEach((v, i) => { const n = Number.isFinite(v) ? v : 0; r.push(i ? Math.max(n, r[i - 1] + 1e-3) : n); });
  return rInterpolate(Number.isFinite(x) ? x : 0, r, outR.map((v) => (Number.isFinite(v) ? v : 0)), o);
};
const spring = (o) => rSpring({ ...o, ...(o.durationInFrames !== undefined ? { durationInFrames: Math.max(1, Math.round(o.durationInFrames) || 1) } : {}) });

let SK = 1; // size multiplier for stick figures / props (set per scene by Board)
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
  // points outside [ymin, ymax] are left out (the curve leaves the box instead of running along its edge)
  let d = ''; let pen = false;
  for (let i = 0; i <= 240; i++) {
    const vx = x0 + ((x1 - x0) * i) / 240; const vy = f(vx);
    if (!Number.isFinite(vy) || vy < y0 - 1e-9 || vy > y1 + 1e-9) { pen = false; continue; }
    const py = y + h - ((vy - y0) / (y1 - y0)) * h;
    d += `${pen ? ' L' : ' M'} ${(x + (w * i) / 240).toFixed(2)} ${py.toFixed(2)}`; pen = true;
  }
  return d.trim();
}


// ---------- continuous animation: keyframes ----------
// Any numeric field of a shape may be a list of keyframes, e.g. "cx":[20,80,50] or "to":[0,360]:
// it glides through them (eased) from the moment the shape is drawn until its "animUntil" step / the end of the scene.
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
export function kf(v, p) {
  if (!Array.isArray(v) || !v.length || !v.every((x) => Number.isFinite(Number(x)))) return v;
  if (v.length === 1) return Number(v[0]);
  const q = Math.min(1, Math.max(0, p)) * (v.length - 1); const i = Math.min(v.length - 2, Math.floor(q));
  return Number(v[i]) + (Number(v[i + 1]) - Number(v[i])) * ease(q - i);
}
const NO_KF = new Set(['points', 'path', 'morph', 'values', 'labels', 'lines', 'params', 'series']);
export function resolveShape(sh, p, params) {
  const out = {};
  for (const [k, v] of Object.entries(sh)) out[k] = NO_KF.has(k) ? v : kf(v, p);
  if (Array.isArray(sh.morph) && sh.morph.length && Array.isArray(sh.points)) { // polygon shape-shifting
    const frames = [sh.points, ...sh.morph].filter((f) => Array.isArray(f) && f.length === sh.points.length);
    if (frames.length > 1) out.points = sh.points.map((_, j) => [kf(frames.map((f) => f[j][0]), p), kf(frames.map((f) => f[j][1]), p)]);
  }
  if (sh.kind === 'graph' && params && typeof sh.fn === 'string') {
    let fn = sh.fn;
    for (const [name, val] of Object.entries(params)) if (/^[a-wyz]$/i.test(name)) fn = fn.replace(new RegExp(`(?<![a-z])${name}(?![a-z])`, 'gi'), `(${val})`);
    out.fn = fn;
  }
  return out;
}
const fmtParam = (v, d) => (Number.isFinite(v) ? v.toFixed(d) : '?');

// ---------- timing ----------
// step k starts when the teacher starts sentence k (beats from the voice track); otherwise evenly spread
const useStep = (frames, steps, beats) => {
  const frame = useCurrentFrame();
  const per = (frames * 0.85) / Math.max(1, steps);
  const startOf = (k) => {
    const i = Math.max(0, Math.round(k));
    if (Array.isArray(beats) && beats.length) return Number.isFinite(beats[Math.min(i, beats.length - 1)]) ? beats[Math.min(i, beats.length - 1)] : Math.round(i * per);
    return Math.round(i * per);
  };
  let current = 0; for (let k = 0; k < steps; k++) if (frame >= startOf(k)) current = k;
  return { frame, per, startOf, current };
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
  const rot = Number(s.rotate) || 0, sc = Number.isFinite(Number(s.scale)) ? Number(s.scale) : 1;
  const ox = Number.isFinite(Number(s.ox)) ? +s.ox : (Number.isFinite(+s.cx) ? +s.cx : Number.isFinite(+s.x) ? +s.x : 50);
  const oy = Number.isFinite(Number(s.oy)) ? +s.oy : (Number.isFinite(+s.cy) ? +s.cy : Number.isFinite(+s.y) ? +s.y : 50);
  const g = { transform: `translate(${dx}px, ${dy}px)${rot || sc !== 1 ? ` translate(${ox}px, ${oy}px) rotate(${-rot}deg) scale(${sc}) translate(${-ox}px, ${-oy}px)` : ''}`, transformBox: 'view-box' };
  if (s.kind === 'text' || s.kind === 'label') {
    const o = interpolate(t, [0, fps * 0.5], [0, 1], { extrapolateRight: 'clamp' });
    const fs0 = +s.size || 5; const fsz = SK > 2 ? Math.min(fs0 * 1.25, 90 / Math.max(3, String(s.text).length * 0.58)) : fs0;
    return <text x={SK > 2 ? Math.max(fsz * String(s.text).length * 0.3 + 2, Math.min(100 - fsz * String(s.text).length * 0.3 - 2, +s.x || 0)) : (+s.x || 0)} y={+s.y || 0} fill={stroke} fontSize={fsz} fontFamily={s.italic === false ? SANS : SERIF} fontWeight={s.italic === false ? 700 : 400} fontStyle={s.italic === false ? 'normal' : 'italic'}
      textAnchor="middle" dominantBaseline="middle" opacity={o} style={g}>{s.text}</text>;
  }
  if (s.kind === 'counter') { // a number that ticks up/down live (counts, money, speed...)
    const dur = Math.max(1, Math.round(fps * (Number(s.seconds) || 2)));
    const p = interpolate(t, [0, dur], [0, 1], { extrapolateRight: 'clamp' });
    const v = (Number(s.from) || 0) + ((Number(s.to) || 0) - (Number(s.from) || 0)) * ease(p);
    const d = Number.isFinite(Number(s.decimals)) ? Number(s.decimals) : 0;
    const fmtN = (x) => (Math.abs(x) >= 1000 ? Number(x).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : Number(x).toFixed(d));
    const txt = `${s.prefix || ''}${fmtN(v)}${s.suffix || ''}`;
    const maxLen = `${s.prefix || ''}${Math.max(Math.abs(+s.from || 0), Math.abs(+s.to || 0)).toFixed(d)}${s.suffix || ''}`.length;
    const csz = SK > 2 ? Math.min((+s.size || 7) * 1.4, 88 / Math.max(3, maxLen * 0.62)) : (+s.size || 7);
    const cx = SK > 2 ? Math.max(csz * maxLen * 0.31 + 2, Math.min(100 - csz * maxLen * 0.31 - 2, +s.x || 50)) : (+s.x || 50);
    return <text x={cx} y={+s.y || 50} fill={stroke} fontSize={csz} fontFamily={SANS} fontWeight={800} textAnchor="middle" dominantBaseline="middle" style={{ ...g, filter: SK > 2 ? glowOf(stroke) : undefined }}>
      {txt}</text>;
  }
  if (s.kind === 'point') {
    const k = spring({ frame: t, fps, config: { damping: 12 } });
    return <circle cx={+s.x || 0} cy={+s.y || 0} r={(+s.r || 1) * k} fill={stroke} style={g} />;
  }
  if (s.kind === 'atom') return <Atom el={s.el} x={+s.x || 50} y={+s.y || 50} r={+s.r || 5} k={spring({ frame: t, fps, config: { damping: 12 } })} />;
  if (STICK_KINDS.includes(s.kind)) return <StickThing s={s} t={t} fps={fps} frame={frame} start={start} />;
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
      display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginBottom: size * 0.35, justifyContent: 'center',
      maxWidth: '100%', overflowWrap: 'anywhere', textAlign: 'center' }}>
      {parts.map((p, i) => {
        const m = /^\[([\w-]+)\]$/.exec(p);
        return m ? <Icon key={i} s={shapes.find((x) => x.id === m[1])} size={size * 1.25} /> : <span key={i} style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{p}</span>;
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
  const { frame, startOf, current } = useStep(frames, steps, s.__beats);
  const paper = s.theme === 'paper';
  const endF = frames * 0.95;
  // scene parameters (e.g. a, h, k of a parabola) glide through their keyframes over the scene; lines show them live: {h}
  const pStart = startOf(1) || Math.round(frames * 0.15);
  const pp = interpolate(frame, [pStart, endF], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const params = {}; for (const [k, v] of Object.entries(s.params || {})) params[k] = kf(Array.isArray(v) ? v : [v], pp);
  const digits = Number.isFinite(Number(s.paramDigits)) ? Number(s.paramDigits) : 2;
  const live = (txt) => String(txt).replace(/\{(\w+)\}/g, (m, k) => (k in params ? fmtParam(params[k], digits) : m));
  const winOf = (sh) => {
    const a = startOf(+sh.step || 0) + Math.round(fps * 0.9);
    const b = sh.animUntil !== undefined ? startOf(+sh.animUntil) : endF;
    return interpolate(frame, [a, Math.max(a + 1, b)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  };
  const full = !!s.full && vertical;
  SK = full ? 2.2 : (vertical ? 1.3 : 1.25);
  // the drawing fills the whole 9:16 frame (y from 0 to 178)
  const boardSize = vertical ? width * 0.9 : height * 0.74;
  const eqSize = vertical ? 44 : 30;
  const heading = s.heading ? (
    <div style={{ fontFamily: SANS, fontSize: vertical ? 46 : 38, fontWeight: 800, color: s.theme === 'paper' ? '#9a4f00' : PALETTE.yellow, textAlign: 'center',
      opacity: interpolate(frame, [0, 12], [0, 1], { extrapolateRight: 'clamp' }) }}>{s.heading}</div>
  ) : null;
  const board = (
    <svg width={full ? '100%' : boardSize} height={full ? '100%' : boardSize} viewBox={full ? '0 0 100 178' : '0 0 100 100'}
      style={full ? { position: 'absolute', inset: 0 } : { overflow: 'visible', filter: paper ? 'drop-shadow(0 10px 8px rgba(0,0,0,0.28))' : undefined }}>
      <g transform={full ? 'translate(0 -18)' : undefined}>
        {shapes.map((sh, i) => (sh.until !== undefined && frame >= startOf(+sh.until)) ? null :
          <g key={sh.id || i} style={(+sh.step || 0) === current && current > 0 ? { filter: `drop-shadow(0 0 ${1 + 0.8 * Math.sin(frame / 6)}px #ffc83d)` } : undefined}>
            <Shape s={{ ...resolveShape(sh, winOf(sh), params), ...(paper && !sh.color ? { color: '#23262d' } : {}) }} start={startOf(+sh.step || 0)} frame={frame} fps={fps} /></g>)}
      </g>
    </svg>
  );
  const eqs = (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {lines.map((l, i) => <EqLine key={i} line={{ ...l, text: live(l.text), color: l.color || ((+l.step || 0) === current ? (paper ? '#b25e00' : 'yellow') : (paper ? '#23262d' : undefined)) }} shapes={shapes} start={startOf(+l.step || 0) + Math.round(fps * 0.3)} frame={frame} fps={fps} size={eqSize} />)}
    </div>
  );
  if (full) { // cinematic short: drawing fills the frame, heading + captions float at the top (like a title card)
    return (
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #111216 0%, #030304 75%)' }}>
        {board}
        <div style={{ position: 'absolute', top: height * 0.1, left: 40, right: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          {s.heading ? <div style={{ fontFamily: SANS, fontSize: 52, fontWeight: 800, color: '#ffffff', textAlign: 'center', textShadow: '0 0 18px rgba(255,255,255,0.35)',
            opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' }) }}>{s.heading}</div> : null}
          {lines.map((l, i) => { if ((+l.step || 0) !== current) return null; const st = startOf(+l.step || 0); const o2 = interpolate(frame, [st, st + 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
            return <div key={i} style={{ fontFamily: SANS, fontSize: 46, fontWeight: 700, color: col(l.color, '#ffc83d'), textAlign: 'center', opacity: o2,
              transform: `translateY(${(1 - o2) * 14}px)`, textShadow: '0 0 16px rgba(255,200,61,0.45)' }}>{live(l.text).replace(/\[[\w-]+\]/g, '')}</div>; })}
        </div>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: paper ? 'radial-gradient(ellipse at 50% 40%, #ecebe6 0%, #cfccc4 60%, #a9a59c 100%)' : INK.bg, alignItems: 'center', justifyContent: 'center', padding: vertical ? '110px 40px' : '30px 60px' }}>
      {paper ? <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.18, mixBlendMode: 'multiply' }}>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" /></filter>
        <rect width="100%" height="100%" filter="url(#grain)" /></svg> : null}
      {heading}
      <div style={{ display: 'flex', flexDirection: vertical ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: vertical ? 30 : 50, flex: 1, width: '100%' }}>
        {board}
        {lines.length ? <div style={{ flex: vertical ? 'none' : 1, minWidth: 0, maxWidth: vertical ? '100%' : '48%' }}>{eqs}</div> : null}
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


// ---------- minimal "stick figure" world (motivational / finance explainers) ----------
// Everything is white-on-black with a soft glow. Units are board units (0..100).
export const STICK_KINDS = ['figure', 'stairs', 'ladder', 'bar', 'coin', 'ball', 'ground', 'platform', 'trend', 'pile', 'terrain', 'jar', 'crate', 'grid'];
const GLOW = 'drop-shadow(0 0 1.2px rgba(255,255,255,0.9)) drop-shadow(0 0 3px rgba(255,255,255,0.35))';
// glow in the figure's own colour (gold figures glow gold)
export const glowOf = (c) => { const h = String(c || '#ffffff').replace('#', ''); const v = h.length === 6 ? h : 'ffffff';
  const r = parseInt(v.slice(0, 2), 16), g = parseInt(v.slice(2, 4), 16), b = parseInt(v.slice(4, 6), 16);
  return `drop-shadow(0 0 1.2px rgba(${r},${g},${b},0.95)) drop-shadow(0 0 4px rgba(${r},${g},${b},0.45))`; };

// joint angles (degrees from straight down) for each pose; walking/climbing swing with phase
function pose(name, ph) {
  const sw = Math.sin(ph) * 28, sw2 = Math.sin(ph + Math.PI) * 28;
  switch (name) {
    case 'walk': return { la: sw, ra: sw2, ll: sw2 * 0.9, rl: sw * 0.9, knee: Math.abs(Math.sin(ph)) * 18, lean: 4 };
    case 'run': return { la: sw * 1.8, ra: sw2 * 1.8, ll: sw2 * 1.4, rl: sw * 1.4, knee: Math.abs(Math.sin(ph)) * 40, lean: 12 };
    case 'climb': return { la: 160 + sw * 0.6, ra: 160 + sw2 * 0.6, ll: 20 + sw * 0.8, rl: 20 + sw2 * 0.8, knee: 50, lean: 0 };
    case 'cheer': return { la: 150 + Math.sin(ph * 2) * 10, ra: -150 - Math.sin(ph * 2) * 10, ll: 10, rl: -10, knee: 0, lean: 0 };
    case 'sad': return { la: 8, ra: -8, ll: 4, rl: -4, knee: 0, lean: 0, head: 10 };
    case 'sit': return { la: 40, ra: 40, ll: 85, rl: 85, knee: -80, lean: -10 };
    case 'think': return { la: 10, ra: -140, ll: 4, rl: -4, knee: 0, lean: 0, head: -6 };
    case 'push': return { la: 70 + sw * 0.2, ra: 70 + sw2 * 0.2, ll: sw2 * 0.9, rl: sw * 0.9, knee: Math.abs(Math.sin(ph)) * 18, lean: 25 };
    default: return { la: 10 + Math.sin(ph * 0.35) * 5, ra: -10 - Math.sin(ph * 0.35) * 5, ll: 4, rl: -4, knee: 0, lean: Math.sin(ph * 0.2) * 1.5 };
  }
}
export function Figure({ x, y, h = 16, name = 'stand', ph = 0, color = '#f2f4f8', dir = 1 }) {
  // (x, y) = feet on the ground; h = height
  const p = pose(name, ph); const u = h / 16;
  const hip = [0, -7 * u], neck = [0, -13.2 * u];
  const seg = (o, len, a) => [o[0] + Math.sin((a * Math.PI) / 180) * len, o[1] + Math.cos((a * Math.PI) / 180) * len];
  const lk = seg(hip, 3.6 * u, p.ll), rk = seg(hip, 3.6 * u, p.rl);
  const lf = seg(lk, 3.6 * u, p.ll - p.knee), rf = seg(rk, 3.6 * u, p.rl - p.knee);
  const le = seg(neck, 3 * u, p.la), re = seg(neck, 3 * u, p.ra);
  const lh = seg(le, 3 * u, p.la * 0.8), rh = seg(re, 3 * u, p.ra * 0.8);
  const L = (a, b, k) => <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
  return (
    <g transform={`translate(${x} ${y}) scale(${dir} 1) rotate(${p.lean} 0 ${-7 * u})`} stroke={color} strokeWidth={1.05 * u} strokeLinecap="round" fill="none" style={{ filter: glowOf(color) }}>
      {L(hip, neck, 'b')}{L(hip, lk, 1)}{L(lk, lf, 2)}{L(hip, rk, 3)}{L(rk, rf, 4)}{L(neck, le, 5)}{L(le, lh, 6)}{L(neck, re, 7)}{L(re, rh, 8)}
      <circle cx={0} cy={-15.4 * u + (p.head || 0) * 0.02 * u} r={1.9 * u} fill={color} stroke="none" />
    </g>
  );
}
function StickThing({ s, t, fps, frame, start }) {
  const n = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const color = col(s.color, '#f2f4f8');
  const k = interpolate(t, [0, fps * 0.6], [0, 1], { extrapolateRight: 'clamp' });
  if (s.kind === 'ground') return <line x1={n(s.x1, 0)} y1={n(s.y, 80)} x2={n(s.x2, 100)} y2={n(s.y, 80)} stroke={color} strokeWidth={0.5 * Math.sqrt(SK)} opacity={k} style={{ filter: glowOf(color) }} />;
  if (s.kind === 'platform') return <rect x={n(s.x, 40)} y={n(s.y, 60)} width={n(s.w, 20)} height={n(s.h, 20)} fill={col(s.fill, '#3a3d45')} stroke={color} strokeWidth={0.4} opacity={k} />;
  if (s.kind === 'trend') { // a stock-chart line drawn left to right: red when falling, gold when rising
    const vals = (Array.isArray(s.series) ? s.series : [5, 4, 6, 3, 7, 9]).map(Number).filter(Number.isFinite);
    const x = n(s.x, 0), y = n(s.y, 20), w = n(s.w, 100), h = n(s.h, 60);
    const lo = Math.min(...vals), hi = Math.max(...vals); const span = hi - lo || 1;
    const P = vals.map((v, i) => [x + (w * i) / Math.max(1, vals.length - 1), y + h - ((v - lo) / span) * h]);
    const p = interpolate(t, [0, fps * n(s.seconds, 3)], [0, 1], { extrapolateRight: 'clamp' });
    const upto = p * (P.length - 1);
    const segs = [];
    for (let i = 0; i < P.length - 1 && i < upto; i++) {
      const f = Math.min(1, upto - i); const a = P[i], b = P[i + 1];
      const e = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      const c = vals[i + 1] < vals[i] ? col(s.down, '#ff3b3b') : col(s.up, '#ffc83d');
      segs.push(<line key={i} x1={a[0]} y1={a[1]} x2={e[0]} y2={e[1]} stroke={c} strokeWidth={n(s.width, 0.9) * Math.sqrt(SK)} strokeLinecap="round" style={{ filter: glowOf(c) }} />);
    }
    // optional rider: a figure standing on point "at" of the line (sad on a fall, cheering on a rise)
    const r = s.rider && Number.isFinite(Number(s.rider.at)) ? Math.max(0, Math.min(P.length - 1, Math.round(Number(s.rider.at)))) : null;
    const rider = r !== null && upto >= r ? <Figure x={P[r][0]} y={P[r][1]} h={n(s.rider.size, 12) * SK} name={s.rider.pose || 'stand'} ph={t / fps * 8} color={col(s.rider.color, '#ffc83d')} /> : null;
    return <g>{segs}{rider}</g>;
  }
  if (s.kind === 'pile') { // a heap of gold coins (wealth)
    const x = n(s.x, 50), y = n(s.y, 80), w = n(s.w, 24), m = Math.max(3, Math.min(90, n(s.count, 25) * (SK > 2 ? 2 : 1)));
    const g2 = spring({ frame: t, fps, config: { damping: 16 } });
    const coins = Array.from({ length: m }, (_, i) => { const row = Math.floor(Math.sqrt(i * 2)); const off = ((i * 37) % 17) / 17 - 0.5;
      return [x + off * w * SK * (1 - row / 12), y - row * 1.6 * SK * g2]; });
    return <g style={{ filter: glowOf('#ffc83d') }}>{coins.map(([cx, cy], i) => <ellipse key={i} cx={cx} cy={cy} rx={1.6 * SK} ry={0.9 * SK} fill="#ffc83d" stroke="#9a6b00" strokeWidth={0.2} />)}</g>;
  }
  if (s.kind === 'terrain') { // a hill / cliff / valley: points of the top edge, filled down to the bottom
    const pts = (Array.isArray(s.points) ? s.points : [[0, 80], [100, 80]]).map((q) => [n(q[0], 0), n(q[1], 80)]);
    const bottom = n(s.bottom, 200);
    const d = `M ${pts[0][0]} ${bottom} L ${pts.map((q) => q.join(' ')).join(' L ')} L ${pts[pts.length - 1][0]} ${bottom} Z`;
    return <g opacity={k}><defs><linearGradient id={`tg${s.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a4d55" /><stop offset="1" stopColor="#0d0e11" /></linearGradient></defs>
      <path d={d} fill={`url(#tg${s.id})`} stroke="#9aa0ab" strokeWidth={0.35} /></g>;
  }
  if (s.kind === 'grid') { // a habit calendar: cells light up one after another (consistency)
    const x = n(s.x, 10), y = n(s.y, 90), w = n(s.w, 80), h = n(s.h, 50), cols = Math.max(2, Math.min(30, n(s.cols, 10))), rows = Math.max(1, Math.min(20, n(s.rows, 5)));
    const total = cols * rows, p = interpolate(t, [0, fps * n(s.seconds, 4)], [0, 1], { extrapolateRight: 'clamp' }), lit = Math.floor(p * total);
    const cw = w / cols, ch = h / rows; const c = col(s.color, '#ffc83d');
    return <g opacity={k}>{Array.from({ length: total }, (_, i) => { const cx = x + (i % cols) * cw, cy = y + Math.floor(i / cols) * ch; const on = i < lit;
      return <rect key={i} x={cx + cw * 0.08} y={cy + ch * 0.08} width={cw * 0.84} height={ch * 0.84} rx={cw * 0.15} fill={on ? c : 'none'} stroke={on ? c : '#444a55'} strokeWidth={0.35} style={on ? { filter: glowOf(c) } : undefined} />; })}</g>;
  }
  if (s.kind === 'crate') { // a heavy box that is pushed along a path
    const path = (Array.isArray(s.path) && s.path.length ? [[n(s.x, 50), n(s.y, 80)], ...s.path.map((q) => [n(q[0], 50), n(q[1], 80)])] : [[n(s.x, 50), n(s.y, 80)]]);
    const p = path.length > 1 ? interpolate(t, [0, Math.max(1, Math.round(fps * n(s.seconds, 3)))], [0, 1], { extrapolateRight: 'clamp' }) : 0;
    const segs = path.length - 1; const fi = Math.min(Math.max(0, segs - 1), Math.floor(p * segs)); const fp = p * segs - fi;
    const [x, y] = segs > 0 ? [path[fi][0] + (path[fi + 1][0] - path[fi][0]) * fp, path[fi][1] + (path[fi + 1][1] - path[fi][1]) * fp] : path[0];
    const w = n(s.w, 14); const c = col(s.color, '#8b93a3');
    return <g opacity={k} transform={`translate(${x} ${y})`}><rect x={-w / 2} y={-w} width={w} height={w} fill="#20232b" stroke={c} strokeWidth={0.6} style={{ filter: glowOf(c) }} />
      <text y={-w / 2} textAnchor="middle" dominantBaseline="central" fontSize={w * 0.45} fontWeight={900} fill={c} fontFamily={SANS}>{String(s.label || '').slice(0, 6)}</text></g>;
  }
  if (s.kind === 'jar') { // a glass jar that fills with gold coins; a "$5" coin drops in every beat
    const x = n(s.x, 50), yb = n(s.y, 150), w = n(s.w, 46), h = n(s.h, 62), secs = n(s.seconds, 5);
    const M = Math.max(4, Math.min(24, Math.round(secs / 0.4))), gap = (fps * secs) / M;
    const landed = Math.min(M, Math.max(0, Math.floor(t / gap)));
    const lvl = (s.drain ? 1 - landed / M : landed / M) * (h - 5);
    const i = Math.min(M - 1, landed); const ft = (t - i * gap) / gap; // fall progress of the coin in flight
    const topY = yb - h - 22, surf = yb - 2.5 - ((i + 1) / M) * (h - 5);
    const cy = topY + (surf - topY) * Math.min(1, Math.max(0, ft)) ** 2;
    const flying = !s.drain && t < gap * M && ft >= 0;
    const leak = s.drain && t < gap * M ? ((t % gap) / gap) : -1;
    const gid = `jar${s.id || 'x'}`;
    return <g opacity={k}>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#c98a00" /></linearGradient></defs>
      <rect x={x - w / 2 + 1.2} y={yb - 2.5 - lvl} width={w - 2.4} height={lvl} fill={`url(#${gid})`} opacity={0.92} style={{ filter: glowOf('#ffc83d') }} />
      <path d={`M ${x - w / 2 + 3} ${yb - h} H ${x - w / 2} V ${yb - 3} Q ${x - w / 2} ${yb} ${x - w / 2 + 3} ${yb} H ${x + w / 2 - 3} Q ${x + w / 2} ${yb} ${x + w / 2} ${yb - 3} V ${yb - h} H ${x + w / 2 - 3}`}
        fill="none" stroke="#ffffff" strokeWidth={0.7} strokeLinecap="round" style={{ filter: glowOf('#ffffff') }} />
      {leak >= 0 ? <g transform={`translate(${x} ${yb + 2 + leak * 22})`}><circle r={3.6} fill="#ffc83d" stroke="#b8860b" strokeWidth={0.4} opacity={1 - leak * 0.7} style={{ filter: glowOf('#ffc83d') }} /></g> : null}
      {flying ? <g transform={`translate(${x + ((i * 7) % 9 - 4)} ${cy})`}><circle r={4.2} fill="#ffc83d" stroke="#b8860b" strokeWidth={0.4} style={{ filter: glowOf('#ffc83d') }} />
        <text textAnchor="middle" dominantBaseline="central" fontSize={4.2} fontWeight={900} fill="#7a5600" fontFamily={SANS}>{s.coinLabel || '$5'}</text></g> : null}
    </g>;
  }
  if (s.kind === 'stairs') {
    const x = n(s.x, 20), y = n(s.y, 80), w = n(s.w, 60), h = n(s.h, 50), m = Math.max(2, Math.min(30, n(s.steps, 8)));
    const shown = Math.ceil(m * interpolate(t, [0, fps * 1.2], [0, 1], { extrapolateRight: 'clamp' }));
    let d = `M ${x} ${y}`;
    for (let i = 0; i < shown; i++) d += ` V ${y - (h * (i + 1)) / m} H ${x + (w * (i + 1)) / m}`;
    return <path d={d} fill="none" stroke={color} strokeWidth={0.5 * Math.sqrt(SK)} style={{ filter: glowOf(color) }} />;
  }
  if (s.kind === 'ladder') {
    const x = n(s.x, 40), y = n(s.y, 90), w = n(s.w, 12), h = n(s.h, 70), r = Math.max(3, Math.min(30, n(s.rungs, 12)));
    return (<g stroke={color} strokeWidth={0.45 * Math.sqrt(SK)} opacity={k} style={{ filter: glowOf(color) }}>
      <line x1={x} y1={y} x2={x} y2={y - h} /><line x1={x + w} y1={y} x2={x + w} y2={y - h} />
      {Array.from({ length: r }, (_, i) => <line key={i} x1={x} x2={x + w} y1={y - (h * (i + 0.5)) / r} y2={y - (h * (i + 0.5)) / r} />)}
    </g>);
  }
  if (s.kind === 'bar') { // grows from the ground; value label on top
    const x = n(s.x, 45), y = n(s.y, 80), w = n(s.w, 8), h = n(s.h, 30);
    const g = spring({ frame: t, fps, config: { damping: 18 }, durationInFrames: Math.round(fps * n(s.seconds, 1.2)) });
    return (<g>
      <defs><linearGradient id={`bg${s.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={col(s.fill, '#ffffff')} /><stop offset="1" stopColor={col(s.fill, '#ffffff')} stopOpacity={0.35} /></linearGradient></defs>
      <rect x={x} y={y - h * g} width={w} height={h * g} fill={`url(#bg${s.id})`} rx={0.6} />
      {s.label ? <text x={x + w / 2} y={y + 4} fill={INK.dim} fontSize={3} textAnchor="middle" fontFamily={SANS}>{s.label}</text> : null}
      {s.value ? <text x={x + w / 2} y={y - h * g - 2} fill={color} fontSize={3.4 * Math.min(SK, 1.8)} fontWeight={700} textAnchor="middle" fontFamily={SANS} opacity={g}>{s.value}</text> : null}
    </g>);
  }
  if (s.kind === 'coin') {
    const drop = spring({ frame: t, fps, config: { damping: 9 } });
    const x = n(s.x, 50), y = n(s.y, 50) - (1 - drop) * 25;
    return <g transform={`translate(${x} ${y})`} opacity={k}><circle r={n(s.r, 3) * SK} fill="#ffc83d" stroke="#b8860b" strokeWidth={0.4} />
      <text textAnchor="middle" dominantBaseline="central" fontSize={n(s.r, 3) * 1.1 * SK} fontWeight={900} fill="#7a5600" fontFamily={SANS}>$</text></g>;
  }
  if (s.kind === 'ball') { // a snowball that rolls along and grows (compounding)
    const p = interpolate(t, [0, fps * n(s.seconds, 3)], [0, 1], { extrapolateRight: 'clamp' });
    const r0 = n(s.r, 2), r1 = n(s.r2, r0 * 4), r = (r0 + (r1 - r0) * p * p) * (SK > 2 ? 1.7 : 1);
    const x = n(s.x, 10) + (n(s.x2, 80) - n(s.x, 10)) * p, y = n(s.y, 80) - r;
    return <g transform={`translate(${x} ${y}) rotate(${p * 720})`}><circle r={r} fill="url(#ballg)" />
      <defs><radialGradient id="ballg" cx="0.35" cy="0.35"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#6d717a" /></radialGradient></defs></g>;
  }
  // figure: walks (or runs/climbs) along "path" [[x,y],...] while it moves; otherwise holds its pose
  const path = Array.isArray(s.path) && s.path.length ? [[n(s.x, 50), n(s.y, 80)], ...s.path.map((q) => [n(q[0], 50), n(q[1], 80)])] : [[n(s.x, 50), n(s.y, 80)]];
  const dur = Math.max(1, Math.round(fps * n(s.seconds, 2.5)));
  const p = path.length > 1 ? interpolate(t, [0, dur], [0, 1], { extrapolateRight: 'clamp' }) : 0;
  const segs = path.length - 1; const fi = Math.min(segs - 1, Math.floor(p * segs)); const fp = p * segs - fi;
  const [x, y] = segs > 0 ? [path[fi][0] + (path[fi + 1][0] - path[fi][0]) * fp, path[fi][1] + (path[fi + 1][1] - path[fi][1]) * fp] : path[0];
  const moving = segs > 0 && p < 1;
  const name = moving ? (s.pose === 'run' || s.pose === 'climb' || s.pose === 'push' ? s.pose : 'walk') : (s.endPose || s.pose || 'stand');
  const dir = segs > 0 && path[segs][0] < path[0][0] ? -1 : 1;
  return <g opacity={k}><Figure x={x} y={y} h={n(s.size, 16) * SK} name={name} ph={(frame - start) / fps * (s.pose === 'run' ? 14 : 8)} color={color} dir={dir} />
    {s.label ? <text x={x} y={y - n(s.size, 16) * SK * 1.25} fill={color} fontSize={3.2 * Math.min(SK, 1.8)} textAnchor="middle" fontFamily={SANS}>{s.label}</text> : null}</g>;
}
