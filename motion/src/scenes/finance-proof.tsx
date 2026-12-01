import {Circle, Line, Node, Polygon, Rect, makeScene2D} from '@motion-canvas/2d';
import {all, createRef, easeInOutSine, tween, waitFor} from '@motion-canvas/core';
import {createStickRig} from '../characters/StickRig';

const GOLD='#ffc861', CYAN='#6be7ff', MINT='#7ef2c0', INK='#07111c';
const smooth=(t:number)=>easeInOutSine(Math.max(0,Math.min(1,t)));
const point=(a:number[],b:number[],t:number):[number,number]=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
export default makeScene2D(function* (view){
  view.fill(INK);
  const cam=createRef<Node>(); view.add(<Node ref={cam}/>);
  const stageScale=view.width()/1920; cam().scale(stageScale);
  const jar=createRef<Node>(), lid=createRef<Rect>(), bike=createRef<Node>(), wheel=createRef<Circle>();
  const pouch=createRef<Node>(), patch=createRef<Circle>(), wrench=createRef<Line>();
  const pay=Array.from({length:5},()=>createRef<Circle>()), reserve=Array.from({length:5},()=>createRef<Circle>());
  cam().add(<>
    <Rect width={2400} height={1400} fill={INK}/>
    <Circle x={-420} y={-280} size={1050} fill="#183348" opacity={0.35} shadowColor="#43c5ff" shadowBlur={220}/>
    <Circle x={620} y={-200} size={900} fill="#48273a" opacity={0.2} shadowColor="#ef7458" shadowBlur={200}/>
    {Array.from({length:15},(_,i)=><Rect key={`finance-window-${i}`} x={-910+i*130} y={-160+(i%3)*45} width={78} height={250+(i%4)*35} radius={6} fill="#101d29" stroke="#1b3040" lineWidth={3}/>) }
    <Polygon points={[[-960,335],[960,335],[960,700],[-960,700]]} fill="#121c25" stroke="#344957" lineWidth={5}/>
    <Line points={[[-960,338],[960,338]]} stroke="#81919a" lineWidth={7}/>
    <Line points={[[-960,545],[960,545]]} stroke="#22313b" lineWidth={4}/>
    {/* warm work booth */}
    <Rect x={-690} y={120} width={270} height={390} radius={18} fill="#1a2732" stroke="#4c7182" lineWidth={6} shadowColor="#5ab8dc" shadowBlur={30}/>
    <Rect x={-690} y={43} width={248} height={170} radius={8} fill="#f2ba77" opacity={0.18} shadowColor="#f2ba77" shadowBlur={60}/>
    <Rect x={-690} y={284} width={290} height={24} fill="#637b87"/>
    {/* savings station */}
    <Rect x={-115} y={154} width={360} height={46} radius={8} fill="#344753" stroke="#86a1ab" lineWidth={5} shadowColor="#19323c" shadowBlur={20}/>
    <Node ref={jar} x={-20} y={46}>
      <Rect width={146} height={210} radius={25} fill="#14323b" opacity={0.8} stroke={MINT} lineWidth={8} shadowColor={MINT} shadowBlur={38}/>
      <Rect y={-112} width={85} height={23} radius={7} fill="#1b4148" stroke="#a3f1dd" lineWidth={5}/>
      {reserve.map((r,i)=><Circle key={`reserve-coin-${i}`} ref={r} x={-38+(i%3)*38} y={56-Math.floor(i/3)*37} size={28} fill={GOLD} stroke="#fff0c4" lineWidth={3} shadowColor={GOLD} shadowBlur={18} opacity={0}/>) }
    </Node>
    <Rect ref={lid} x={-20} y={-74} width={108} height={17} radius={7} fill="#b8f5e8" stroke={MINT} lineWidth={4}/>
    {/* road bicycle and emergency repair */}
    <Node ref={bike} x={485} y={194} scale={0.9}>
      <Circle x={-148} y={82} size={150} stroke="#95acb6" lineWidth={8} fill="#111923"/>
      <Circle ref={wheel} x={148} y={82} size={150} stroke="#95acb6" lineWidth={8} fill="#111923"/>
      <Line points={[[-148,82],[-56,-50],[148,82],[-148,82],[65,-55],[148,82]]} stroke="#5abbd0" lineWidth={11} lineCap="round" lineJoin="round" shadowColor={CYAN} shadowBlur={13}/>
      <Line points={[[44,-56],[89,-56]]} stroke="#d3e3e8" lineWidth={10} lineCap="round"/>
      <Line points={[[-78,-76],[-34,-76]]} stroke="#d3e3e8" lineWidth={10} lineCap="round"/>
      <Rect x={-60} y={-76} width={92} height={16} radius={7} fill="#a9d7df"/>
    </Node>
    <Node x={795} y={250}>
      <Rect x={0} y={196} width={128} height={84} radius={9} fill="#203936" stroke={MINT} lineWidth={5}/>
      <Circle x={-30} y={140} size={44} fill="#67c77e"/><Circle x={22} y={140} size={42} fill="#ef9e69"/>
      <Line ref={wrench} points={[[-58,50],[-20,20],[18,56]]} stroke="#d7e6e9" lineWidth={12} lineCap="round"/>
    </Node>
    <Circle ref={patch} x={618} y={268} size={72} fill="#ff536a" opacity={0} shadowColor="#ff536a" shadowBlur={35}/>
    {pay.map((r,i)=><Circle key={`wage-coin-${i}`} ref={r} x={-548+i*38} y={235} size={30} fill={GOLD} stroke="#fff2ce" lineWidth={4} shadowColor={GOLD} shadowBlur={20}/>) }
  </>);
  const hero=createStickRig(cam(),-870,230,GOLD); hero.pose();
  const worker=createStickRig(cam(),-470,230,'#86a7b8'); worker.pose({leftHand:[-66,-42],rightHand:[-65,-20]});
  const relief=createStickRig(cam(),780,230,MINT); relief.pose({leftHand:[-65,-30],rightHand:[-45,-52]});
  worker.root().opacity(0.95); relief.root().opacity(0);

  // Shot A — effort is followed by wages; the camera arrives before the exchange.
  yield* all(tween(1.1,t=>hero.pose({x:-870+260*smooth(t),phase:t*6,lean:10*(1-t),squash:-Math.sin(t*Math.PI)*.25})),cam().position([-100,0],1.1));
  yield* all(tween(.55,t=>{const q=smooth(t); pay.forEach((c,i)=>c().position([-548+i*38+q*82,235-q*35])); hero.pose({x:-610,phase:0,lean:18*(1-q),rightHand:[78,-52-22*Math.sin(Math.PI*t)],leftHand:[-38,-2]}); worker.pose({rightHand:[42,-55+8*q],leftHand:[-50,-8]});}));
  yield* all(tween(.3,t=>{const q=smooth(t);pay.forEach(c=>c().opacity(1-q));worker.pose({rightHand:[0,-18],leftHand:[-55,-10]});}));

  // Shot B — deliberate allocation: most coins go into a visible reserve jar.
  yield* tween(1.05,t=>hero.pose({x:-610+350*smooth(t),phase:t*6,lean:4,squash:-Math.sin(t*Math.PI)*.18}));
  const saving=pay.slice(0,3), startCoins=saving.map(c=>[c().x(),c().y()]);
  yield* all(tween(.75,t=>{const q=smooth(t); hero.pose({x:-260,phase:0,crouch:.25*q,lean:10*q,rightHand:[48+22*q,-40-12*q],leftHand:[-44,-10]}); saving.forEach((c,i)=>c().position(point(startCoins[i],[-58+i*38,102],q)));}),lid().rotation(-28,.75),jar().scale([1.03,1.08],.75));
  yield* all(tween(.35,t=>saving.forEach(c=>c().opacity(1-smooth(t)))),...reserve.slice(0,3).map(c=>c().opacity(1,.35)));
  yield* all(lid().rotation(0,.35),jar().scale(1,.35),tween(.38,t=>hero.pose({x:-260,phase:0,crouch:.25*(1-smooth(t)),rightHand:[70,8],leftHand:[-45,-5]})));
  yield* waitFor(.3);

  // Shot C — ride, puncture, anticipation and a weighted stumble (no impact cut).
  yield* all(cam().position([260,0],1.2),tween(1.2,t=>hero.pose({x:-260+640*smooth(t),y:230,phase:t*6,lean:5,squash:-.08*Math.sin(Math.PI*t)})),bike().position([485,194],1.2));
  yield* all(tween(.55,t=>{const q=smooth(t);hero.pose({x:380+74*q,y:230-88*q,phase:0,lean:3*(1-q),leftHand:[70*q,-2+20*q],rightHand:[95*q,-2+20*q],leftFoot:[-27-38*q,125-27*q],rightFoot:[27+55*q,125-12*q]});}),bike().rotation(-1.5,.55));
  yield* all(tween(.28,t=>hero.pose({x:454+8*smooth(t),y:142,phase:0,lean:-7*smooth(t),leftHand:[70,18],rightHand:[95,18],leftFoot:[-65,75],rightFoot:[80,91],squash:-.06*Math.sin(Math.PI*t)})),wheel().scale(.62,.24),patch().opacity(.65,.24),cam().scale(stageScale*1.035,.24));
  yield* all(tween(.68,t=>{const q=smooth(t);hero.pose({x:462+38*q,y:142+88*q,phase:0,lean:-8*(1-q),crouch:.12*Math.sin(Math.PI*q),leftHand:[-48,-2],rightHand:[84,42],leftFoot:[-35,125],rightFoot:[40,125],squash:-.04*Math.sin(Math.PI*t)});}),cam().position([320,10],.68));
  hero.pose({x:500,y:230,phase:0,crouch:.1,leftHand:[-48,-2],rightHand:[84,42],leftFoot:[-35,125],rightFoot:[40,125]});
  yield* patch().opacity(.85,.18);
  yield* waitFor(.28);

  // Shot D — the reserve jar is opened; saved coins cross the frame and solve the repair.
  yield* all(cam().position([-70,0],.9),cam().scale(stageScale,.7),tween(.9,t=>hero.pose({x:440-590*smooth(t),phase:t*5,lean:4})),jar().scale(1.08,.7));
  yield* all(tween(.58,t=>{const q=smooth(t); hero.pose({x:-150,phase:0,crouch:.3*q,lean:8*q,leftHand:[-45,-10],rightHand:[42,-45-28*q]});}),lid().rotation(-30,.58));
  const savedWorld=[[-58,102],[-20,102],[18,102]], handWorld=[[-100,285],[-72,276],[-44,284]], spent=pay.slice(0,3);
  yield* tween(.45,t=>{const q=smooth(t); hero.pose({x:-150,phase:0,crouch:.22,rightHand:[42,-45],leftHand:[-45,-10]}); spent.forEach((c,i)=>{c().position(point(savedWorld[i],handWorld[i],q));c().opacity(q);}); reserve.slice(0,3).forEach(c=>c().opacity(1-q));});
  yield* all(tween(.9,t=>{const q=smooth(t); hero.pose({x:-150+660*q,phase:q*8,lean:12*(1-q),rightHand:[70,-45],leftHand:[-38,-5]}); spent.forEach((c,i)=>c().position([-100+660*q+i*28,285+(i%2)*8]));}),cam().position([230,0],.9));
  yield* all(tween(.55,t=>{const q=smooth(t); spent.forEach((c,i)=>{c().position([740+i*28,282+(i%2)*8]);c().opacity(1-q);});}),wheel().scale(1,.45),patch().opacity(0,.35),wrench().rotation(-12,.4));
  hero.pose({x:500,y:230,phase:0,leftHand:[-48,-2],rightHand:[84,42],leftFoot:[-35,125],rightFoot:[40,125]});
  yield* relief.root().opacity(1,.3);
  yield* all(tween(1.1,t=>hero.pose({x:465+150*smooth(t),y:142,phase:t*6,lean:2,leftHand:[70,18],rightHand:[95,18],leftFoot:[-65,75],rightFoot:[80,91]})),bike().position([485+150,194],1.1),cam().position([-615*stageScale,0],1.1),cam().scale(stageScale*.94,1.1),relief.root().opacity(0,1.1));
  yield* waitFor(.55);
});
