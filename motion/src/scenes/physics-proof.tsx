import {Circle, Line, Node, Polygon, Rect, makeScene2D} from '@motion-canvas/2d';
import {all, createRef, easeInOutSine, tween, waitFor} from '@motion-canvas/core';
import {createStickRig} from '../characters/StickRig';
const CYAN='#70e8ff', GOLD='#ffc861', INK='#07111c';
const smooth=(t:number)=>easeInOutSine(Math.max(0,Math.min(1,t)));
export default makeScene2D(function* (view){
  view.fill(INK);
  const cam=createRef<Node>(), board=createRef<Node>(), wall=createRef<Rect>(), contact=createRef<Circle>();
  view.add(<Node ref={cam}/>);
  cam().add(<>
    <Rect width={2200} height={1200} fill={INK}/>
    <Circle x={-430} y={-260} size={900} fill="#173249" opacity={.36} shadowColor="#4dbbe9" shadowBlur={180}/>
    <Circle x={380} y={-280} size={760} fill="#563d24" opacity={.25} shadowColor={GOLD} shadowBlur={140}/>
    {Array.from({length:14},(_,i)=><Rect key={i} x={-890+i*137} y={-80} width={86} height={235} fill="#101e29" stroke="#1a3140" lineWidth={3}/>) }
    <Polygon points={[[-960,330],[960,330],[960,650],[-960,650]]} fill="#131f29" stroke="#3e5663" lineWidth={6}/>
    <Line points={[[-960,335],[960,335]]} stroke="#91a2a8" lineWidth={7}/>
    <Rect ref={wall} x={315} y={110} width={92} height={445} radius={12} fill="#1a2833" stroke="#72a0b6" lineWidth={8} shadowColor={CYAN} shadowBlur={27}/>
    <Rect x={323} y={107} width={12} height={400} fill="#b0c6cc" opacity={.4}/>
    <Node ref={board} x={-180} y={304}>
      <Rect width={235} height={25} radius={11} fill="#274b57" stroke={CYAN} lineWidth={5} shadowColor={CYAN} shadowBlur={17}/>
      <Circle x={-72} y={25} size={43} fill="#101720" stroke="#a6c7d0" lineWidth={6}/>
      <Circle x={76} y={25} size={43} fill="#101720" stroke="#a6c7d0" lineWidth={6}/>
    </Node>
    <Circle ref={contact} x={253} y={48} size={48} stroke={GOLD} lineWidth={7} shadowColor={GOLD} shadowBlur={27} opacity={0}/>
    <Line points={[[-830,367],[-670,367]]} stroke="#28404d" lineWidth={4}/>
  </>);
  const student=createStickRig(cam(),-185,295,GOLD); student.pose({phase:0});

  // Discovery: eyes and head lead, the weight prepares before the hands make contact.
  yield* all(tween(.8,t=>student.pose({x:-185,y:295,phase:0,lean:11*smooth(t),rightHand:[70,-40],leftHand:[50,-25]})),cam().position([-55,0],.8));
  yield* all(tween(.65,t=>student.pose({x:-185,y:295,phase:0,lean:20*smooth(t),crouch:.45*smooth(t),rightHand:[120,-48],leftHand:[102,-30],squash:-.22*smooth(t)})),contact().opacity(.75,.22));
  // Contact and equal opposite response; feet stay planted while the torso compresses.
  yield* all(tween(1.0,t=>student.pose({x:-185,y:295,phase:0,lean:24-16*smooth(t),crouch:.48, rightHand:[148,-52],leftHand:[124,-28],squash:-.3*Math.sin(Math.PI*t)})),wall().position([306,110],1),contact().size(100,.6),contact().opacity(.22,.6));
  yield* waitFor(.75);
  // When the effort releases, the board rolls backward and the body follows with inertia.
  yield* all(tween(1.45,t=>student.pose({x:-185-250*smooth(t),y:295-20*Math.sin(Math.PI*t),phase:t*5,lean:-6+20*Math.exp(-t*4),leftHand:[72,-26+26*smooth(t)],rightHand:[84,-43+36*smooth(t)],squash:-.16*Math.sin(Math.PI*t)})),board().position([-430,304],1.45),cam().position([-145,0],1.45),wall().position([306,110],1.1),contact().opacity(0,.4));
  yield* all(tween(.7,t=>student.pose({x:-435+24*smooth(t),y:295,phase:0,lean:-10*(1-smooth(t)),leftHand:[-35,-10],rightHand:[62,-25]})),board().position([-430,304],.7),cam().scale(1.04,.7));
  // The student tests the push once more, now anticipating the recoil and balancing through it.
  yield* all(tween(.75,t=>student.pose({x:-411,y:295,phase:0,lean:14*smooth(t),crouch:.25*smooth(t),leftHand:[94,-31],rightHand:[120,-48]})),cam().scale(1,.75));
  yield* all(tween(.95,t=>student.pose({x:-411-95*smooth(t),y:295-7*Math.sin(Math.PI*t),phase:t*3,lean:8*(1-smooth(t)),crouch:.12*(1-smooth(t)),leftHand:[94-20*smooth(t),-31+20*smooth(t)],rightHand:[120-28*smooth(t),-48+20*smooth(t)]})),board().position([-525,304],.95),cam().position([-205,0],.95));
  yield* all(tween(.75,t=>student.pose({x:-506+5*smooth(t),y:295,phase:0,lean:0})),board().position([-525,304],.75));
  yield* waitFor(2.7);
});
