import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Figure, Grain, blinkAt } from "./upstream/assets/template/kit";

const TOTAL = 2160;
const clamp = (n:number)=>Math.max(0,Math.min(1,n));
const smooth = (n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
const beat=(f:number,a:number,b:number)=>smooth((f-a)/(b-a));
const val=(f:number,a:number,b:number,x:number,y:number)=>interpolate(f,[a,b],[x,y],{extrapolateLeft:"clamp",extrapolateRight:"clamp"});
const Label:React.FC<{x:number;y:number;children:string;size?:number;color?:string;anchor?:"middle"|"start"|"end";opacity?:number}> = ({x,y,children,size=22,color="#fff8e8",anchor="middle",opacity=1})=><text x={x} y={y} textAnchor={anchor} fontFamily="Arial,sans-serif" fontWeight="800" fontSize={size} letterSpacing="1" fill={color} opacity={opacity}>{children}</text>;

const Statement:React.FC<{x:number;y:number;progress:number;balance:string;due:string;label:string}> = ({x,y,progress,balance,due,label})=><g transform={`translate(${x} ${y}) rotate(-4) scale(.45)`}>
 <rect x="-75" y="-106" width="150" height="212" rx="5" fill="#eee9dd" stroke="#b8aa95" strokeWidth="4"/>
 <path d="M-57-77h114" stroke="#7e7880" strokeWidth="3" opacity=".7"/>
 <Label x={-50} y={-84} anchor="start" size={11} color="#575260">CARD STATEMENT</Label>
 <Label x={-50} y={-45} anchor="start" size={10} color="#6e6670">BALANCE</Label>
 <Label x={50} y={-43} anchor="end" size={22} color="#252637">{balance}</Label>
 <Label x={-50} y={-12} anchor="start" size={10} color="#6e6670">APR</Label>
 <Label x={50} y={-10} anchor="end" size={18} color="#252637">24%</Label>
 <path d="M-55 4h110" stroke="#c9c1b4" strokeWidth="2"/>
 <Label x={-50} y={28} anchor="start" size={10} color="#6e6670">{label}</Label>
 <Label x={50} y={31} anchor="end" size={19} color="#252637">{due}</Label>
 <rect x="-55" y="48" width="110" height="32" rx="4" fill="#d8eee4"/>
 <Label x={0} y={69} size={11} color="#27604f">ILLUSTRATIVE</Label>
 <rect x="-55" y="87" width={110*progress} height="6" rx="3" fill="#55c9a9"/>
</g>;

const Coin:React.FC<{x:number;y:number;opacity:number;scale?:number}> = ({x,y,opacity,scale=1})=><g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
 <circle r="23" fill="#ffd36e" stroke="#b77937" strokeWidth="4"/>
 <Label x={0} y={7} size={19} color="#65421e">$</Label>
</g>;

const CashJar:React.FC<{x:number;y:number;fill:number;opacity?:number}> = ({x,y,fill,opacity=1})=><g transform={`translate(${x} ${y})`} opacity={opacity}>
 <path d="M-48-88h96l-7 125q-4 34-41 34t-41-34Z" fill="#79dfc5" fillOpacity=".12" stroke="#8debd3" strokeWidth="5"/>
 <path d={`M-41 ${20-fill*72}h82v35q-4 23-41 23t-41-23Z`} fill="#59cda9" opacity=".75"/>
 <path d="M-52-90h104" stroke="#adffe7" strokeWidth="9" strokeLinecap="round"/>
 <Label x={0} y={116} size={15} color="#b6f3e4">SAVINGS</Label>
</g>;

export const MinimumPaymentTrap:React.FC=()=>{
 const f=useCurrentFrame();
 const enter=val(f,0,85,140,360);
 const walk=f<85?f*.25:undefined;
 const close= f<460?val(f,0,130,1,2.1):f<510?val(f,460,510,2.1,1):f<1320?1:f<1510?val(f,1320,1510,1,1.12):f<1810?val(f,1510,1810,1.12,1):1;
 const fx=f<460?val(f,0,130,540,570):f<510?val(f,460,510,570,540):f<1320?540:f<1510?val(f,1320,1510,540,720):f<1810?val(f,1510,1810,720,540):540;
 const fy=f<460?val(f,0,130,970,1050):f<510?val(f,460,510,1050,960):f<1320?960:f<1510?val(f,1320,1510,960,1030):f<1810?val(f,1510,1810,1030,960):960;
 const pay=beat(f,370,465);
 const repeat= f>=520&&f<1320;
 const month=repeat?Math.min(4,1+Math.floor((f-520)/200)):0;
 const due= f>=1320?"$200":"$100";
 const balance=f<1510?"$5,000":"$4,900";
 const higher=beat(f,1510,1640);
 const closeBody=f<350?"worried":f<750?"sad":f<1320?"worried":f<1600?"surprised":"happy";
 return <AbsoluteFill style={{background:"#11172a",overflow:"hidden"}}>
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{position:"absolute",inset:0}}>
   <defs>
    <radialGradient id="room"><stop stopColor="#283452"/><stop offset="1" stopColor="#101426"/></radialGradient>
    <linearGradient id="floor" x2="0" y2="1"><stop stopColor="#252a40"/><stop offset="1" stopColor="#111522"/></linearGradient>
    <radialGradient id="lamp"><stop stopColor="#ffd58b" stopOpacity=".42"/><stop offset="1" stopColor="#ffd58b" stopOpacity="0"/></radialGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="22"/></filter>
   </defs>
   <g transform={`translate(540 960) scale(${close}) translate(-${fx} -${fy})`}>
    <rect width="1080" height="1920" fill="url(#room)"/>
    <circle cx="650" cy="760" r="440" fill="url(#lamp)"/>
    {/* apartment window and distant city lights */}
    <rect x="80" y="330" width="350" height="410" rx="8" fill="#131b31" stroke="#59627c" strokeWidth="10"/>
    <path d="M255 340v390M88 535h335" stroke="#566078" strokeWidth="8"/>
    {[0,1,2,3,4,5].map(i=><circle key={i} cx={125+i*52} cy={430+(i%3)*46} r={5+(i%2)*3} fill={i%2?"#71d6d1":"#f5c878"} opacity={.35+((f+i*17)%45)/100}/>) }
    <path d="M0 1435H1080V1920H0Z" fill="url(#floor)"/>
    <path d="M0 1435H1080" stroke="#59d8c4" strokeWidth="3" opacity=".55"/>
    {/* desk: a real-scale small table, paper statement, paycheck and card */}
    <path d="M385 1250h475l-25 28H405Z" fill="#594253" stroke="#a07b70" strokeWidth="6"/>
    <path d="M420 1278v157m400-157v157" stroke="#55404a" strokeWidth="12"/>
    <g opacity={beat(f,0,55)}>
     <rect x="450" y="1200" width="90" height="57" rx="8" fill="#f0dfbb" stroke="#b99469" strokeWidth="4" transform="rotate(-5 495 1228)"/>
     <Label x={495} y={1235} size={12} color="#5b4937">PAY</Label>
    </g>
    <Statement x={570} y={1050} progress={f<1510?0:beat(f,1510,1800)} balance={balance} due={due} label={f<1510?"MIN DUE":"PAYMENT"}/>
    {/* the payment path: wages move to interest first; principal only receives what remains */}
    <g opacity={beat(f,330,395)}>
      <rect x="700" y="690" width="270" height="500" rx="34" fill="#171d31" stroke="#7883a2" strokeWidth="7"/>
      <path d="M700 790h270" stroke="#7883a2" strokeWidth="6"/>
      <Label x={835} y={750} size={20} color="#d9deee">BANK</Label>
      <circle cx="835" cy="920" r="78" fill="#d47e59" opacity=".16" filter="url(#soft)"/>
      <circle cx="835" cy="920" r="61" fill="#40303b" stroke="#e09168" strokeWidth="7"/>
      <path d={`M835 920v${-35+Math.sin(f/12)*7}m0 35 27 19`} stroke="#ffc274" strokeWidth="9" strokeLinecap="round"/>
      <Label x={835} y={1010} size={15} color="#ffc99a">INTEREST</Label>
      <rect x="740" y="1060" width="190" height="86" rx="12" fill="#202c43" stroke="#66738f" strokeWidth="4"/>
      <Label x={835} y={1096} size={13} color="#c4cbe0">PRINCIPAL</Label>
      <Label x={835} y={1128} size={21} color={f<1510?"#ffad82":"#83ebce"}>{f<1510?"$0":"$100"}</Label>
    </g>
    {/* coins travel along one clear path; recurring interest takes the first $100 */}
    {[0,1,2].map(i=>{
      const start=400+i*200;
      const t=beat(f,start,start+70);
      const x=interpolate(t,[0,.55,1],[510,625,835]);
      const y=interpolate(t,[0,.55,1],[1135,990,920]);
      return <Coin key={i} x={x} y={y} opacity={t>0&&t<1?1:0} scale={1}/>;
    })}
    {f>=1510&&f<1800&&<Coin x={interpolate(higher,[0,1],[510,835])} y={interpolate(higher,[0,1],[1150,1090])} opacity={1-higher*.25}/>}
    {/* repeated months turn the same minimum payment into a loop */}
    {repeat&&<g opacity={.98}>
      <rect x="105" y="790" width="270" height="286" rx="22" fill="#202942" stroke="#777f99" strokeWidth="6"/>
      <rect x="105" y="790" width="270" height="58" rx="20" fill="#6e5aab"/>
      {[0,1,2,3,4].map(i=><g key={i}>
        <path d={`M${153+i*43} 774v34`} stroke="#e8e1ff" strokeWidth="9" strokeLinecap="round"/>
        <circle cx={153+i*43} cy={915} r="13" fill={i<month?"#e39b68":"#606983"}/>
      </g>)}
      <Label x={240} y={885} size={16} color="#fff4db">MONTH {month}</Label>
      <Label x={240} y={980} size={14} color="#dbd9ed">SAME BALANCE</Label>
      <Label x={240} y={1028} size={22} color="#ffd279">$5,000</Label>
      {[0,1,2].map(i=><path key={i} d={`M${150+i*58} 1110q22 24 0 50`} fill="none" stroke="#efaa70" strokeWidth="5" opacity={.5}/>) }
    </g>}
    {/* savings jar stays nearly empty while the cycle repeats */}
    <CashJar x={165} y={1325} fill={f<1510?.03:.35*beat(f,1510,1810)} opacity={f<420?0:1}/>
    {/* hero: original upstream character, acting only when the story beat calls for it */}
    <g transform={`translate(${enter} 1435)`}>
      <ellipse cx="0" cy="0" rx="110" ry="18" fill="#000" opacity=".42"/>
      <Figure x={0} y={0} s={1.22} coat="#e5674a" coatDark="#a94845" facing={1}
        walk={walk} mood={closeBody as any} look={f<430?[14,-8]:f<1510?[24,-4]:[18,0]}
        armL={f<85?-8:f<430?-24:f<1510?-10:-18}
        armR={f<85?8:f<430?38:f<1510?18:42}
        headTilt={f>700&&f<1510?8:0} blink={blinkAt(f,1)}
        sweat={f>1050&&f<1510?beat(f,1050,1200):0}
        holdR={f>85&&f<430?<g transform="rotate(-9) scale(.46)"><rect x="-28" y="-18" width="56" height="36" rx="5" fill="#e7a56d" stroke="#342b37" strokeWidth="3"/><rect x="-17" y="-4" width="12" height="9" rx="2" fill="#f5d995"/></g>:undefined}/>
    </g>
    {/* final visual comparison: one more $100 is applied to principal, and the balance moves */}
    {f>1510&&<g opacity={beat(f,1510,1600)}>
      <path d="M480 540h460" stroke="#8290aa" strokeWidth="5"/>
      <path d="M490 540v90m440-90v90" stroke="#8290aa" strokeWidth="5"/>
      <rect x="520" y="450" width="350" height="82" rx="18" fill="#23364a" stroke="#72dbc0" strokeWidth="4"/>
      <Label x={695} y={483} size={14} color="#b8f5e6">EXTRA PAYMENT</Label>
      <Label x={695} y={516} size={24} color="#7be4c6">+$100</Label>
      <path d={`M550 680h${320-70*beat(f,1510,1800)}`} stroke="#eb9869" strokeWidth="28" strokeLinecap="round"/>
      <Label x={690} y={730} size={15} color="#f1c4a6">DEBT MOVES DOWN</Label>
    </g>}
    {/* recurring time cue; the cycle stops only when principal starts falling */}
    {repeat&&<g opacity={.75}>
      <circle cx="540" cy="470" r="58" fill="#26314b" stroke="#747e99" strokeWidth="5"/>
      <path d="M540 433v39l26 16" fill="none" stroke="#e8c47b" strokeWidth="7" strokeLinecap="round"/>
      <path d="M510 390a88 88 0 0 1 105 15" fill="none" stroke="#6b7591" strokeWidth="5"/>
    </g>}
    <rect width="1080" height="1920" fill="none" stroke="#73e0cf" strokeWidth="3" opacity=".16"/>
    <Grain id="minimum-trap-grain" opacity={0.035}/>
   </g>
  </svg>
 </AbsoluteFill>;
};

export { TOTAL as MINIMUM_PAYMENT_FRAMES };
