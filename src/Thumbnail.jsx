import React from 'react';
import { AbsoluteFill } from 'remotion';

const THEMES = {
  Riyaziyyat: { accent: '#5ee7ff', second: '#9c7cff', mark: '∑' },
  Fizika: { accent: '#ffd166', second: '#6dd5ed', mark: 'F=ma' },
  Kimya: { accent: '#71f0bd', second: '#69a7ff', mark: 'H₂O' }
};

export const LessonThumbnail = ({ subject = 'Riyaziyyat', grade = 5, lessonNumber = 1, title = 'Yeni dərs', variant = 0 }) => {
  const theme = THEMES[subject] || THEMES.Riyaziyyat;
  const accents = [theme.accent, theme.second, '#ff8ca8'];
  const accent = accents[Number(variant) % accents.length];
  const titleSize = title.length > 40 ? 57 : title.length > 27 ? 68 : 82;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: 'linear-gradient(125deg,#071321 0%,#10243a 58%,#10132a 100%)', color: '#fff', fontFamily: 'Arial, "Noto Sans", sans-serif' }}>
      <svg width="100%" height="100%" viewBox="0 0 1280 720" style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <radialGradient id="halo"><stop stopColor={accent} stopOpacity=".5"/><stop offset="1" stopColor={accent} stopOpacity="0"/></radialGradient>
          <linearGradient id="card" x1="0" y1="0" x2="1" y2="1"><stop stopColor={accent} stopOpacity=".35"/><stop offset="1" stopColor="#fff" stopOpacity=".04"/></linearGradient>
        </defs>
        <circle cx="1010" cy="350" r="330" fill="url(#halo)" />
        <path d="M910 120 L1220 120 L1080 610 L770 610 Z" fill="url(#card)" stroke={accent} strokeOpacity=".45" strokeWidth="3" />
        <circle cx="1010" cy="350" r="178" fill="#081625" stroke={accent} strokeWidth="7" />
        <circle cx="1010" cy="350" r="145" fill="none" stroke="#fff" strokeOpacity=".14" strokeWidth="2" strokeDasharray="8 12" />
        <path d="M1010 226 L1010 474 M886 350 L1134 350" stroke={accent} strokeOpacity=".62" strokeWidth="5" />
        <circle cx="1010" cy="350" r="96" fill="#142b41" stroke="#fff" strokeOpacity=".7" strokeWidth="3" />
        <text x="1010" y="379" textAnchor="middle" fill="#fff" fontSize="74" fontWeight="800">{theme.mark}</text>
        <circle cx="836" cy="180" r="9" fill={accent}/><circle cx="1170" cy="518" r="7" fill="#fff" opacity=".8"/>
        <path d="M835 552 C900 520 930 535 970 566" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="4" strokeDasharray="8 12"/>
        <circle cx="835" cy="552" r="10" fill={accent}/>
        <path d="M110 592 H710" stroke={accent} strokeWidth="5" opacity=".85"/>
      </svg>
      <div style={{ position: 'absolute', top: 50, left: 66, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 18, height: 18, borderRadius: 20, background: accent, boxShadow: `0 0 22px ${accent}` }} />
        <div style={{ fontSize: 29, fontWeight: 800, letterSpacing: 2, color: '#eaf3ff' }}>DƏRS ASANDIR</div>
      </div>
      <div style={{ position: 'absolute', top: 132, left: 66, padding: '12px 22px', borderRadius: 24, border: `2px solid ${accent}`, color: accent, fontSize: 25, fontWeight: 800, background: '#071321aa' }}>
        {subject.toLocaleUpperCase('az')}  ·  {grade}-Cİ SİNİF  ·  DƏRS {lessonNumber}
      </div>
      <div style={{ position: 'absolute', left: 66, top: 220, width: 650, height: 330, display: 'flex', alignItems: 'center', fontSize: titleSize, fontWeight: 900, lineHeight: 1.05, letterSpacing: -1.5, textShadow: '0 4px 22px #0009', overflow: 'hidden' }}>
        <span style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{title}</span>
      </div>
      <div style={{ position: 'absolute', left: 66, bottom: 54, fontSize: 24, fontWeight: 700, color: '#c2d3e5' }}>VİZUAL İZAH  ·  ADDIM-ADDIM ÖYRƏN</div>
    </AbsoluteFill>
  );
};
