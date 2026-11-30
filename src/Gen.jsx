// Free-form Shorts: every scene is a React component written by the AI for THAT video (src/gen/index.js), not a template.
import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from 'remotion';
import scenes from './gen/index.js';
import { K } from './kit.jsx';

const FONT = '"Segoe UI", "Noto Sans", Arial, "DejaVu Sans", sans-serif';
// Sound-off story mode: meaning comes from cause-and-effect acting and props.
// No headings, captions, transcript, or other text is composited over the animation.
const Stage = ({ Comp }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 45%, #111216 0%, #030304 75%)' }}>
      <svg width="100%" height="100%" viewBox="0 0 100 178" style={{ position: 'absolute', inset: 0 }}>{Comp ? <Comp t={t} K={K} /> : null}</svg>
    </AbsoluteFill>
  );
};
export const Gen = ({ items }) => {
  const { fps } = useVideoConfig(); let at = 0;
  return (<AbsoluteFill>{(items || []).map((it, i) => { const d = Math.max(1, Math.round(it.seconds * fps)); const from = at; at += d;
    return <Sequence key={i} from={from} durationInFrames={d}><Stage Comp={scenes[it.index ?? i]} /></Sequence>; })}</AbsoluteFill>);
};
