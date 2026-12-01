import {Circle,Line,Node,Rect,makeScene2D} from '@motion-canvas/2d';
import {all,createRef,easeInOutSine,tween,waitFor} from '@motion-canvas/core';
import {createStickRig} from '../characters/StickRig';
type Step={n:number;duration:number};
const plan=JSON.parse(import.meta.env.VITE_LESSON_PLAN||'{"steps":[]}') as {steps:Step[]};
export default makeScene2D(function*(view){
 const portrait=view.height()>view.width(),scale=view.height()/1080;
 const stage=createRef<Node>();view.fill('#07111c');view.add(<Node ref={stage} scale={scale}/>);
 stage().add(<>
  <Rect width={2200} height={1200} fill="#07111c"/>
  <Circle x={-430} y={-260} size={900} fill="#173249" opacity={.36} shadowColor="#70e8ff" shadowBlur={180}/>
  <Circle x={380} y={-280} size={760} fill="#563d24" opacity={.25} shadowColor="#ffc861" shadowBlur={140}/>
  {Array.from({length:14},(_,i)=><Rect key={i} x={-890+i*137} y={-80} width={86} height={235} fill="#101e29" stroke="#1a3140" lineWidth={3}/>)}
  <Rect y={440} width={2200} height={200} fill="#131f29"/>
  <Line points={[[-1100,340],[1100,340]]} stroke="#91a2a8" lineWidth={5}/>
 </>);
 const actor=createStickRig(stage(),portrait?-155:-540,230,'#ffc861');
 const prop=createRef<Rect>();actor.root().add(<Rect ref={prop} x={70} y={18} width={35} height={35} radius={6} fill="#70e8ff" opacity={0}/>);
 for(let i=0;i<plan.steps.length;i++){
  const step=plan.steps[i],x=portrait?-155:-540;
  // A purposeful presentation gesture; the body stays planted, never an idle walk.
  actor.pose({x,y:230,phase:0,leftHand:[-38,30],rightHand:[38,30]});
  yield* tween(.7,t=>actor.pose({x,y:230,phase:0,lean:3*easeInOutSine(t),leftHand:[-38,30],rightHand:[38+45*easeInOutSine(t),30-70*easeInOutSine(t)]}));
  yield* waitFor(Math.max(.2,step.duration-1.4));
  yield* tween(.7,t=>actor.pose({x,y:230,phase:0,leftHand:[-38,30],rightHand:[83-45*easeInOutSine(t),-40+70*easeInOutSine(t)]}));
 }
});
