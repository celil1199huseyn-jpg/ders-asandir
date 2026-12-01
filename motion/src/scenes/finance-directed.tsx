import {Circle,Line,Node,Polygon,Rect,Txt,makeScene2D} from '@motion-canvas/2d';
import {all,createRef,easeInOutCubic,tween,waitFor} from '@motion-canvas/core';
import {createStickRig} from '../characters/StickRig';
import {physicalSize,propPixels,shotZoom} from '../../../pipeline/lib/finance-physical-world.js';

const plan=JSON.parse(import.meta.env.VITE_FINANCE_PLAN||'{}');
const GOLD='#ffc861',CYAN='#70e8ff',MINT='#9ae4c9',INK='#07111c';
const smooth=(t:number)=>easeInOutCubic(Math.max(0,Math.min(1,t)));
const px=(x:number)=>x*280, py=(y:number)=>-430+y*800;
const assetSize=(v:number,span:number)=>Math.max(20,v*span);

function assetBody(p:any,screenRef:any){
 switch(p.kind){
  case 'bank': return <><Rect width={150} height={115} y={20} fill="#152d3b" stroke={CYAN} lineWidth={5}/><Polygon points={[[-92,-38],[0,-115],[92,-38]]} fill="#1c4657" stroke={CYAN} lineWidth={5}/>{[-52,-17,18,53].map((x,i)=><Rect key={`${p.id}-bank-column-${i}`} x={x} y={22} width={18} height={92} fill="#8fc6d1" opacity={.7}/>)}</>;
  case 'store': case 'office': case 'factory': case 'house': return <><Rect width={150} height={115} y={28} fill="#152d3b" stroke={CYAN} lineWidth={5}/><Polygon points={[[-91,-28],[0,-112],[91,-28]]} fill="#1c4657" stroke={CYAN} lineWidth={5}/>{p.kind==='factory'?<><Rect x={52} y={-88} width={23} height={75} fill="#273c4a"/><Line points={[[64,-128],[95,-152],[95,-65]]} stroke="#80abb8" lineWidth={8}/></>:<Rect x={-35} y={22} width={30} height={60} fill="#203f4e" stroke={CYAN} lineWidth={3}/>}</>;
  case 'phone': return <><Rect width={90} height={155} radius={14} fill="#13212b" stroke={CYAN} lineWidth={6}/><Rect width={70} height={112} y={-8} fill="#183746" stroke="#355969" lineWidth={2}/><Txt ref={screenRef} text={p.display||''} y={-8} fill={GOLD} fontSize={17} fontFamily="Arial" fontWeight={700} textWrap textAlign="center"/><Circle y={60} size={8} fill="#aec4cb"/></>;
  case 'laptop': return <><Rect width={120} height={105} radius={10} fill="#13212b" stroke={CYAN} lineWidth={6}/><Rect width={101} height={75} y={-8} fill="#183746" stroke="#355969" lineWidth={2}/><Line points={[[-68,52],[68,52],[86,66],[-86,66]]} fill="#233c47" stroke={CYAN} lineWidth={3}/></>;
  case 'wallet': return <><Rect width={116} height={76} radius={10} fill="#30533f" stroke={MINT} lineWidth={5}/><Rect x={30} width={24} height={16} radius={5} fill="#b7d2b4"/></>;
  case 'bank_card': case 'credit_card': return <><Rect width={120} height={76} radius={9} fill={p.kind==='credit_card'?'#29485b':'#70572d'} stroke={p.kind==='credit_card'?CYAN:GOLD} lineWidth={5}/><Rect x={-35} y={-12} width={24} height={20} radius={4} fill="#d6c178"/><Line points={[[-49,18],[48,18]]} stroke="#e5d6a8" lineWidth={4} opacity={.7}/></>;
  case 'cash_register': return <><Rect width={142} height={105} y={10} radius={10} fill="#263f42" stroke={MINT} lineWidth={5}/><Rect x={-25} y={-50} width={75} height={42} fill="#102a34" stroke={CYAN} lineWidth={3}/><Rect width={175} y={-55} height={13} fill="#adcccc"/></>;
  case 'atm': return <><Rect width={126} height={205} radius={12} fill="#253b46" stroke={CYAN} lineWidth={6}/><Rect width={82} height={48} y={-50} fill="#102c38" stroke={MINT} lineWidth={3}/><Rect width={75} height={16} y={38} fill="#111c24"/><Circle y={77} size={8} fill={GOLD}/></>;
  case 'shelf': return <><Rect width={168} height={204} y={4} fill="#243d49" stroke={CYAN} lineWidth={5}/>{[-58,8,74].map((y,i)=><Node key={`${p.id}-shelf-row-${i}`}><Rect width={174} height={10} y={y+30} fill="#a9c7c8"/>{[-54,0,54].map((x,j)=><Rect key={`${p.id}-product-${i}-${j}`} x={x} y={y} width={34} height={42} radius={5} fill={['#c88958','#77b99c','#bc7e87'][(i+j)%3]} stroke="#f2cf86" lineWidth={2}/>)}</Node>)}</>;
  case 'shopping_bag': case 'basket': case 'groceries': return <><Rect width={84} height={94} y={9} radius={6} fill="#9b7954" stroke="#dfbd86" lineWidth={4}/><Line points={[[-23,-35],[-23,-58],[23,-58],[23,-35]]} stroke="#dfbd86" lineWidth={4}/>{[-21,0,21].map((x,i)=><Circle key={`${p.id}-bag-item-${i}`} x={x} y={-40-(i%2)*7} size={27} fill={['#df9775','#73c78e','#e2b563'][i]}/>)}</>;
 case 'usd_bill': case 'cash': return <><Rect width={120} height={52} radius={4} fill="#426d50" stroke="#d5dc9a" lineWidth={4}/><Circle size={31} stroke="#d5dc9a" lineWidth={2}/><Line points={[[-51,-15],[-38,-15]]} stroke="#d5dc9a" lineWidth={3}/><Line points={[[38,15],[51,15]]} stroke="#d5dc9a" lineWidth={3}/></>;
 case 'coin': return <><Circle size={78} fill="#b88838" stroke="#fff0c4" lineWidth={5}/><Circle size={56} stroke="#f4cf76" lineWidth={3}/></>;
  case 'receipt': case 'contract': return <><Rect width={96} height={132} fill="#d7ddcf" stroke="#a7c7c8" lineWidth={4}/>{[-35,-12,11,34].map((y,i)=><Line key={`${p.id}-paper-line-${i}`} points={[[-32,y],[32-(i%2)*15,y]]} stroke="#526b70" lineWidth={4}/>)}</>;
  case 'calendar': case 'clock': return <><Rect width={120} height={110} radius={8} fill="#142d39" stroke={CYAN} lineWidth={5}/><Txt ref={screenRef} text={p.display||'1'} fill={GOLD} fontSize={34} fontFamily="Arial" textAlign="center"/></>;
  case 'car': return <><Rect width={164} height={70} y={5} radius={26} fill="#294958" stroke={CYAN} lineWidth={5}/><Polygon points={[[-48,-28],[-25,-62],[35,-62],[65,-25]]} fill="#315f6d" stroke={CYAN} lineWidth={4}/><Circle x={-48} y={39} size={31} fill="#101820" stroke="#8aa4ab" lineWidth={5}/><Circle x={51} y={39} size={31} fill="#101820" stroke="#8aa4ab" lineWidth={5}/></>;
  case 'box': return <><Polygon points={[[-52,-44],[0,-70],[52,-44],[52,42],[0,69],[-52,42]]} fill="#775c3e" stroke="#ddbd87" lineWidth={5}/><Line points={[[0,-68],[0,68]]} stroke="#ddbd87" lineWidth={4}/></>;
  case 'chart': return <><Line points={[[-58,52],[-58,-50]]} stroke="#8ba6b0" lineWidth={4}/><Line points={[[-58,52],[62,52]]} stroke="#8ba6b0" lineWidth={4}/><Line points={[[-48,35],[-15,14],[13,18],[52,-36]]} stroke={GOLD} lineWidth={8}/></>;
  case 'custom': return <>{(p.components||[]).map((c:any,i:number)=>c.shape==='circle'?<Circle key={`${p.id}-component-${i}`} x={c.x*70} y={c.y*70} size={assetSize(c.width||.3,100)} fill={c.color||GOLD}/>:c.shape==='line'?<Line key={`${p.id}-component-${i}`} points={[[c.x*60,c.y*60],[(c.x+c.width)*60,(c.y+c.height)*60]]} stroke={c.color||CYAN} lineWidth={Math.max(2,(c.stroke||.04)*80)}/>:c.shape==='polygon'?<Polygon key={`${p.id}-component-${i}`} points={[[-35,15],[0,-35],[35,15],[0,35]]} x={c.x*40} y={c.y*40} fill={c.color||MINT} stroke={CYAN} lineWidth={3}/>:<Rect key={`${p.id}-component-${i}`} x={c.x*65} y={c.y*65} width={assetSize(c.width||.5,110)} height={assetSize(c.height||.3,110)} fill={c.color||'#183746'} stroke={CYAN} lineWidth={3}/>)}</>;
  default:return <><Circle size={94} fill="#1b3948" stroke={GOLD} lineWidth={5}/><Rect width={74} height={58} fill="#203e4a" stroke={CYAN} lineWidth={3}/></>;
 }
}
function locationBody(loc:any){
 switch(loc.kind){
  case 'retail':return <><Rect x={170} y={115} width={250} height={370} fill="#122936" stroke={CYAN} lineWidth={5}/><Rect x={170} y={-80} width={275} height={22} fill="#a9c7c8"/>{[-45,35,110].map((y,i)=><Rect key={`${loc.id}-shelf-${i}`} x={194} y={y} width={215} height={9} fill="#42606a"/>)}<Txt x={166} y={-164} text={loc.label||'SHOP'} fill={GOLD} fontSize={24} fontFamily="Arial"/></>;
  case 'bank':return <><Rect x={174} y={115} width={260} height={370} fill="#112838" stroke={CYAN} lineWidth={5}/><Polygon x={174} y={-90} points={[[-140,38],[0,-85],[140,38]]} fill="#1c4657" stroke={CYAN} lineWidth={5}/>{[-100,-33,33,100].map((x,i)=><Rect key={`${loc.id}-column-${i}`} x={174+x} y={120} width={21} height={280} fill="#85b7c0" opacity={.65}/>)}<Txt x={174} y={-156} text={loc.label||'BANK'} fill={GOLD} fontSize={24} fontFamily="Arial"/></>;
  case 'home':return <><Rect x={150} y={-148} width={225} height={148} radius={6} fill="#102b37" stroke="#557585" lineWidth={5}/><Line points={[[150,-74],[375,-74]]} stroke="#456372" lineWidth={4}/><Line points={[[262,-148],[262,0]]} stroke="#456372" lineWidth={4}/><Circle x={337} y={-178} size={36} fill={GOLD} opacity={.55} shadowColor={GOLD} shadowBlur={18}/><Rect x={-10} y={190} width={400} height={18} radius={5} fill="#73583c" stroke="#cba977" lineWidth={3}/><Rect x={25} y={207} width={12} height={125} fill="#4b3f33"/><Rect x={350} y={207} width={12} height={125} fill="#4b3f33"/></>;
  case 'office':return <><Rect x={174} y={140} width={270} height={340} fill="#172b39" stroke="#476477" lineWidth={5}/>{[-60,40,140].map((x,i)=><Rect key={`${loc.id}-window-${i}`} x={174+x} y={-15} width={54} height={96} fill="#173d50" stroke={CYAN} lineWidth={3}/>)}</>;
  case 'exchange':return <><Rect x={174} y={20} width={278} height={590} fill="#102b37" stroke="#375d6c" lineWidth={5}/><Rect x={174} y={-170} width={230} height={110} fill="#0b1c27" stroke={CYAN} lineWidth={4}/></>;
  default:return <><Rect x={174} y={110} width={240} height={370} fill="#152d3b" stroke={CYAN} lineWidth={5}/><Txt x={174} y={-130} text={loc.label||loc.kind.toUpperCase()} fill={GOLD} fontSize={22} fontFamily="Arial"/></>;
 }
}
function placeValue(p:any){let cents=p.value==null?null:Math.round(Number(p.value)*100);const initial=plan.simulation?.accounts||[];if(p.account){const a=initial.find((x:any)=>x.id===p.account);if(a)cents=a.cents;}else if(p.formula?.op==='sum'){cents=p.formula.accounts.reduce((s:number,id:string)=>Number(s)+Number(initial.find((x:any)=>x.id===id)?.cents||0),0);}if(cents!=null)return '$'+(cents/100).toFixed(2);return ['phone','calendar','clock'].includes(p.kind)?'':(p.display||'');}

