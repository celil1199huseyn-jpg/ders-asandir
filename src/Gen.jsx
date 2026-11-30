// Free-form Shorts: every scene is a React component written by the AI for THAT video (src/gen/index.js), not a template.
import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import scenes from './gen/index.js';
import { K } from './kit.jsx';

const FONT = '"Segoe UI", "Noto Sans", Arial, "DejaVu Sans", sans-serif';
const Stage = ({ Comp, heading, captions }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps;
  const fade = (a, b) => interpolate(t, [a, a + 0.25, b - 0.2, b], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const cap = (captions || []).find((c) => t >= c.from && t < c.to);
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #111216 0%, #030304 75%)', fontFamily: FONT }}>
      <svg width="100%" height="100%" viewBox="0 0 100 178" style={{ position: 'absolute', inset: 0 }}>{Comp ? <Comp t={t} K={K} /> : null}</svg>
      <div style={{ position: 'absolute', top: 190, left: 40, right: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        {heading ? <div style={{ fontSize: 52, fontWeight: 800, color: '#fff', textAlign: 'center', textShadow: '0 0 18px rgba(255,255,255,0.35)', opacity: Math.min(1, t / 0.3) }}>{heading}</div> : null}
        {cap ? <div style={{ fontSize: 46, fontWeight: 700, color: '#ffc83d', textAlign: 'center', textShadow: '0 0 16px rgba(255,200,61,0.45)', opacity: fade(cap.from, cap.to) }}>{cap.text}</div> : null}
      </div>
    </AbsoluteFill>
  );
};
export const Gen = ({ items }) => {
  const { fps } = useVideoConfig(); let at = 0;
  return (<AbsoluteFill>{(items || []).map((it, i) => { const d = Math.max(1, Math.round(it.seconds * fps)); const from = at; at += d;
    return <Sequence key={i} from={from} durationInFrames={d}><Stage Comp={scenes[it.index ?? i]} heading={it.heading} captions={it.captions} /></Sequence>; })}</AbsoluteFill>);
};
