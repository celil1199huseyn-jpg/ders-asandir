import React from "react";
import {AbsoluteFill,Composition,registerRoot,useCurrentFrame} from "remotion";
import {Face,blinkAt,Glint} from "./upstream/assets/template/kit";
const N=22,DX=62,DY=39,G=1120, names=["MOTIVATION","EGO","DISCIPLINE"], colors=["#e5ac77","#ddd6c4","#f6d78c"];
const clamp=(x:number)=>Math.max(0,Math.min(1,x)),ease=(x:number)=>{const p=clamp(x);return p*p*(3-2*p)};
const mix=(a:number,b:number,u:number)=>a+(b-a)*u;
const keys=(t:number,k:number[][])=>{for(let j=1;j<k.length;j++)if(t<=k[j][0])return mix(k[j-1][1],k[j][1],clamp((t-k[j-1][0])/(k[j][0]-k[j-1][0])));return k[k.length-1][1]};
const X=(p:number)=>p*DX,Y=(p:number)=>G-Math.max(0,Math.min(N,p))*DY;
const mot=[[0,-1.7],[1.4,-1.7],[7,5.2],[8,3.8],[14,10],[15,8.4],[23,16.5],[24.2,15],[33,20.6],[34.4,18.7],[44,18.7],[52,22],[60,22]];
const ego=[[0,0],[1.4,0],[9.5,12],[11,12],[11.8,12.65],[12.6,12],[14,12],[14.8,12.65],[15.6,12],[17,12],[17.8,12.65],[18.6,12],[24,12],[36,21.3],[37,20.7],[42,0],[60,0]];
type P={x:number,y:number};
const point=(x:number,y:number):P=>({x,y});
const path=(a:P,b:P,c:P)=>"M"+a.x+" "+a.y+" L"+b.x+" "+b.y+" L"+c.x+" "+c.y;
const joint=(a:P,b:P,L:number,M:number,sign:number)=>{const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(.01,Math.hypot(dx,dy)),d2=Math.min(d,L+M-.01),u=(L*L-M*M+d2*d2)/(2*d2),h=Math.sqrt(Math.max(0,L*L-u*u));return point(a.x+dx/d*u-dy/d*h*sign,a.y+dy/d*u+dx/d*h*sign)};
const limb=(a:P,b:P,c:P,w=18,fill="#eeeeeb")=><g><path d={path(a,b,c)} stroke="#101013" strokeWidth={w+5} fill="none" strokeLinejoin="round" strokeLinecap="round"/><path d={path(a,b,c)} stroke={fill} strokeWidth={w} fill="none" strokeLinejoin="round" strokeLinecap="round"/></g>;
const Txt=({x,y,txt,c="#f5f0e6",s=33}:{x:number;y:number;txt:string;c?:string;s?:number})=><text x={x} y={y} textAnchor="middle" fontFamily="Arial,sans-serif" fontSize={s} fontWeight="800" letterSpacing="1.1" fill={c} stroke="#121215" strokeWidth="2" paintOrder="stroke">{txt}</text>;
const Body=({p,j,t,f,mode="walk",rot=0,offset=0,face=1}:{p:number;j:number;t:number;f:number;mode?:string;rot?:number;offset?:number;face?:number})=>{
 const n=Math.floor(p),u=p-n,q=ease(u),isFall=mode==="fall",sit=mode==="sit",crawl=mode==="crawl",idle=mode==="idle"||mode==="win"||sit||mode==="shake"||mode==="hug",shake=mode==="shake",hug=mode==="hug";
 const x=X(p)+offset,y=Y(p),white=j===2&&t>=40?"#f9db8d":j===1&&t>=42?"#85858b":"#f2f1ec";
 const stance=point(X(n)-x,Y(n)-y),swing=point(mix(X(n-1),X(n+1),q)-x,mix(Y(n-1),Y(n+1),q)-y-38*Math.sin(Math.PI*u));
 const left=n%2===0?stance:swing,right=n%2===0?swing:stance;
 const hip=point(crawl?-24:sit?-20:idle?0:10,-(crawl?61:sit?23:109)-(!idle&&!crawl?5*Math.sin(Math.PI*u):0));
 const shoulder=point(crawl?46:sit?-24:idle?0:22,-(crawl?105:sit?112:184)),head=point(crawl?80:sit?-22:idle?0:28,-(crawl?142:sit?151:223));
 const fl=sit?point(36,0):idle?point(-13,0):crawl?point(-37+Math.sin(t*7)*20,0):left,fr=sit?point(55,0):idle?point(15,0):crawl?point(6-Math.sin(t*7)*20,0):right;
 const kL=sit?point(42,-55):crawl?point(-58,-27):joint(hip,fl,66,66,-1),kR=sit?point(59,-50):crawl?point(-4,-27):joint(hip,fr,66,66,-1);
 const wave=Math.sin(u*Math.PI*2)*(n%2?1:-1);
 const handL=crawl?point(77+wave*12, -20):sit?point(10,-55):hug?point(85,-157):shake?point(-18,-110):isFall?point(-70,-207):point(14-wave*37,-118);
 const handR=crawl?point(112-wave*12,-18):sit?point(35,-52):hug?point(95,-175):shake?point(77,-140+Math.sin(t*13)*5):mode==="win"?point(45,-250):isFall?point(92,-210):point(14+wave*37,-118);
 const mood=sit?"sad":isFall?"surprised":crawl?"worried":mode==="win"||hug||shake||j===0?"happy":j===1&&t<10?"sly":j===1&&t>10?"worried":"neutral";
 return <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${face} 1)`}>
 <ellipse cx="0" cy="2" rx="35" ry="6" fill="#000" opacity=".4"/>
 {limb(point(hip.x-7,hip.y),kL,fl,17,white)}
 {limb(shoulder,joint(shoulder,handL,46,44,1),handL,17,white)}
 {limb(hip,point((hip.x+shoulder.x)/2,(hip.y+shoulder.y)/2),shoulder,25,white)}
 {limb(point(hip.x+7,hip.y),kR,fr,19,white)}
 {limb(shoulder,joint(shoulder,handR,46,44,-1),handR,18,white)}
 <circle cx={head.x} cy={head.y} r="28" fill={white} stroke="#121215" strokeWidth="4"/>
 <g transform={`translate(${head.x} ${head.y}) scale(.42)`}><Face mood={mood as any} look={[12,0]} blink={blinkAt(Math.floor(f/2),j)} cy={0}/></g>
 {j===1&&t<36&&<g transform={`translate(${head.x} ${head.y-42})`}><path d="M-27 5l-6-24 18 12 14-18 15 18 18-12-5 24Z" fill="#e8bd66" stroke="#896036" strokeWidth="2"/></g>}
 </g>;
};
const Film=()=>{const f=useCurrentFrame(),t=f/60;
 const dp=mix(-3.4,N,clamp((t-1.4)/38.6)),mp=keys(t,mot),ep=keys(t,ego);
 const ps=[mp,ep,dp];
 const mf=(t>=7&&t<8)||(t>=14&&t<15)||(t>=23&&t<24.2)||(t>=33&&t<34.4),ef=t>=36&&t<42;
 const ms=t>=34.4&&t<44,es=t>=9.5&&t<24&&!((t>=11&&t<12.6)||(t>=14&&t<15.6)||(t>=17&&t<18.6));
 const modes=[mf?"fall":ms?"sit":t>=52?"idle":t<1.4?"idle":"walk",ef?"fall":t>=42?"sit":t>=24&&t<36?"crawl":es?"sit":t<1.4?"idle":"walk",t>=40?"win":t<1.4?"idle":"walk"];
 const upper=t>=42,active=upper?[mp,dp]:ps,lo=Math.min(...active),hi=Math.max(...active);
 const cx=(lo+hi)/2*DX,cy=(Y(lo)+Y(hi))/2-195;
 const zoom=Math.max(.62,Math.min(1.55,850/((hi-lo)*DX+310)));
 const camX=t>=52?X(N)+85:cx,camY=t>=52?Y(N)-175:cy;
 const final=t>=52,offM=final?mix(-15,85,ease((t-52)/2)):0,offD=t>=40?mix(0,235,ease((t-40)/3)):0;
 const shake=t>=54&&t<56,hug=t>=56;
 const offset=[offM,0,final?mix(offD,225,ease((t-52)/2)):offD];
 return <AbsoluteFill style={{background:"#090a0c"}}><svg width="1080" height="1920" viewBox="0 0 1080 1920">
 <defs><radialGradient id="bg"><stop stopColor="#29262a"/><stop offset="1" stopColor="#090a0c"/></radialGradient><linearGradient id="stairs" x2="0" y2="1"><stop stopColor="#29292f"/><stop offset="1" stopColor="#101015"/></linearGradient><radialGradient id="gold"><stop stopColor="#ffdd8c" stopOpacity=".4"/><stop offset="1" stopColor="#ffdd8c" stopOpacity="0"/></radialGradient><linearGradient id="beam" x2="0" y2="1"><stop stopColor="#fff5d6" stopOpacity=".02"/><stop offset="1" stopColor="#fff5d6" stopOpacity=".2"/></linearGradient></defs>
 <rect width="1080" height="1920" fill="url(#bg)"/>
 <g transform={`translate(540 1100) scale(${zoom}) translate(${-camX} ${-camY})`}>
 {ps.map((p,j)=>{if(j===1&&t>=42)return null;const x=X(p)+offset[j],y=Y(p);return <g key={j}><path d={`M${x-35} ${y-1800}h70L${x+155} ${y+16}H${x-155}Z`} fill={j===2&&t>=40?"#d9b261":"url(#beam)"} opacity={j===2&&t>=40?.24:.62}/>{j===2&&t>=40&&<circle cx={x} cy={y-155} r="310" fill="url(#gold)"/>}</g>})}
 <path d={`M-900 ${G}H${DX/2}`+Array.from({length:N},(_,i)=>`v-${DY}h${DX}`).join("")+`H${X(N)+680}V2700H-900Z`} fill="url(#stairs)" stroke="#444248" strokeWidth="2"/>
 {Array.from({length:N+1},(_,i)=><path key={i} d={`M${X(i)-DX/2} ${Y(i)}h${DX}`} stroke="#b5b0a6" strokeWidth="2.2" opacity=".72"/>)}
 <path d={`M${X(N)+DX/2} ${Y(N)}h640`} stroke={t>=40?"#f3d17e":"#77736b"} strokeWidth="4"/>
 {[1,0,2].map(j=>{
 const p=ps[j],x=X(p)+offset[j],y=Y(p),fall=j===0?mf:j===1?ef:false;
 const rot=fall?(j===1?-(t-36)*220:-Math.sin((t-(t>=33?33:t>=23?23:t>=14?14:7))*Math.PI)*78):0;
 const mode=final&&j!==1?(hug?"hug":shake?"shake":"idle"):modes[j];
 return <g key={j}><Body p={p} j={j} t={t} f={f} mode={mode} rot={rot} offset={offset[j]} face={final&&j===2?-1:1}/>
 {!(final&&j!==1)&&<Txt x={x} y={y-(mode==="sit"?202:mode==="crawl"?205:306)-(j===1&&t<36?32:0)} txt={names[j]} c={colors[j]} s={26}/>}
 {j===2&&t>=40&&t<52&&<Txt x={x} y={y-355} txt="WON" c="#ffe49a" s={42}/>}
 </g>})}
 {t>=40&&Array.from({length:24},(_,j)=>{const age=t-40-j*.11;if(age<0)return null;const x=X(N)+130+((j*93)%520)-260+Math.sin(age*2+j)*30,y=Y(N)-650+(age*(85+j%4*25)%660);return <g key={j} transform={`translate(${x} ${y}) rotate(${j*23+age*70})`}><rect x="-20" y="-10" width="40" height="20" rx="2" fill="#8ab58b" stroke="#294c39" strokeWidth="2"/><text y="5" textAnchor="middle" fontSize="14" fill="#28533b">$</text></g>})}
 {t>=40&&<Glint x={X(N)+175} y={Y(N)-380} t={((t-40)%2.1)/2.1} r={39}/>}
 </g>
 {t<4&&<Txt x={540} y={240} txt="WHO REACHES THE TOP?" s={49}/>}
 {t>=57&&<g opacity={ease((t-57)/.8)}><Txt x={540} y={255} txt="DISCIPLINE WINS." c="#f5d489" s={57}/></g>}
 </svg></AbsoluteFill>;
};
registerRoot(()=> <Composition id="DisciplineCinematic" component={Film} width={1080} height={1920} fps={60} durationInFrames={3600}/>);
