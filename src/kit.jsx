// Drawing kit handed to scenes written by the AI. Canvas = 100 x 178 (the whole vertical phone screen), ground at y ~150.
import React from 'react';
import { Figure as Fig, glowOf } from './Visual.jsx';
import * as M from './kitmath.js';

const FONT = '"Segoe UI", "Noto Sans", Arial, "DejaVu Sans", sans-serif';
// stick figure: (x,y) = feet, size 12-20 (drawn big automatically), pose: stand|walk|run|climb|push|cheer|sad|think|sit
const Figure = ({ x = 50, y = 150, size = 16, pose = 'stand', t = 0, color = M.COLORS.gold, dir = 1 }) => (
  <Fig x={x} y={y} h={size * 2.2} name={pose} ph={t * (pose === 'run' ? 14 : 8)} color={M.COLORS[color] || color} dir={dir} />);
const Coin = ({ x = 50, y = 50, r = 5, label = '$', opacity = 1 }) => (
  <g transform={`translate(${x} ${y})`} opacity={opacity} style={{ filter: glowOf('#ffc83d') }}><circle r={r} fill="#ffc83d" stroke="#b8860b" strokeWidth={0.5} />
    <text textAnchor="middle" dominantBaseline="central" fontSize={r * 0.95} fontWeight={900} fill="#7a5600" fontFamily={FONT}>{label}</text></g>);
// glowing text, auto-shrunk so it never leaves the screen
const Txt = ({ x = 50, y = 90, size = 9, color = 'gold', children, opacity = 1, glow = true }) => {
  const s = String(children); const fs = Math.min(size, 88 / Math.max(3, s.length * 0.6)); const c = M.COLORS[color] || color;
  const cx = Math.max(fs * s.length * 0.3 + 2, Math.min(100 - fs * s.length * 0.3 - 2, x));
  return <text x={cx} y={y} fontSize={fs} fontWeight={800} fill={c} fontFamily={FONT} textAnchor="middle" dominantBaseline="middle" opacity={opacity} style={glow ? { filter: glowOf(c) } : undefined}>{s}</text>;
};
const Line = ({ x1, y1, x2, y2, color = 'white', w = 0.7, p = 1 }) => { const c = M.COLORS[color] || color;
  return <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={c} strokeWidth={w} strokeLinecap="round" style={{ filter: glowOf(c) }} />; };
export const K = { ...M, Figure, Coin, Txt, Line, glowOf, glow: glowOf };