export default makeScene2D(function*(view){
 view.fill(INK);const scale=view.height()/1080;const camera=createRef<Node>();view.add(<Node ref={camera} scale={scale}/>);
 camera().add(<><Rect width={720} height={1200} fill={INK}/><Circle x={-170} y={-225} size={690} fill="#173249" opacity={.42} shadowColor={CYAN} shadowBlur={125}/><Circle x={240} y={-210} size={620} fill="#563d24" opacity={.27} shadowColor={GOLD} shadowBlur={115}/><Rect y={440} width={720} height={200} fill="#131f29"/><Line points={[[-345,340],[345,340]]} stroke="#91a2a8" lineWidth={4}/></>);
 const spaceRefs=new Map<string,any>();
 for(const loc of plan.locations||[]){const ref=createRef<Node>();spaceRefs.set(loc.id,ref);camera().add(<Node ref={ref} opacity={loc.id===plan.locations[0].id?1:0}>
   {locationBody(loc)}
  </Node>);}
 const propRefs=new Map<string,any>(),valueRefs=new Map<string,any>(),displayRefs=new Map<string,any>(),displayIndex=new Map<string,number>();
 const propPixelSizes=new Map<string,{width:number,height:number}>();
 for(const p of plan.props||[]){const ref=createRef<Node>(),valueRef=createRef<Txt>(),screenRef=createRef<Txt>();propRefs.set(p.id,ref);valueRefs.set(p.id,valueRef);displayRefs.set(p.id,screenRef);displayIndex.set(p.id,0);const physical=propPixels(p.kind,p.sizeMeters),dims=physicalSize(p.kind,p.sizeMeters);propPixelSizes.set(p.id,{width:physical.width,height:physical.height});camera().add(<Node ref={ref} x={px(p.x)} y={py(p.y)} scale={[physical.scaleX,physical.scaleY]} opacity={p.visible===false||p.location&&p.location!==plan.locations[0].id?0:1}>{assetBody(p,screenRef)}{p.label&&<Txt text={p.label} y={-dims.artHeight/2-16} fill="#e7f4ee" fontSize={18} fontFamily="Arial" fontWeight={700}/>}<Txt ref={valueRef} text={placeValue(p)} y={dims.artHeight/2+16} fill={GOLD} fontSize={20} fontFamily="Arial" fontWeight={700} shadowColor={GOLD} shadowBlur={5}/></Node>);}
 const actors=new Map<string,any>(),actorOrigins=new Map<string,{x:number,y:number}>();
 for(const c of plan.actors||[]){const x=px(c.x),y=py(c.y);const rig=createStickRig(camera(),x,y,GOLD);rig.setScale(c.height/.30);rig.pose({phase:0});actors.set(c.id,rig);actorOrigins.set(c.id,{x,y});if(c.emotion&&c.emotion!=='neutral')rig.emotion(c.emotion);}
 const ledgerByBeat=new Map<string,any[]>();for(const x of plan.ledger?.events||[]){ledgerByBeat.set(x.beat,[...(ledgerByBeat.get(x.beat)||[]),x]);}
 const ledgerLabel=(p:any,state:Record<string,number>)=>{const cents=p.account?state[p.account]:p.formula?.op==='sum'?p.formula.accounts.reduce((n:string|number,id:string)=>Number(n)+Number(state[id]||0),0):undefined;return cents==null?null:`$${(Number(cents)/100).toFixed(2)}`;};
 const getPropPoint=(id:string)=>{const p=(plan.props||[]).find((x:any)=>x.id===id);return p?{x:px(p.x),y:py(p.y)}:{x:0,y:0};};
 let holding=new Map<string,{id:string,handX:number,handY:number}>();let elapsed=0;
 for(const beat of plan.beats||[]){
  const beatTime=beat.seconds;const cameraPoint=actorOrigins.get(beat.focus)||getPropPoint(beat.focus);const focused=propPixelSizes.get(beat.focus);const focusHeight=focused?.height||324,focusWidth=focused?.width||90;const shotScale=shotZoom(beat.shot,focusWidth,focusHeight);
  const focus=cameraPoint||{x:0,y:0};const movement=.38;
  // Node.position translates scene content; it is not a camera target API.
  // Negate the focused world point to center it. Positive translation pushed
  // the action down and left excessive empty headroom in portrait scenes.
  yield* all(...[...spaceRefs.entries()].map(([id,ref])=>ref().opacity(id===beat.location?1:0,.32)),...[...(plan.props||[])].filter(p=>p.location).map(p=>propRefs.get(p.id)().opacity(p.location===beat.location?1:0,.32)),camera().scale(scale*shotScale,.48),camera().position([-focus.x*shotScale,-focus.y*shotScale],.48));
  const actions=beat.actions;const unit=Math.max(.12,(beatTime-.48)/actions.length);
  for(const a of actions){
   let spent=0;const rig=actors.get(a.actor);const origin=actorOrigins.get(a.actor);const point=a.target?getPropPoint(a.target):null;const hand=a.hand==='left'?'leftHand':'rightHand';
   if(a.verb==='walk'&&rig&&origin){const to=a.to?{x:px(a.to[0]),y:py(a.to[1])}:point||origin;const dist=Math.abs(to.x-origin.x);yield* tween(unit,t=>{const q=smooth(t),phase=t*Math.PI*2*Math.max(1,dist/110);rig.pose({x:origin.x+(to.x-origin.x)*q,y:origin.y+(to.y-origin.y)*q,phase,lean:3*Math.sin(Math.PI*t),[hand]:[38,30]});const carried=holding.get(a.actor);if(carried)propRefs.get(carried.id)?.().position([origin.x+(to.x-origin.x)*q+carried.handX,origin.y+(to.y-origin.y)*q-39+carried.handY]);});spent=unit;origin.x=to.x;origin.y=to.y;rig.pose({x:origin.x,y:origin.y,phase:0});}
   else if(['reach','take','carry','place','pay','hand_over','tap','press','open','close','point'].includes(a.verb)&&rig&&point){
    const initialDx=point.x-origin.x;const walkTime=Math.abs(initialDx)>100?unit*.28:0;
    if(walkTime){const approachX=point.x-Math.sign(initialDx)*78;const startX=origin.x;yield* tween(walkTime,t=>{const q=smooth(t),phase=t*Math.PI*2;rig.pose({x:startX+(approachX-startX)*q,y:origin.y,phase,lean:2*Math.sin(Math.PI*t)});});origin.x=approachX;rig.pose({x:origin.x,y:origin.y,phase:0});}
    const dx=point.x-origin.x,dy=point.y-(origin.y-39);const pose=()=>rig.pose({x:origin.x,y:origin.y,phase:0,lean:a.verb==='reach'||a.verb==='take'?5:0,[hand]:[Math.max(-95,Math.min(95,dx)),Math.max(-105,Math.min(125,dy))]});
    const handX=Math.max(-95,Math.min(95,dx)),handY=Math.max(-105,Math.min(125,dy));
    const reachTime=unit*(walkTime?0.30:0.42);yield* tween(reachTime,t=>{const q=smooth(t);rig.pose({x:origin.x,y:origin.y,phase:0,lean:(a.verb==='reach'||a.verb==='take'?5:0)*q,[hand]:[38+(handX-38)*q,30+(handY-30)*q]});});spent+=reachTime;
    if(['take','hand_over'].includes(a.verb)){const ref=propRefs.get(a.target);if(ref){const held={id:a.target,handX,handY};holding.set(a.actor,held);const handPoint=[origin.x+handX,origin.y-39+handY];yield* ref().position([handPoint[0],handPoint[1]-12],unit*.25);spent+=unit*.25;}}
    if(a.verb==='carry'&&holding.has(a.actor)){const held=holding.get(a.actor)!;const ref=propRefs.get(held.id);if(ref){yield* ref().position([origin.x+held.handX,origin.y-39+held.handY-12],unit*.2);spent+=unit*.2;}}
    if(a.verb==='place'||a.verb==='pay'){const held=holding.get(a.actor);if(held){const item=propRefs.get(held.id);yield* item().position([point.x-18,point.y+36],unit*.28);spent+=unit*.28;holding.delete(a.actor);}const event=ledgerByBeat.get(beat.id)?.find((e:any)=>a.event===e.id);if(event){for(const p of plan.props||[]){const label=ledgerLabel(p,event.after);if(label)valueRefs.get(p.id)?.().text(label);}}}
    if(a.verb==='tap'||a.verb==='press'){const p=(plan.props||[]).find((x:any)=>x.id===a.target);if(p?.displaySequence?.length){const i=Math.min(displayIndex.get(a.target)||0,p.displaySequence.length-1);displayRefs.get(a.target)?.().text(String(p.displaySequence[i]));displayIndex.set(a.target,i+1);}else if(p?.nextDisplay!=null)displayRefs.get(a.target)?.().text(String(p.nextDisplay));}
    if(a.verb==='open'||a.verb==='close'){const ref=propRefs.get(a.target);if(ref){yield* ref().rotation(a.verb==='open'?8:-8,unit*.18);spent+=unit*.18;}}
    if(a.verb==='look'||a.verb==='point'){rig.lookAt([point.x,point.y]);}
    if(a.emotion)rig.emotion(a.emotion);yield* waitFor(Math.max(.04,unit*.12));spent+=Math.max(.04,unit*.12);if(!['reach','take','carry'].includes(a.verb))pose();
   }else if(['look','inspect'].includes(a.verb)&&rig&&point){rig.lookAt([point.x,point.y]);if(a.verb==='inspect'){const detailScale=scale*Math.min(1.7,Math.max(1.1,shotScale*1.25));yield* all(camera().position([-point.x*detailScale/scale,-point.y*detailScale/scale],unit*.4),camera().scale(detailScale,unit*.4));spent+=unit*.4;}yield* waitFor(unit*.55);spent+=unit*.55;}
   else if(a.verb==='react'&&rig){rig.emotion(a.emotion||'surprised');yield* tween(unit,t=>rig.pose({x:origin?.x||0,y:origin?.y||230,phase:0,lean:(a.emotion==='sad'?-9:a.emotion==='surprised'?6:4)*Math.sin(Math.PI*t),crouch:a.emotion==='sad'?.08*Math.sin(Math.PI*t):0,squash:-.1*Math.sin(Math.PI*t)}));spent=unit;}
   else if(a.verb==='show_graph'||a.verb==='hide_graph'){const p=plan.props.find((x:any)=>x.kind==='chart');if(p)yield* propRefs.get(p.id)().opacity(a.verb==='show_graph'?1:0,unit);else yield* waitFor(unit);spent=unit;}
   else {yield* waitFor(unit);spent=unit;}
   if(spent<unit)yield* waitFor(unit-spent);
  }
  const changes=ledgerByBeat.get(beat.id)||[];for(const e of changes){for(const p of plan.props||[]){const label=ledgerLabel(p,e.after);if(label)valueRefs.get(p.id)?.().text(label);}}
  elapsed+=beatTime;
 }
 const remaining=plan.durationSeconds-elapsed;if(remaining>0)yield* waitFor(remaining);
});
