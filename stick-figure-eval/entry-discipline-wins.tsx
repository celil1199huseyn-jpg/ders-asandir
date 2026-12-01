import React from "react";
import {AbsoluteFill,Composition,registerRoot,useCurrentFrame} from "remotion";
import {Figure,Face,Glint,blinkAt} from "./upstream/assets/template/kit";
const W=1080,H=1920,N=16,base=1650,rise=73,top=base-N*rise;
const colors=["#edac50","#d35d61","#52bca3"],dark=["#96602d","#8c394b","#267668"],names=["MOTIVATION","EGO","DISCIPLINE"],centers=[205,540,875];
const clamp=(x:number)=>Math.max(0,Math.min(1,x)),ease=(x:number)=>{const z=clamp(x);return z*z*(3-2*z)};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const interp=(t:number,k:number[][])=>{for(let i=1;i<k.length;i++){if(t<=k[i][0])return mix(k[i-1][1],k[i][1],clamp((t-k[i-1][0])/(k[i][0]-k[i-1][0])))}return k[k.length-1][1]};
const motK=[[0,0],[3,0],[7,4.4],[8.2,2.9],[13.2,7.4],[14.5,5.9],[23,12.1],[24.3,10.6],[32,14.4],[33.3,12.9],[43,12.9],[51,16],[60,16]];
const egoK=[[0,0],[3,0],[10,9.1],[11.4,9.1],[12.1,9.7],[13,9.1],[14.1,9.1],[14.8,9.7],[15.5,9.1],[17,9.1],[17.8,9.7],[18.6,9.1],[23,9.1],[34,15.2],[34.8,14.6],[39,0.15],[60,0.15]];
const label=(x:number,y:number,s:string,c:string,size=29)=><g><rect x={x-(s.length*size*.31+15)} y={y-size-8} width={s.length*size*.62+30} height={size+20} rx="13" fill="#102031" stroke={c} strokeWidth="2.5"/><text x={x} y={y-2} fill={c} fontFamily="Arial,sans-serif" fontWeight="900" fontSize={size} textAnchor="middle">{s}</text></g>;
const feetY=(p:number)=>base-rise*p;
const stepX=(lane:number,p:number)=>centers[lane]+((lane-1)*-1)*p*2.0;
const Flight=({lane}:{lane:number})=><g>{Array.from({length:N},(_,i)=>{const y=feetY(i+1),x=stepX(lane,i+1),w=294-i*2.8,depth=24;return <g key={i}><path d={`M${x-w/2} ${y}h${w}v${rise-depth}h-${w}Z`} fill={i%2?"#344c60":"#3c566a"} stroke="#263b4e" strokeWidth="3"/><path d={`M${x-w/2} ${y}l14 -24h${w-28}l14 24Z`} fill="#68878f" stroke="#9ab2af" strokeWidth="2"/><path d={`M${x-w/2+9} ${y+4}h${w-18}`} stroke={colors[lane]} strokeWidth="4" opacity=".65"/></g>})}<path d={`M${stepX(lane,0)-145} ${base}L${stepX(lane,N)-122} ${top-30}M${stepX(lane,0)+145} ${base}L${stepX(lane,N)+122} ${top-30}`} stroke="#78979c" strokeWidth="6" opacity=".55" fill="none"/></g>;
type Mood="neutral"|"happy"|"worried"|"sad"|"sly"|"surprised";
const posed=(x:number,y:number,s:number,idx:number,f:number,kind:"sit"|"crawl"|"hug"|"shake",face:1|-1=1,phase=0)=><g transform={`translate(${x} ${y}) scale(${s*face} ${s})`}><ellipse rx="91" ry="11" fill="#09131e" opacity=".38"/>{(()=>{
const crawl=kind==="crawl",sit=kind==="sit",hug=kind==="hug",shake=kind==="shake",wig=Math.sin(phase);
const hip=crawl?[ -43,-96]:sit?[ -30,-30]:[0,-150],sh=crawl?[54,-163]:sit?[-45,-154]:[hug?16:0,-282],head=crawl?[124,-202]:sit?[-48,-222]:[hug?28:0,-352];
const limbs=crawl?[ [hip[0]-10,hip[1],-108+wig*24,-28,-170+wig*20,-4],[hip[0]+12,hip[1],-20-wig*23,-20,-74-wig*20,0],[sh[0]-22,sh[1],70-wig*30,-80,110-wig*38,-4],[sh[0]+22,sh[1],146+wig*24,-83,177+wig*30,-5] ]:sit?[[hip[0]-12,hip[1],35,-87,88,0],[hip[0]+13,hip[1],72,-72,121,0],[sh[0]-25,sh[1],-92,-94,-25,-83],[sh[0]+25,sh[1],20,-104,63,-73]]:[[hip[0]-15,hip[1],-20,-65,-22,0],[hip[0]+15,hip[1],22,-70,29,0],[sh[0]-35,sh[1],hug?35:-56,-225,hug?120:-45,hug?-240:-172],[sh[0]+35,sh[1],hug?95:92,hug?-220:-242,hug?165:147,hug?-245:-237]];
return <>{limbs.slice(0,2).map((a,j)=><g key={j}><path d={`M${a[0]} ${a[1]}L${a[2]} ${a[3]}L${a[4]} ${a[5]-6}`} stroke="#16161d" strokeWidth="10" strokeLinecap="round" fill="none"/><rect x={a[4]-16} y={a[5]-14} width="39" height="18" rx="8" fill="#fbfbf8" stroke="#16161d" strokeWidth="5"/></g>)}<path d={`M${sh[0]-45} ${sh[1]}Q${sh[0]} ${sh[1]-16} ${sh[0]+45} ${sh[1]}L${hip[0]+52} ${hip[1]}Q${hip[0]} ${hip[1]+15} ${hip[0]-52} ${hip[1]}Z`} fill={colors[idx]} stroke="#16161d" strokeWidth="7"/>{limbs.slice(2).map((a,j)=><g key={j}><path d={`M${a[0]} ${a[1]}L${a[2]} ${a[3]}L${a[4]} ${a[5]}`} stroke="#16161d" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round"/><circle cx={a[4]} cy={a[5]} r="14" stroke="#16161d" strokeWidth="5" fill="#fbfbf8"/></g>)}<g transform={`translate(${head[0]} ${head[1]})`}><circle r="62" fill="#fbfbf8" stroke="#16161d" strokeWidth="7"/><path d="M-10-60q2-26 22-24q-16 6-8 22" stroke="#16161d" strokeWidth="6" fill="none" strokeLinecap="round"/><Face mood={sit?"sad":crawl?"worried":"happy"} look={sit?[8,-8]:[10,0]} cy={6} blink={blinkAt(Math.floor(f/2),idx)}/>{crawl&&<path d="M66-38q-12 18 0 24q12-6 0-24Z" fill="#8fd0ff" stroke="#16161d" strokeWidth="4"/>}</g></>
})()}</g>;
const Bill=({x,y,r,s}:{x:number;y:number;r:number;s:number})=><g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><rect x="-30" y="-15" width="60" height="30" rx="4" fill="#8cdbab" stroke="#286a50" strokeWidth="3"/><rect x="-24" y="-10" width="48" height="20" rx="3" fill="none" stroke="#59a67d" strokeWidth="2"/><text y="7" textAnchor="middle" fontSize="19" fontWeight="bold" fill="#27624d">$</text></g>;
const Film:React.FC=()=>{const f=useCurrentFrame(),t=f/60;
const ps=[interp(t,motK),interp(t,egoK),clamp((t-3)/36)*16];
const fallingM=(t>=7&&t<8.2)||(t>=13.2&&t<14.5)||(t>=23&&t<24.3)||(t>=32&&t<33.3);
const fallingE=t>=34&&t<39,restM=t>=33.3&&t<43,crawlE=t>=23&&t<34,attemptE=(t>=11.4&&t<13)||(t>=14.1&&t<15.5)||(t>=17&&t<18.6),restE=t>=10&&t<23&&!attemptE;
const final=t>=51,shake=t>=53&&t<55.5,hug=t>=55.5;
return <AbsoluteFill style={{background:"#15283a"}}><svg width={W} height={H} viewBox="0 0 1080 1920">
<defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor="#344f68"/><stop offset="1" stopColor="#101e2c"/></linearGradient><radialGradient id="win"><stop stopColor="#ffdc88" stopOpacity=".67"/><stop offset="1" stopColor="#ffdc88" stopOpacity="0"/></radialGradient><linearGradient id="stage" x2="0" y2="1"><stop stopColor="#8ab0a8"/><stop offset="1" stopColor="#3a6e70"/></linearGradient></defs>
<rect width={W} height={H} fill="url(#sky)"/>
{[0,1,2,3,4,5,6,7].map(j=><circle key={j} cx={70+j*140} cy={130+(j%3)*54} r={3+(j%2)} fill="#d8e9d7" opacity=".4"/>)}
<circle cx="760" cy="230" r="260" fill="url(#win)" opacity={t>=39?1:.18}/>
<path d="M0 1660H1080V1920H0Z" fill="#263d4a"/><path d="M0 1660H1080M0 1790H1080M540 1660L350 1920M540 1660L730 1920" stroke="#5c7b81" strokeWidth="4" opacity=".5"/>
{[0,1,2].map(j=><Flight key={j} lane={j}/>)}
<path d={`M45 ${top-20}h990l-15 45H60Z`} fill="url(#stage)" stroke="#a5c8bb" strokeWidth="4"/>
<path d={`M60 ${top+25}h960v25H60Z`} fill="#385b66"/>
<path d={`M68 ${top-26}h944`} stroke={t>=39?"#f5d98d":"#a8c6b9"} strokeWidth="8" strokeLinecap="round"/>
{[0,1,2].map(j=>{
const p=ps[j],fall=j===0?fallingM:j===1?fallingE:false,rest=j===0?restM:j===1?restE||t>=39:false,crawl=j===1&&crawlE;
const done=j===2?t>=39:j===0?t>=51:false;
let x=stepX(j,p),y=feetY(p)-24,s=.47-p*.003;
if(j===2&&t>=39)x=interp(t,[[39,x],[47,700],[53,630],[55.5,630],[57,602],[60,602]]);
if(j===0&&final)x=interp(t,[[51,x],[53,506],[55.5,506],[57,480],[60,480]]);
if(j===0&&restM)y=feetY(p)-24;
const moving=!rest&&!done&&t>=3&&!fall&&!crawl;
const roll=fall?(j===1?(t-34)*-180:Math.sin((t-(t>=32?32:t>=23?23:t>=13.2?13.2:7))*3.0)*-75):0;
if(fall)x+=Math.sin(t*11)*20;
const mood:Mood=fall?"surprised":rest?"sad":done?"happy":j===1?(t<10?"sly":"worried"):j===0?"happy":"neutral";
const poseH=rest?120:crawl?135:190;
const labelY=y-poseH-24-(fall?35:0);
return <g key={j}>
{fall&&[0,1,2].map(k=><path key={k} d={`M${x-60-k*14} ${y-100-k*25}l-18 -34`} stroke={colors[j]} strokeWidth="6" strokeLinecap="round" opacity=".6"/>)}
{hug&&j!==1?posed(x,y,s,j,f,"hug",j===2?-1:1):shake&&j!==1?posed(x,y,s,j,f,"shake",j===2?-1:1):crawl?posed(x,y,s,j,f,"crawl",1,t*8):rest?posed(x,y,s,j,f,"sit",1):<g transform={`translate(${x} ${y}) rotate(${roll})`}><Figure x={0} y={0} s={s} facing={j===2&&done?-1:1} coat={colors[j]} coatDark={dark[j]} mood={mood} walk={moving?(j===2?t*8:j===1?t*15:t*11):0} bob={moving?Math.abs(Math.sin(t*(j===2?8:12)))*8:0} armL={fall?-135:done?120:-10} armR={fall?145:done?115:j===1&&attemptE?105:35} elbowR={moving?18:0} blink={blinkAt(Math.floor(f/2),j)} look={rest?[9,-8]:[8,-5]} sweat={j===1&&t>9&&t<39?.9:0}/></g>}
{!(hug||shake)||j===1?label(x,labelY,names[j],colors[j],28):null}
{j===2&&done&&label(x,y-265,"WON","#ffe09a",38)}
</g>})}
{t>=39&&Array.from({length:22},(_,j)=>{const age=t-39-j*.16;if(age<0)return null;const y=(age*(90+j%5*25))%1330-45,x=110+(j*173)%870+Math.sin(age*2+j)*30;return <Bill key={j} x={x} y={y} r={age*95+j*23} s={.7+j%3*.12}/>})}
{t>=39&&<Glint x={700} y={top-180} t={((t-39)%2.4)/2.4} r={55}/>}
{final&&<g opacity={ease((t-51)/1.4)}>{label(320,top-335,"MOTIVATION",colors[0],28)}{label(760,top-335,"DISCIPLINE",colors[2],28)}</g>}
</svg></AbsoluteFill>};
registerRoot(()=> <Composition id="DisciplineWins" component={Film} width={1080} height={1920} fps={60} durationInFrames={3600}/>);
