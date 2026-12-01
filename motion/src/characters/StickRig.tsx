import {Circle, Line, Node, Polygon} from '@motion-canvas/2d';
import {createRef} from '@motion-canvas/core';

export type Vec = [number, number];
let nextRigId = 0;
export type StickPose = {
  x?: number; y?: number; phase?: number; lean?: number; crouch?: number;
  leftHand?: Vec; rightHand?: Vec; leftFoot?: Vec; rightFoot?: Vec;
  squash?: number;
};
const add = (a: Vec, b: Vec): Vec => [a[0]+b[0], a[1]+b[1]];
const mix = (a: Vec, b: Vec, t: number): Vec => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];

/** Two-bone analytic IK. Bend sign selects a stable elbow/knee side. */
export function solveTwoBone(root: Vec, target: Vec, upper: number, lower: number, bend: number): Vec {
  const dx=target[0]-root[0], dy=target[1]-root[1];
  const raw=Math.hypot(dx,dy), d=Math.max(0.01,Math.min(upper+lower-0.01,Math.max(Math.abs(upper-lower)+0.01,raw)));
  const ux=dx/(raw||1), uy=dy/(raw||1);
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  const height=Math.sqrt(Math.max(0,upper*upper-along*along));
  return [root[0]+ux*along-uy*height*bend, root[1]+uy*along+ux*height*bend];
}

/** Reusable expressive 2D rig: jointed limbs, analytic IK, planted-foot walk, head follow-through. */
export function createStickRig(parent: Node, x: number, y: number, color: string) {
  const rigId = `rig-${++nextRigId}`;
  const root=createRef<Node>();
  const body=createRef<Line>(); const head=createRef<Circle>();
  const eyeL=createRef<Circle>(), eyeR=createRef<Circle>(), mouth=createRef<Line>();
  const bones=Array.from({length:8},()=>createRef<Line>());
  const joints=Array.from({length:8},()=>createRef<Circle>());
  const hands=Array.from({length:2},()=>createRef<Circle>());
  const shoes=Array.from({length:2},()=>createRef<Polygon>());
  const glow=color;
  parent.add(<Node ref={root} x={x} y={y}>
    <Line ref={body} closed points={[[-29,-66],[29,-66],[35,-3],[22,20],[-22,20],[-35,-3]]} fill="#17232e" stroke={color} lineWidth={5} shadowColor={glow} shadowBlur={21}/>
    <Circle ref={head} x={0} y={-116} width={72} height={82} fill="#101a24" stroke={color} lineWidth={6} shadowColor={glow} shadowBlur={22}/>
    <Circle ref={eyeL} x={-14} y={-121} size={7} fill="#fff4dd"/><Circle ref={eyeR} x={14} y={-121} size={7} fill="#fff4dd"/>
    <Line ref={mouth} points={[[-9,-105],[0,-102],[9,-105]]} stroke="#fff4dd" lineWidth={3} lineCap="round"/>
    {bones.map((b,i)=><Line key={`${rigId}-bone-${i}`} ref={b} points={[[0,0],[0,1]]} stroke={color} lineWidth={i<4?13:17} lineCap="round" lineJoin="round" shadowColor={glow} shadowBlur={i<4?13:16}/>) }
    {joints.map((j,i)=><Circle key={`${rigId}-joint-${i}`} ref={j} size={i<4?17:19} fill={color} stroke="#101a24" lineWidth={3}/>) }
    {hands.map((h,i)=><Circle key={`${rigId}-hand-${i}`} ref={h} size={21} fill="#ffd9bd" stroke={color} lineWidth={3} shadowColor={glow} shadowBlur={10}/>) }
    {shoes.map((s,i)=><Polygon key={`${rigId}-shoe-${i}`} ref={s} points={[[0,0],[28,3],[34,12],[4,13],[-5,8]]} fill="#182631" stroke={color} lineWidth={4} shadowColor={glow} shadowBlur={8}/>) }
  </Node>);
  const actor={
    root,
    pose(p: StickPose={}) {
      const phase=p.phase??0, lean=p.lean??0, crouch=p.crouch??0;
      root().position([p.x??root().x(),p.y??root().y()]);
      root().scale([1+(p.squash??0)*0.08,1-(p.squash??0)*0.06]);
      const bob=Math.abs(Math.sin(phase*2))*3.5;
      head().position([lean*0.18,-116+crouch*13-bob]);
      body().points([[-29+lean,-66+crouch*11],[29+lean,-66+crouch*11],[35,-3+crouch*12],[22,20+crouch*12],[-22,20+crouch*12],[-35,-3+crouch*12]]);
      const shoulderL:Vec=[-25+lean,-57+crouch*10], shoulderR:Vec=[25+lean,-57+crouch*10];
      const hipL:Vec=[-13,17+crouch*12], hipR:Vec=[13,17+crouch*12];
      const stride=Math.sin(phase), lift=Math.max(0,Math.cos(phase))*25;
      const footL=p.leftFoot??[-27+stride*28,102-lift];
      const footR=p.rightFoot??[27-stride*28,102-Math.max(0,-Math.cos(phase))*25];
      const swing=phase*4.8;
      const handL=p.leftHand??[-57-Math.sin(swing)*18,-6+Math.cos(swing)*8];
      const handR=p.rightHand??[57+Math.sin(swing)*18,-6-Math.cos(swing)*8];
      const elbowL=solveTwoBone(shoulderL,handL,48,48,-1), elbowR=solveTwoBone(shoulderR,handR,48,48,1);
      const kneeL=solveTwoBone(hipL,footL,56,53,1), kneeR=solveTwoBone(hipR,footR,56,53,1);
      const pts=[shoulderL,elbowL,handL,shoulderR,elbowR,handR,hipL,kneeL,footL,hipR,kneeR,footR];
      const pairs=[[0,1],[1,2],[3,4],[4,5],[6,7],[7,8],[9,10],[10,11]];
      pairs.forEach(([a,b],i)=>bones[i]().points([pts[a],pts[b]]));
      [elbowL,handL,elbowR,handR,kneeL,footL,kneeR,footR].forEach((q,i)=>joints[i]().position(q));
      hands[0]().position(handL); hands[1]().position(handR);
      shoes[0]().position(footL); shoes[1]().position(footR);
      shoes[0]().rotation(Math.atan2(footL[1]-(kneeL[1]),footL[0]-kneeL[0])*180/Math.PI);
      shoes[1]().rotation(Math.atan2(footR[1]-(kneeR[1]),footR[0]-kneeR[0])*180/Math.PI);
      head().rotation(lean*0.12);
    },
  };
  actor.pose();
  return actor;
}
