import {makeScene2D, Circle, Line, Rect, Node, Polygon} from '@motion-canvas/2d';
import {all, createRef, waitFor} from '@motion-canvas/core';

const GOLD = '#ffc83d';
const CYAN = '#63e8ff';
const GREEN = '#76f0b1';
const INK = '#060a11';

function addStickman(parent: any, x: number, y: number, color = GOLD) {
  const root = createRef<Node>();
  const head = createRef<Circle>();
  const torso = createRef<Line>();
  const armL = createRef<Node>(); const armR = createRef<Node>();
  const legL = createRef<Node>(); const legR = createRef<Node>();
  parent.add(<Node ref={root} x={x} y={y}>
    <Circle ref={head} y={-100} size={58} stroke={color} lineWidth={9} fill={INK} shadowColor={color} shadowBlur={22}/>
    <Line ref={torso} points={[[0,-70],[0,22]]} stroke={color} lineWidth={10} lineCap="round" shadowColor={color} shadowBlur={15}/>
    <Node ref={armL} x={-4} y={-48}><Line points={[[0,0],[-44,45]]} stroke={color} lineWidth={9} lineCap="round"/></Node>
    <Node ref={armR} x={4} y={-48}><Line points={[[0,0],[44,45]]} stroke={color} lineWidth={9} lineCap="round"/></Node>
    <Node ref={legL} x={-2} y={20}><Line points={[[0,0],[-29,53]]} stroke={color} lineWidth={10} lineCap="round"/></Node>
    <Node ref={legR} x={2} y={20}><Line points={[[0,0],[29,53]]} stroke={color} lineWidth={10} lineCap="round"/></Node>
  </Node>);
  return {root, head, torso, armL, armR, legL, legR};
}

export default makeScene2D(function* (view) {
  view.fill(INK);
  const cam = createRef<Node>();
  const floor = createRef<Line>();
  const board = createRef<Rect>();
  view.add(<Node ref={cam} />);
  const tenObjects = Array.from({length: 10}, (_, i) => createRef<Circle>());
  const bundle = createRef<Rect>();
  const pulse = createRef<Circle>();
  const dayLamp = createRef<Circle>();
  cam().add(<>
    <Line ref={floor} points={[[-850,285],[850,285]]} stroke="#344756" lineWidth={5}/>
    <Rect ref={board} x={-40} y={30} width={370} height={380} radius={28} fill="#0c1824" stroke="#3b7180" lineWidth={5} shadowColor={CYAN} shadowBlur={30}/>
    {tenObjects.map((ref, i) => <Circle ref={ref} key={i} x={-160 + (i%5)*60} y={-30 + Math.floor(i/5)*65} size={28} fill={i%2?GOLD:CYAN} shadowColor={i%2?GOLD:CYAN} shadowBlur={18}/>)}
    <Rect ref={bundle} x={-40} y={30} width={0} height={0} radius={12} fill={GOLD} shadowColor={GOLD} shadowBlur={28}/>
    <Circle ref={pulse} x={-40} y={30} size={30} stroke={GREEN} lineWidth={7} opacity={0}/>
    <Circle ref={dayLamp} x={690} y={-320} size={120} fill="#ffbb6b" shadowColor="#ffbb6b" shadowBlur={30}/>
  </>);

  // Draw the people after the full-bleed scene backdrop and props.
  const hero = addStickman(cam(), -520, 210);
  const friend = addStickman(cam(), 540, 210, CYAN);

  // Enter, notice, and point at the loose counters; facial/head aim, reach and lean carry the lesson.
  yield* all(hero.root().position.x(-535, 1.0), hero.legL().rotation(-26, .45).to(18,.45), hero.legR().rotation(24,.45).to(-18,.45));
  yield* hero.root().position.x(-330, .45);
  yield* all(hero.armR().rotation(-42,.28), hero.root().rotation(-7,.28), hero.head().rotation(10,.28));
  yield* waitFor(.35);
  yield* all(hero.armR().rotation(0,.28), hero.root().rotation(0,.28));

  // The ten pieces gather into one visible bundle; count stays visual, not written.
  yield* all(...tenObjects.map((ref, i) => ref().position([150 + (i%5)*15, -68 + Math.floor(i/5)*12], .7)), cam().scale(1.12,.8));
  yield* all(...tenObjects.map((ref) => ref().opacity(0,.25)), bundle().size([52,142],.4));
  yield* all(bundle().position([100,-20],.45), bundle().rotation(-90,.45), pulse().opacity(.9,.2));
  yield* all(pulse().size(180,.5), pulse().opacity(0,.5), hero.root().position([30,210],.65), hero.armR().rotation(-35,.35));

  // One ten-bundle and several individual units behave as different place values.
  yield* all(cam().position([95,0],.8), friend.root().position([540,190],.8), dayLamp().position([690,-260],1.0));
  const loose = tenObjects.slice(0, 3);
  yield* all(...loose.map((ref,i)=>ref().position([300+i*45,110],.65)), bundle().position([260,-70],.65), hero.root().position([-70,210],.65));
  yield* all(friend.armL().rotation(35,.3), friend.root().rotation(-5,.3), hero.head().rotation(8,.3));
  yield* waitFor(.55);
  yield* all(hero.armR().rotation(10,.3), friend.armL().rotation(0,.3), cam().scale(1,.7));
  yield* waitFor(.5);
  // A camera move reveals the ten-bundle beside three loose units; characters point, compare, and react.
  yield* all(cam().position([0,0],.8), cam().scale(1.06,.8), hero.root().position([-345,210],.8), friend.root().position([515,210],.8));
  yield* all(hero.armR().rotation(-34,.35), friend.armL().rotation(-30,.35), bundle().position([-115,30],.6), tenObjects[0]().position([245,35],.6));
  yield* all(tenObjects[1]().position([295,35],.4), tenObjects[2]().position([345,35],.4), hero.root().rotation(4,.35), friend.root().rotation(-4,.35));
  yield* waitFor(1.0);
  yield* all(hero.armR().rotation(0,.35), friend.armL().rotation(0,.35), hero.root().rotation(0,.35), friend.root().rotation(0,.35));
  // Give the learner time to compare one bundled ten with three loose units;
  // a slow camera settle and shared character reaction make the equivalence legible.
  yield* all(cam().scale(1.1, 1.0), pulse().position([65, 30], 0.8), pulse().size(245, 0.8), pulse().opacity(0.75, 0.25));
  yield* all(cam().scale(1.06, 0.9), pulse().opacity(0, 0.8), hero.head().rotation(-5, 0.45), friend.head().rotation(5, 0.45));
  yield* waitFor(2.3);
});
