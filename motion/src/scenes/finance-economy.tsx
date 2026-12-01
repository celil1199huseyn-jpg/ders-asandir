import {Circle,Line,Node,Rect,makeScene2D} from '@motion-canvas/2d';
import {all,createRef,easeInOutSine,tween,waitFor} from '@motion-canvas/core';
import {createStickRig} from '../characters/StickRig';
const plan=JSON.parse(import.meta.env.VITE_FINANCE_PLAN||'{"concept":"inflation"}');
const GOLD='#ffc861',CYAN='#70e8ff';const smooth=(t:number)=>easeInOutSine(t);
export default makeScene2D(function*(view){
 const stage=createRef<Node>();view.fill('#07111c');view.add(<Node ref={stage} scale={view.height()/1080}/>);
 stage().add(<>
  <Rect width={650} height={1150} fill="#07111c"/>
  <Circle x={-180} y={-220} size={650} fill="#173249" opacity={.4} shadowColor={CYAN} shadowBlur={110}/>
  <Circle x={230} y={-240} size={590} fill="#563d24" opacity={.25} shadowColor={GOLD} shadowBlur={100}/>
  {Array.from({length:7},(_,i)=><Rect key={i} x={-285+i*95} y={-90} width={60} height={320+(i%3)*60} fill="#101e29" stroke="#1a3140" lineWidth={2}/>)}
  <Rect y={440} width={680} height={200} fill="#131f29"/>
  <Line points={[[-330,340],[330,340]]} stroke="#91a2a8" lineWidth={4}/>
 </>);
 const shop=createRef<Node>(),gadget=createRef<Node>();
 stage().add(<Node ref={shop} x={165} y={210}>
  <Rect width={170} height={160} radius={10} fill="#263d42" stroke="#69bbad" lineWidth={5}/>
  <Rect y={-88} width={195} height={18} fill="#adc4c4" radius={4}/>
  <Circle x={-42} y={-120} size={44} fill="#e69a74"/><Circle x={12} y={-119} size={40} fill="#72c68a"/>
  <Circle x={45} y={-120} size={38} fill="#e69a74"/>
 </Node>);
 stage().add(<Node ref={gadget} x={135} y={48} opacity={plan.concept==='debt'?1:0}>
  <Rect width={65} height={108} radius={9} fill="#102433" stroke={CYAN} lineWidth={5}/><Circle x={-17} y={-32} size={10} fill="#b3d2e3"/>
 </Node>);
 const hero=createStickRig(stage(),-155,230,GOLD);hero.pose({phase:0});
 const coins=Array.from({length:6},()=>createRef<Circle>());
 coins.forEach((c,i)=>stage().add(<Circle ref={c} x={-60+(i%3)*21} y={215+Math.floor(i/3)*23} size={21} fill={GOLD} stroke="#fff0c4" lineWidth={2} shadowColor={GOLD} shadowBlur={9} opacity={0}/>));
 const bags=Array.from({length:3},()=>createRef<Node>());
 bags.forEach((b,i)=>stage().add(<Node ref={b} x={165} y={185} opacity={0}>
  <Rect width={55} height={63} radius={5} fill="#af895c" stroke="#dfbd86" lineWidth={3}/>
  <Line points={[[-17,-30],[-17,-49],[17,-49],[17,-30]]} stroke="#dfbd86" lineWidth={4}/>
  <Circle x={-12} y={-34} size={23} fill="#e69a74"/><Circle x={12} y={-35} size={22} fill="#72c68a"/>
 </Node>));
 const payment=(ids:number[],duration:number)=>all(...ids.map((i)=>coins[i]().position([130+(i%3)*26,210+Math.floor(i/3)*24],duration)));
 const reset=()=>coins.forEach((c,i)=>{c().position([-60+(i%3)*21,215+Math.floor(i/3)*23]);c().opacity(1);});
 const reach=function*(duration:number){yield* tween(duration,t=>hero.pose({x:-70,y:230,phase:0,lean:4*smooth(t),rightHand:[48+36*smooth(t),30-12*smooth(t)],leftHand:[-38,30]}));};
  // The shopper deliberately approaches the checkout before reaching for food.
 if(plan.concept==='inflation'){
  yield* all(...coins.map(c=>c().opacity(1,.7)),tween(1.25,t=>hero.pose({x:-155+85*smooth(t),y:230,phase:Math.PI*3*t,lean:2*Math.sin(Math.PI*t),rightHand:[38,30],leftHand:[-38,30]})));hero.pose({x:-70,y:230,phase:0});yield* waitFor(.6);
  // Establish the old exchange: two coins buy one bag, repeated three times.
  for(let i=0;i<3;i++){
   yield* all(payment([i*2,i*2+1],.75),bags[i]().opacity(1,.35),bags[i]().position([165,185],.2).to([35+i*62,246],.65),tween(.7,t=>hero.pose({x:-70,y:230,phase:0,lean:3*smooth(t),rightHand:[66,20-8*Math.sin(Math.PI*t)],leftHand:[-38,30]})));
   hero.pose({x:-70,y:230,phase:0,rightHand:[48,30],leftHand:[-38,30]});yield* waitFor(.25);
  }
  yield* waitFor(1.4);
  // New day, same wage; the same product now visibly requires four coins.
  yield* all(...coins.map(c=>c().opacity(0,.5)),...bags.map(b=>b().opacity(0,.5)));reset();
  yield* all(shop().scale(1.03,.6).to(1,.6),tween(1.2,t=>hero.pose({x:-70,y:230,phase:0,rightHand:[80,10],leftHand:[-38,30],lean:4*Math.sin(Math.PI*t)})));
  yield* waitFor(1);
  bags[0]().position([165,185]);
  yield* all(payment([0,1,2,3],1.2),bags[0]().opacity(1,.4),bags[0]().position([165,185],.6).to([35,246],.6),tween(1.1,t=>hero.pose({x:-70,y:230,phase:0,rightHand:[48+36*smooth(t),30-12*smooth(t)],leftHand:[-38,30],lean:4*smooth(t)})));
  yield* waitFor(1.3);
  // Remaining two coins cannot pay for a second identical bag.
  yield* all(coins[4]().position([-30,205],1.2),coins[5]().position([-2,205],1.2),bags[1]().position([165,185],.2),bags[1]().opacity(.65,.5),reach(1.2));
  yield* all(coins[4]().position([-110,255],1),coins[5]().position([-88,255],1),bags[1]().opacity(0,.6),tween(1,t=>hero.pose({x:-70,y:230,phase:0,lean:-8*smooth(t),rightHand:[48,40],leftHand:[-38,30]})));
  hero.emotion('sad');
  yield* waitFor(2);
 }else{
  const chain=createRef<Line>();stage().add(<Line ref={chain} points={[[-145,225],[50,225],[140,210]]} stroke="#82979d" lineWidth={6} lineDash={[10,9]} opacity={0}/>);
  const lender=createStickRig(stage(),155,230,'#8aa7b9');lender.pose({phase:0,leftHand:[-25,18]});shop().opacity(0);gadget().opacity(0);
  coins.forEach((c,i)=>c().position([75+(i%3)*21,215+Math.floor(i/3)*23]));
  yield* all(...coins.map(c=>c().opacity(1,.5)),reach(.7));yield* waitFor(.8);
  yield* all(...coins.map((c,i)=>c().position([-60+(i%3)*21,215+Math.floor(i/3)*23],1.2)),chain().opacity(.8,1));yield* waitFor(1.2);
  yield* all(lender.root().opacity(0,.8),shop().opacity(1,.8),gadget().opacity(1,.8));
  // Borrowed coins fund the phone; the obligation remains after the purchase.
  yield* all(payment([0,1,2,3,4,5],1.2),gadget().position([-58,213],1.2),chain().opacity(.8,1));yield* waitFor(1.3);
  yield* all(...coins.map(c=>c().opacity(0,.5)),shop().opacity(0,.5));reset();
  yield* lender.root().opacity(1,.7);yield* waitFor(.8);
  yield* all(payment([0,1,2,3,4,5],1.2),chain().opacity(0,1.2));yield* waitFor(1.2);
  yield* lender.root().opacity(0,.6);
  // The next wage is gone: an empty hand faces food the hero can no longer buy.
  yield* all(shop().opacity(1,.4),bags[0]().opacity(.8,.4),reach(.7));
  yield* all(bags[0]().opacity(0,.6),tween(.8,t=>hero.pose({x:-155,y:230,phase:0,lean:-8*smooth(t),rightHand:[35,40],leftHand:[-38,30]})));yield* waitFor(1.8);
  hero.emotion('sad');yield* waitFor(.6);
 }
});
