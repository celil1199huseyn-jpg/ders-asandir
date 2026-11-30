import React from 'react';
import { AbsoluteFill } from 'remotion';

export const FinanceThumbnail = ({ variant = 0, title = 'A SURPRISE BILL?' }) => {
  const accent = variant === 1 ? '#ff6675' : '#ffc83d';
  const headline = variant === 2 ? ['BUILD A', 'CASH BUFFER'] : variant === 1 ? ['WHEN LIFE', 'HITS HARD'] : ['A SURPRISE', 'BILL?'];
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 36% 45%, #1d2937 0%, #090b11 58%, #030406 100%)', fontFamily: 'Arial, sans-serif', overflow: 'hidden' }}>
      <svg width="100%" height="100%" viewBox="0 0 1280 720" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff4be"/><stop offset=".5" stopColor="#ffc83d"/><stop offset="1" stopColor="#9d5c12"/></linearGradient>
          <linearGradient id="red" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ff9a93"/><stop offset="1" stopColor="#c92f4b"/></linearGradient>
          <filter id="glow"><feGaussianBlur stdDeviation="12" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <path d="M0 610 Q240 545 500 606 T1280 570 V720 H0Z" fill="#121820"/>
        <path d="M0 632 Q260 568 520 632 T1280 594" fill="none" stroke="#526071" strokeWidth="4" opacity=".42"/>
        <g opacity=".16" stroke="#9eafc6" strokeWidth="2"><path d="M40 160 H510 M40 188 H380 M40 216 H460"/><path d="M750 100 V565 M820 80 V560 M890 95 V555"/></g>
        <g transform={variant === 1 ? 'translate(835 220) rotate(-9)' : variant === 2 ? 'translate(715 225) rotate(7)' : 'translate(860 225) rotate(-7)'}>
          <rect x="-120" y="-145" width="240" height="300" rx="14" fill="#ecebe4" stroke={accent} strokeWidth="8"/>
          <path d="M-82 -90 H78 M-82 -45 H52 M-82 4 H83 M-82 50 H25" stroke="#687183" strokeWidth="11" strokeLinecap="round" opacity=".7"/>
          <circle cx="62" cy="97" r="24" fill="url(#red)"/><path d="M52 97 H72 M62 87 V107" stroke="#fff" strokeWidth="6"/>
        </g>
        <g transform={variant === 2 ? 'translate(450 420) scale(1.2)' : 'translate(430 430) scale(1.08)'}>
          <circle cx="0" cy="-140" r="36" fill="#08090d" stroke="url(#gold)" strokeWidth="13" filter="url(#glow)"/>
          <path d="M0 -102 L0 22 M0 -55 L-60 -8 M0 -55 L60 -8 M0 20 L-50 116 M0 20 L53 116" fill="none" stroke="url(#gold)" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" filter="url(#glow)"/>
        </g>
        <path d={variant === 2 ? 'M290 600 Q470 500 650 600 L650 624 H290Z' : 'M292 580 Q485 512 664 585'} fill="none" stroke={accent} strokeWidth="7" opacity=".8" filter="url(#glow)"/>
        {variant !== 1 ? <path d="M433 255 L480 279 L464 333" fill="none" stroke={accent} strokeWidth="8" strokeLinecap="round" opacity=".8"/> : null}
      </svg>
      <div style={{ position: 'absolute', left: 64, top: 62, width: 630, color: '#fff', fontSize: 24, fontWeight: 800, letterSpacing: 7, textShadow: '0 2px 14px #000' }}>FINANCE SECRETS</div>
      <div style={{ position: 'absolute', left: 62, top: 170, width: 690, color: '#fff', fontSize: 76, lineHeight: .95, fontWeight: 1000, letterSpacing: -2, textShadow: '0 5px 24px #000, 0 0 28px #ffffff30' }}>
        <div>{headline[0]}</div><div style={{ color: accent, marginTop: 14 }}>{headline[1]}</div>
      </div>
      <div style={{ position: 'absolute', left: 70, bottom: 52, color: '#cbd3df', fontSize: 22, fontWeight: 700, letterSpacing: 3 }}>EMERGENCY SAVINGS</div>
      <div style={{ position: 'absolute', right: 42, bottom: 32, color: '#ffffff44', fontSize: 14 }}>{title}</div>
    </AbsoluteFill>
  );
};
