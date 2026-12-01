import {Circle, Line, Node, Polygon} from '@motion-canvas/2d';
import {createRef} from '@motion-canvas/core';

export type Vec = [number, number];
let nextRigId = 0;
const ACTOR_SCALE = 1.16;
const GROUND_PIVOT_COMPENSATION = 39;
export type StickPose = {
  x?: number; y?: number; phase?: number; lean?: number; crouch?: number;
  leftHand?: Vec; rightHand?: Vec; leftFoot?: Vec; rightFoot?: Vec;
  squash?: number;
};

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
  const hands=Array.from({length:2},()=>createRef<Circle>());
  const shoes=Array.from({length:2},()=>createRef<Polygon>());
  const glow=color;
  let gazeAngle=0;
  parent.add(<Node ref={root} x={x} y={y-GROUND_PIVOT_COMPENSATION}>
    <Line ref={body} closed points={[[-32,-67],[32,-67],[39,-5],[25,21],[-25,21],[-39,-5]]} fill="#17232e" stroke={color} lineWidth={6} shadowColor={glow} shadowBlur={21}/>
    <Circle ref={head} x={0} y={-116} width={62} height={70} fill="#101a24" stroke={color} lineWidth={5} shadowColor={glow} shadowBlur={22}/>
    <Circle ref={eyeL} x={-14} y={-121} size={7} fill="#fff4dd"/><Circle ref={eyeR} x={14} y={-121} size={7} fill="#fff4dd"/>
    <Line ref={mouth} points={[[-9,-105],[0,-102],[9,-105]]} stroke="#fff4dd" lineWidth={3} lineCap="round"/>
    {bones.map((b,i)=><Line key={`${rigId}-bone-${i}`} ref={b} points={[[0,0],[0,1]]} stroke={color} lineWidth={i<4?16:19} lineCap="round" lineJoin="round" shadowColor={glow} shadowBlur={i<4?12:14}/>) }
    {hands.map((h,i)=><Circle key={`${rigId}-hand-${i}`} ref={h} size={12} fill="#ffd9bd" stroke={color} lineWidth={2} shadowColor={glow} shadowBlur={7}/>) }
    {shoes.map((s,i)=><Polygon key={`${rigId}-shoe-${i}`} ref={s} points={[[0,0],[28,3],[34,12],[4,13],[-5,8]]} fill="#182631" stroke={color} lineWidth={4} shadowColor={glow} shadowBlur={8}/>) }
  </Node>);
  const actor={
    root,
    emotion(kind:'happy'|'sad'|'neutral'){
      mouth().points(kind==='sad'?[[-9,-101],[0,-106],[9,-101]]:kind==='neutral'?[[-9,-103],[9,-103]]:[[-9,-105],[0,-101],[9,-105]]);
    },
    pose(p: StickPose={}) {
      const phase=p.phase??0, lean=p.lean??0, crouch=p.crouch??0;
      root().position([p.x??root().x(),p.y===undefined?root().y():p.y-GROUND_PIVOT_COMPENSATION]);
      root().scale([ACTOR_SCALE*(1+(p.squash??0)*0.08),ACTOR_SCALE*(1-(p.squash??0)*0.06)]);
      const bob=Math.abs(Math.sin(phase*2))*2.5;
      head().position([lean*0.18,-116+crouch*13-bob]);
      body().points([[-32+lean,-67+crouch*11],[32+lean,-67+crouch*11],[39,-5+crouch*12],[25,21+crouch*12],[-25,21+crouch*12],[-39,-5+crouch*12]]);
      const shoulderL:Vec=[-25+lean,-57+crouch*10], shoulderR:Vec=[25+lean,-57+crouch*10];
      const hipL:Vec=[-13,4+crouch*12], hipR:Vec=[13,4+crouch*12];
      const gait=Math.sin(phase), walking=Math.abs(phase)>0.001;
      const footL=p.leftFoot??[-27+(walking?gait*28:0),125-(walking?Math.max(0,gait)*22:0)];
      const footR=p.rightFoot??[27-(walking?gait*28:0),125-(walking?Math.max(0,-gait)*22:0)];
      const handSwing=walking?gait*11:0;
      // Neutral hands rest beside the waist, not over the knees. That keeps
      // the silhouette readable and prevents the old peach wrist dots from
      // looking like visible knee/elbow joints in a still pose.
      const handL=p.leftHand??[-38-handSwing,28+(walking?Math.cos(phase)*3:0)];
      const handR=p.rightHand??[38+handSwing,28-(walking?Math.cos(phase)*3:0)];
      // The canvas y-axis points down: positive bend moves the left-side elbow outward,
      // while the right-side elbow and knee require the opposite sign to avoid crossed limbs.
      const elbowL=solveTwoBone(shoulderL,handL,58,58,1), elbowR=solveTwoBone(shoulderR,handR,58,58,-1);
      const kneeL=solveTwoBone(hipL,footL,63,63,1), kneeR=solveTwoBone(hipR,footR,63,63,-1);
      const pts=[shoulderL,elbowL,handL,shoulderR,elbowR,handR,hipL,kneeL,footL,hipR,kneeR,footR];
      const pairs=[[0,1],[1,2],[3,4],[4,5],[6,7],[7,8],[9,10],[10,11]];
      pairs.forEach(([a,b],i)=>bones[i]().points([pts[a],pts[b]]));
      hands[0]().position(handL); hands[1]().position(handR);
      shoes[0]().position(footL); shoes[1]().position(footR);
      shoes[0]().rotation(Math.atan2(footL[1]-(kneeL[1]),footL[0]-kneeL[0])*180/Math.PI);
      shoes[1]().rotation(Math.atan2(footR[1]-(kneeR[1]),footR[0]-kneeR[0])*180/Math.PI);
      head().rotation(lean*0.12+gazeAngle);
    },
    lookAt(target:Vec) {
      const localX=target[0]-root().x(),localY=target[1]-(root().y()-116);
      gazeAngle=Math.max(-28,Math.min(28,Math.atan2(localY,localX)*180/Math.PI));
      eyeL().position([-14+Math.max(-3,Math.min(3,localX/35)),-121]);
      eyeR().position([14+Math.max(-3,Math.min(3,localX/35)),-121]);
      head().rotation(gazeAngle);
    },
    setScale(value:number) { root().scale([ACTOR_SCALE*value,ACTOR_SCALE*value]); },
  };
  actor.pose();
  return actor;
}
