import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Figure, Grain, blinkAt } from "./upstream/assets/template/kit";

const frames = { purchase: 0, arrives: 180, bills: 360, squeeze: 570, ending: 780, end: 900 };
const ease = (x:number) => {const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
const fade=(f:number,a:number,b:number)=>ease((f-a)/(b-a));
const Text:React.FC<{x:number;y:number;children:string;size?:number;color?:string;opacity?:number}> = ({x,y,children,size=46,color="#f4f4f1",opacity=1}) => <text x={x} y={y} textAnchor="middle" fontFamily="Arial,sans-serif" fontWeight="800" fontSize={size} fill={color} opacity={opacity}>{children}</text>;
const Phone:React.FC<{x:number;y:number;f:number;lit:boolean}> = ({x,y,f,lit}) => <g transform={`translate(${x} ${y})`}>
  {/* life-size 15 cm handset; the close-up is achieved by camera, never by inflating the prop */}
  <rect x="-13" y="-25" width="26" height="50" rx="5" fill="#141a2b" stroke="#d4d5e8" strokeWidth="2"/>
  <rect x="-10.5" y="-20" width="21" height="40" rx="2.5" fill={lit?"#26324a":"#171b28"}/>
  <circle cx="0" cy="-22.5" r="1" fill="#a8aec2"/>
  <rect x="-7" y="-13" width="14" height="11.5" rx="2" fill="#efaa76"/>
  <path d="M-7-8h14M-3.5-13v11.5M3.5-13v11.5" stroke="#754a38" strokeWidth="1" opacity=".8"/>
  <Text x={0} y={3.5} size={5} color="#ffffff">$120</Text>
  <rect x="-8" y="7" width="16" height="6.5" rx="3" fill="#55d7b1"/>
  <Text x={0} y={12} size={3} color="#12252a">BUY</Text>
</g>;
const Bill:React.FC<{x:number;y:number;opacity:number;tilt:number}> = ({x,y,opacity,tilt})=><g transform={`translate(${x} ${y}) rotate(${tilt})`} opacity={opacity}>
  <rect x="-76" y="-45" width="152" height="90" rx="12" fill="#f1ede2" stroke="#d0c4a7" strokeWidth="4"/>
  <circle cx="-45" cy="0" r="14" fill="#53d8af"/>
  <Text x={12} y={13} size={25} color="#263044">$30</Text>
</g>;

export const FinanceInstallments:React.FC=()=>{
 const f=useCurrentFrame();
 const entering=interpolate(f,[0,90],[80,385],{extrapolateRight:"clamp"});
 const walk=f<90?f/8:0;
 const boxPop=fade(f,155,190)*(1-fade(f,355,385));
 const bills=Array.from({length:4},(_,i)=>({x:390+i*105,y:630+Math.sin((f-i*12)/11)*6,o:fade(f,350+i*35,395+i*35)}));
 const paid=Math.max(0,Math.min(3,Math.floor((f-560)/42)+1));
 const balance=Math.max(10,100-paid*30);
 const face=f<430?"happy":f<570?"neutral":"worried";
 const camera=f>85&&f<190?interpolate(f,[85,130,190],[1,3,1],{extrapolateLeft:"clamp",extrapolateRight:"clamp"}):f>560&&f<780?interpolate(f,[560,780],[1,1.12]):1;
 const focusX=f>85&&f<190?interpolate(f,[85,130,190],[540,455,540],{extrapolateLeft:"clamp",extrapolateRight:"clamp"}):540;
 const focusY=f>85&&f<190?interpolate(f,[85,130,190],[960,1200,960],{extrapolateLeft:"clamp",extrapolateRight:"clamp"}):960;
 return <AbsoluteFill style={{background:"#101425",overflow:"hidden"}}>
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{position:"absolute",inset:0}}>
   <defs>
    <radialGradient id="halo"><stop stopColor="#34426b"/><stop offset="1" stopColor="#101425"/></radialGradient>
    <linearGradient id="floor" x2="0" y2="1"><stop stopColor="#23263d"/><stop offset="1" stopColor="#131522"/></linearGradient>
    <filter id="glow"><feGaussianBlur stdDeviation="18" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
   </defs>
   <g transform={`translate(540 960) scale(${camera}) translate(-${focusX} -${focusY})`}>
    <rect width="1080" height="1920" fill="url(#halo)"/>
    <circle cx="750" cy="580" r="360" fill="#7d5cff" opacity=".09" filter="url(#glow)"/>
    <path d="M0 1390H1080V1920H0Z" fill="url(#floor)"/>
    <path d="M0 1390H1080" stroke="#44d8c1" strokeWidth="4" opacity=".42"/>
    {/* small apartment cues: lamp, framed art, side table */}
    <path d="M140 1390V490M70 490h140l-22-90H92Z" fill="#f4cf86" opacity=".9"/>
    <circle cx="140" cy="565" r="185" fill="#ffc76c" opacity=".07"/>
    <rect x="770" y="430" width="210" height="150" rx="7" fill="#27304a" stroke="#6b7391" strokeWidth="8"/>
    <path d="M790 550l58-75 42 40 36-48 28 83Z" fill="#db8d67" opacity=".9"/>
    {/* short purchase action */}
    <g opacity={f<145?1-fade(f,125,145):0}>
      <rect x="420" y="1225" width="120" height="18" rx="7" fill="#4b3c43" stroke="#a98b79" strokeWidth="4"/>
      <path d="M432 1243v88m96-88v88" stroke="#59464a" strokeWidth="7"/>
      <Phone x={480} y={1200} f={f} lit/>
    </g>
    <g opacity={boxPop} transform={`translate(765 1245) scale(${.65+.35*boxPop})`}>
      <rect x="-100" y="-100" width="200" height="150" rx="8" fill="#cf8e58" stroke="#f5c98a" strokeWidth="7"/>
      <path d="M-100-50H100M0-100v150" stroke="#f5c98a" strokeWidth="8"/>
      <path d="M-29-105q-42-48 0-30q29 14 29 34q0-20 29-34q42-18 0 30Z" fill="#7ce3c5"/>
    </g>
    {/* calendar and four separate due payments */}
    <g opacity={fade(f,315,360)*(1-fade(f,530,570))}>
      <rect x="190" y="500" width="700" height="225" rx="24" fill="#202a42" stroke="#67708e" strokeWidth="6"/>
      <rect x="190" y="500" width="700" height="58" rx="20" fill="#745dca"/>
      {[0,1,2,3].map(i=><g key={i}>
       <path d={`M${300+i*155} 485v38`} stroke="#e7e3ff" strokeWidth="12" strokeLinecap="round"/>
       <circle cx={300+i*155} cy="615" r="38" fill="#56d8b6" opacity={fade(f,350+i*35,390+i*35)}/>
       <Text x={300+i*155} y={625} size={25} color="#14232b" opacity={fade(f,350+i*35,390+i*35)}>{`$30`}</Text>
      </g>)}
      <Text x={540} y={690} size={21} color="#c9c4ec">FOUR DUE DATES</Text>
    </g>
    {bills.map((b,i)=><Bill key={i} x={b.x} y={b.y+Math.sin(f/17+i)*5} opacity={b.o*(1-fade(f,530,575))} tilt={(i-1.5)*3}/>)}
    {/* wallet balance drains as each bill is collected */}
    <g opacity={fade(f,525,565)}>
      <rect x="160" y="930" width="300" height="190" rx="32" fill="#253b43" stroke="#67d9bb" strokeWidth="7"/>
      <path d="M160 990h300" stroke="#67d9bb" strokeWidth="7"/>
      <rect x="390" y="1010" width="90" height="65" rx="18" fill="#33515c" stroke="#67d9bb" strokeWidth="6"/>
      <Text x={310} y={1080} size={38} color="#effff9">{`$${balance}`}</Text>
      {[0,1,2].map(i=><g key={i} opacity={fade(f,560+i*42,590+i*42)}>
       <path d={`M${470+i*55} ${1035-i*20}Q${540+i*35} ${960-i*20} ${bills[i].x} ${bills[i].y}`} fill="none" stroke="#ffc66f" strokeWidth="5" strokeDasharray="10 12"/>
       <circle cx={bills[i].x} cy={bills[i].y} r="10" fill="#ffc66f"/>
      </g>)}
    </g>
    {/* four payment tokens converge on the character; no invented claim, just the purchased item's price split */}
    <g opacity={fade(f,690,735)}>
      <circle cx="790" cy="1010" r="94" fill="#f0ab69" opacity=".18" filter="url(#glow)"/>
      <Text x={790} y={1000} size={51} color="#ffd38e">$120</Text>
      <Text x={790} y={1056} size={21} color="#d7d8e8">TOTAL COST</Text>
    </g>
    <g transform={`translate(${entering} 1390)`}>
      <ellipse cx="0" cy="0" rx="120" ry="22" fill="#000" opacity=".4"/>
      <Figure x={0} y={0} s={1.22} coat="#e87659" coatDark="#a94845" mood={face as any} facing={1} walk={walk===0?undefined:walk} armL={f>520?-16:-8} armR={interpolate(f,[85,115,140,185],[8,58,42,8],{extrapolateLeft:"clamp",extrapolateRight:"clamp"})} headTilt={f>560?8:0} look={f>560?[16,3]:[12,-5]} blink={blinkAt(f,3)} holdR={f>135&&f<300?<Phone x={0} y={0} f={f} lit={f<300}/>:undefined}/>
    </g>
    {/* reaction beat: character looks from draining wallet to the total */}
    <g opacity={fade(f,730,790)}>
      <path d="M600 810q25-42 50 0m30 0q25-42 50 0" fill="none" stroke="#ffd27a" strokeWidth="7" strokeLinecap="round"/>
      <path d="M690 845v34" stroke="#ffd27a" strokeWidth="6" strokeLinecap="round"/>
    </g>
    <rect x="0" y="0" width="1080" height="1920" fill="none" stroke="#73e0cf" strokeWidth="3" opacity=".18"/>
    <Grain id="eval-grain" opacity={0.025}/>
   </g>
  </svg>
 </AbsoluteFill>;
};
