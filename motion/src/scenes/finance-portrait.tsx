import {Circle,Line,Node,Rect,makeScene2D} from '@motion-canvas/2d';
import {all,createRef,easeInOutSine,tween,waitFor} from '@motion-canvas/core';
import {createStickRig} from '../characters/StickRig';
const GOLD='#ffc861',CYAN='#70e8ff',MINT='#9ae4c9';
const smooth=(t:number)=>easeInOutSine(t);
export default makeScene2D(function*(view){
  view.fill('#07111c');
  const stage=createRef<Node>(); view.add(<Node ref={stage} scale={view.height()/1080}/>);
  stage().add(<>
    <Rect width={650} height={1150} fill="#07111c"/>
    <Circle x={-180} y={-220} size={650} fill="#173249" opacity={.4} shadowColor={CYAN} shadowBlur={110}/>
    <Circle x={230} y={-240} size={590} fill="#563d24" opacity={.25} shadowColor={GOLD} shadowBlur={100}/>
    {Array.from({length:7},(_,i)=><Rect key={i} x={-285+i*95} y={-90} width={60} height={320+(i%3)*60} fill="#101e29" stroke="#1a3140" lineWidth={2}/>)}
    <Rect y={440} width={680} height={200} fill="#131f29"/>
    <Line points={[[-330,340],[330,340]]} stroke="#91a2a8" lineWidth={4}/>
  </>);
  const wage=createRef<Node>(),jar=createRef<Node>(),bike=createRef<Node>(),wheel=createRef<Circle>(),repair=createRef<Node>();
  stage().add(<Node ref={wage} x={135} y={170}>
    <Rect width={145} height={215} radius={12} fill="#233340" stroke="#607f91" lineWidth={5}/>
    <Rect y={-100} width={165} height={20} fill="#bca17a"/>
    <Line points={[[-45,-117],[-15,-145],[25,-118],[55,-150]]} stroke={CYAN} lineWidth={8}/>
  </Node>);
  stage().add(<Node ref={jar} x={155} y={218} opacity={0}>
    <Rect width={120} height={170} radius={23} fill="#14323b" stroke={MINT} lineWidth={6} shadowColor={MINT} shadowBlur={24}/>
    <Rect y={-92} width={95} height={15} radius={5} fill={MINT}/>
  </Node>);
  const coins=Array.from({length:4},()=>createRef<Circle>());
  coins.forEach((coin,i)=>stage().add(<Circle ref={coin} x={45+i*23} y={190} size={21} fill={GOLD} stroke="#fff0c4" lineWidth={2} opacity={0} shadowColor={GOLD} shadowBlur={9}/>));
  stage().add(<Node ref={bike} x={40} y={220} opacity={0} scale={.85}>
    <Circle x={-148} y={70} size={145} stroke="#95acb6" lineWidth={6}/>
    <Circle ref={wheel} x={148} y={70} size={145} stroke="#95acb6" lineWidth={6}/>
    <Line points={[[-148,70],[-50,-50],[148,70],[-148,70],[65,-55],[148,70]]} stroke="#5abbd0" lineWidth={9} lineCap="round" lineJoin="round"/>
    <Rect x={-55} y={-76} width={74} height={12} radius={5} fill="#a9d7df"/>
    <Line points={[[45,-56],[95,-56]]} stroke="#d3e3e8" lineWidth={8}/>
  </Node>);
  stage().add(<Node ref={repair} x={180} y={-30} opacity={0}>
    <Line points={[[-25,25],[15,-15],[35,-10],[40,-30],[22,-40],[5,-30],[8,-10]]} stroke="#d7e6e9" lineWidth={12} lineCap="round"/>
  </Node>);
  const actor=createStickRig(stage(),-125,230,GOLD);
  actor.pose({rightHand:[65,-55],leftHand:[-35,12]});
  // Earn: the hand performs one purposeful repair, then receives visible wages.
  yield* tween(.65,t=>actor.pose({x:-125,phase:0,lean:8*smooth(t),rightHand:[65,-55-25*Math.sin(Math.PI*t)],leftHand:[-35,12]}));
  yield* all(...coins.map((c,i)=>all(c().opacity(1,.2),c().position([-60+i*24,220],.55))),tween(.55,t=>actor.pose({x:-125,phase:0,rightHand:[70,10],leftHand:[-35,12]})));
  yield* waitFor(.65);
  // Save: remove the workbench, frame one jar and show physical coin transfer.
  yield* all(wage().opacity(0,.35),jar().opacity(1,.45));
  yield* all(tween(.9,t=>actor.pose({x:-125,phase:0,lean:8*smooth(t),rightHand:[95,-70],leftHand:[-35,12]})),...coins.slice(0,3).map((c,i)=>c().position([122+i*26,155],.9)));
  yield* all(...coins.slice(0,3).map((c,i)=>c().position([122+i*26,270],.45)),tween(.45,t=>actor.pose({x:-125,phase:0,rightHand:[38,30]})));
  yield* waitFor(.9);
  // Trouble: the reserve remains a clear memory, bicycle wheel visibly collapses.
  yield* all(jar().opacity(0,.35),...coins.map(c=>c().opacity(0,.35)),bike().opacity(1,.4));
  yield* all(tween(.7,t=>actor.pose({x:-125,phase:0,lean:7*smooth(t),rightHand:[70,10],leftHand:[-35,12]})),wheel().scale([1,.34],.6));
  yield* tween(.65,t=>actor.pose({x:-125,phase:0,lean:15*smooth(t),rightHand:[82,65],leftHand:[-35,12]}));
  yield* waitFor(.8);
  // Solution: bring the same jar back, take the reserve, pay for visible repair.
  yield* all(jar().position([130,-100],.45),jar().opacity(1,.45),...coins.slice(0,3).map((c,i)=>all(c().position([97+i*26,-48],.1),c().opacity(1,.4))));
  yield* all(...coins.slice(0,3).map((c,i)=>c().position([-50+i*23,210],.7)),tween(.7,t=>actor.pose({x:-125,phase:0,rightHand:[75,-10]})));
  yield* all(...coins.slice(0,3).map(c=>c().opacity(0,.4)),repair().opacity(1,.4),repair().position([170,225],.65));
  yield* all(repair().rotation(-25,.45).to(10,.45),wheel().scale(1,.9));
  yield* all(repair().opacity(0,.35),jar().opacity(0,.35));
  // Resolution: deliberate mounting and short departure, hands stay on bars.
  yield* tween(.7,t=>{const q=smooth(t);actor.pose({x:-125+110*q,y:230-88*q,phase:0,rightHand:[38+57*q,30-12*q],leftHand:[-38+108*q,30-12*q],leftFoot:[-27-38*q,125-50*q],rightFoot:[27+53*q,125-34*q]});});
  yield* all(tween(1.3,t=>actor.pose({x:-15+95*smooth(t),y:142,phase:0,rightHand:[95,18],leftHand:[70,18],leftFoot:[-65,75],rightFoot:[80,91]})),bike().position([135,220],1.3));
  yield* waitFor(.8);
});
