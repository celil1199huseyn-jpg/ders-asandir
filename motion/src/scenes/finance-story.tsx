import {makeScene2D, Circle, Line, Rect, Node, Polygon} from '@motion-canvas/2d';
import {all, createRef, waitFor} from '@motion-canvas/core';

const GOLD = '#FFC83D';
const CYAN = '#65DFFF';
const RED = '#FF526B';
const GREEN = '#69E7A7';
const NIGHT = '#07101A';

function person(parent: any, x: number, y: number, color = GOLD) {
  const root = createRef<Node>();
  const head = createRef<Circle>();
  const leftArm = createRef<Node>(); const rightArm = createRef<Node>();
  const leftLeg = createRef<Node>(); const rightLeg = createRef<Node>();
  const mouth = createRef<Line>();
  // Keep the same screen-height target as the reusable proof rig while pinning
  // the feet to the scene's floor line.
  parent.add(<Node ref={root} x={x} y={y} scale={1.48}>
    <Circle ref={head} y={-265} size={106} stroke={color} lineWidth={10} fill="#101C2A" shadowColor={color} shadowBlur={34}/>
    <Circle x={-20} y={-276} size={9} fill="#F4F8FF"/><Circle x={20} y={-276} size={9} fill="#F4F8FF"/>
    <Circle x={-20} y={-276} size={3.5} fill="#101C2A"/><Circle x={20} y={-276} size={3.5} fill="#101C2A"/>
    <Line ref={mouth} y={-244} points={[[-18,0],[0,2],[18,0]]} stroke="#F4F8FF" lineWidth={5} lineCap="round"/>
    <Line points={[[0,-210],[0,-44]]} stroke={color} lineWidth={16} lineCap="round" shadowColor={color} shadowBlur={26}/>
    <Node ref={leftArm} x={-5} y={-188}><Line points={[[0,0],[-88,86]]} stroke={color} lineWidth={14} lineCap="round"/></Node>
    <Node ref={rightArm} x={5} y={-188}><Line points={[[0,0],[88,86]]} stroke={color} lineWidth={14} lineCap="round"/></Node>
    <Node ref={leftLeg} x={-3} y={-45}><Line points={[[0,0],[-64,124]]} stroke={color} lineWidth={17} lineCap="round"/></Node>
    <Node ref={rightLeg} x={3} y={-45}><Line points={[[0,0],[64,124]]} stroke={color} lineWidth={17} lineCap="round"/></Node>
  </Node>);
  return {root, head, leftArm, rightArm, leftLeg, rightLeg, mouth};
}

export default makeScene2D(function* (view) {
  view.fill(NIGHT);
  const cam = createRef<Node>();
  view.add(<Node ref={cam}/>);
  const car = createRef<Node>();
  const tire = createRef<Circle>();
  const tireMark = createRef<Line>();
  const card = createRef<Rect>();
  const chainLinks = Array.from({length: 10}, () => createRef<Rect>());
  const bank = createRef<Rect>();
  const bankCap = createRef<Rect>();
  const money = Array.from({length: 12}, () => createRef<Circle>());
  const paycheck = createRef<Rect>();
  const home = createRef<Node>();
  const grocery = createRef<Node>();
  const sun = createRef<Circle>();
  const moon = createRef<Circle>();
  const rim = createRef<Circle>();
  cam().add(
    <>
      <Rect width={1080} height={1920} fill={NIGHT}/>
      <Circle x={-350} y={-520} size={600} fill="#0C2940" opacity={0.42} shadowColor="#0C2940" shadowBlur={180}/>
      <Circle x={420} y={80} size={520} fill="#301F2B" opacity={0.28} shadowColor="#FA7D68" shadowBlur={160}/>
      {Array.from({length: 24}, (_,i) => <Rect key={`building-${i}`} x={-510+(i%8)*145} y={150+Math.floor(i/8)*165} width={88} height={150} radius={10} fill="#101E2A" stroke="#1D3444" lineWidth={3} opacity={0.72}/>) }
      <Line points={[[-540,705],[540,705]]} stroke="#4D6370" lineWidth={5}/>
      <Node ref={home} x={-450} y={395}>
        <Polygon points={[[0,-95],[-115,0],[115,0]]} fill="#29434F" stroke="#88ADBA" lineWidth={7}/>
        <Rect y={70} width={200} height={160} radius={7} fill="#172A35" stroke="#88ADBA" lineWidth={7}/>
        <Rect x={-50} y={78} width={50} height={73} fill="#F3BB73" opacity={0.8} shadowColor="#F3BB73" shadowBlur={35}/>
        <Rect x={53} y={90} width={46} height={116} fill="#0B141D" stroke="#556D79" lineWidth={4}/>
      </Node>
      <Node ref={grocery} x={-335} y={570}>
        <Rect width={116} height={78} radius={12} fill="#223D39" stroke={GREEN} lineWidth={5}/>
        <Circle x={-25} y={-45} size={44} fill="#62D477"/><Circle x={18} y={-48} size={48} fill="#F19A61"/>
        <Line points={[[-41,-43],[-57,-77]]} stroke="#A6E5AC" lineWidth={8}/>
      </Node>
      <Node ref={car} x={215} y={522}>
        <Polygon points={[[-225,60],[-186,-32],[-100,-95],[95,-95],[175,-12],[215,12],[210,67]]} fill="#152B3D" stroke="#76A5C0" lineWidth={8} shadowColor={CYAN} shadowBlur={28}/>
        <Polygon points={[[-125,-36],[-72,-78],[8,-78],[8,-36]]} fill="#41718A" opacity={0.82}/>
        <Polygon points={[[27,-78],[86,-78],[143,-36],[27,-36]]} fill="#41718A" opacity={0.82}/>
        <Circle ref={tire} x={-125} y={62} size={79} fill="#080D14" stroke="#9BAEB9" lineWidth={8}/>
        <Circle x={-125} y={62} size={30} fill="#B8C6CC"/>
        <Circle ref={rim} x={138} y={62} size={79} fill="#080D14" stroke="#9BAEB9" lineWidth={8}/>
        <Circle x={138} y={62} size={30} fill="#B8C6CC"/>
        <Line ref={tireMark} points={[[108,35],[146,89]]} stroke={RED} lineWidth={9} opacity={0}/>
      </Node>
      <Rect ref={paycheck} x={-88} y={290} width={116} height={70} radius={8} fill="#FFF6DD" stroke={GOLD} lineWidth={6} shadowColor={GOLD} shadowBlur={23}/>
      <Rect ref={card} x={-15} y={375} width={148} height={96} radius={15} fill="#233B53" stroke="#90CEEB" lineWidth={6} shadowColor="#60C8FA" shadowBlur={22} opacity={0}/>
      {chainLinks.map((ref,i)=><Rect key={`chain-${i}`} ref={ref} x={-20+i*32} y={384} width={56} height={28} radius={14} fill={NIGHT} stroke={RED} lineWidth={9} opacity={0}/>) }
      <Rect ref={bank} x={-20} y={390} width={208} height={250} radius={54} fill="#7EDCFF" opacity={0} stroke="#A6F0FF" lineWidth={9} shadowColor="#61DAFF" shadowBlur={46}/>
      <Rect ref={bankCap} x={-20} y={254} width={104} height={29} radius={10} fill="#78D6ED" opacity={0} stroke="#C1F6FF" lineWidth={6}/>
      {money.map((ref,i)=><Circle key={`saving-${i}`} ref={ref} x={-20+(i%4)*42} y={535-Math.floor(i/4)*43} size={31} fill={GOLD} stroke="#FFE7A1" lineWidth={4} shadowColor={GOLD} shadowBlur={17} opacity={0}/>) }
      <Circle ref={sun} x={-430} y={-420} size={145} fill="#FFC56C" opacity={0.9} shadowColor="#FFC56C" shadowBlur={64}/>
      <Circle ref={moon} x={-420} y={-420} size={105} fill="#D7ECFF" opacity={0} shadowColor="#B3D8FF" shadowBlur={52}/>
    </>
  );

  // Foreground people are added after the full-bleed set so the background
  // never paints over the character silhouettes.
  const hero = person(cam(), -265, 588, GOLD);
  const lender = person(cam(), 520, 588, '#6D8CA3');
  const mechanic = person(cam(), 510, 588, CYAN);
  lender.root().opacity(0);
  mechanic.root().opacity(0);

  // Payday money visibly disappears into immediate needs; a sudden puncture creates the crisis.
  yield* all(hero.root().position.x(-265, 0.6), hero.leftLeg().rotation(-18,.4).to(15,.4), hero.rightLeg().rotation(18,.4).to(-15,.4));
  yield* all(paycheck().position([45,220],.35), hero.rightArm().rotation(-58,.35), hero.head().rotation(6,.3));
  yield* all(...money.slice(0,5).map((coin,i)=>all(coin().opacity(1,.15),coin().position([-440+i*38,505],.42))), home().scale(1.05,.5), grocery().scale(1.08,.5));
  yield* all(paycheck().opacity(0,.25), money.slice(0,5).map((coin)=>coin().opacity(0,.15)), hero.rightArm().rotation(0,.25));
  yield* all(tire().scale(.35,.22), tireMark().opacity(1,.08), car().rotation(-2,.22), cam().scale(1.07,.4));
  yield* all(hero.root().position.x(60,.45), hero.leftArm().rotation(-48,.3), hero.head().rotation(-13,.35), hero.mouth().points([[-17,5],[0,13],[17,5]],.3));
  yield* waitFor(.25);

  // Borrowing buys the repair, then a literal chain of obligation pulls the person down.
  yield* all(card().opacity(1,.3), lender.root().position([340,588],.5), lender.rightArm().rotation(-40,.3));
  yield* all(tire().scale(1,.32), tireMark().opacity(0,.2), car().rotation(0,.25));
  yield* all(...chainLinks.map((ref,i)=>all(ref().opacity(.95,.15),ref().position([-115+i*28,405+Math.sin(i)*15],.4))), card().position([-250,390],.42));
  yield* all(hero.root().position.y(648,.65), hero.root().rotation(10,.5), hero.head().rotation(-16,.45), hero.rightArm().rotation(48,.4), cam().position([20,35],.55));
  yield* all(...money.slice(5,9).map((coin,i)=>all(coin().opacity(1,.12),coin().position([-290-i*37,544],.35))));
  yield* waitFor(.2);

  // The hero deliberately saves small coins over passing day-night cycles; the reserve visibly accumulates.
  yield* all(...chainLinks.map((ref)=>ref().opacity(0,.18)), card().opacity(0,.18), lender.root().opacity(0,.2), hero.root().rotation(0,.35), hero.root().position.y(588,.4), cam().scale(.96,.5));
  yield* all(bank().opacity(.28,.35), bankCap().opacity(.45,.35), hero.leftArm().rotation(-52,.35), hero.rightArm().rotation(42,.35), hero.mouth().points([[-18,0],[0,-8],[18,0]],.3));
  yield* all(...money.map((coin,i)=>all(coin().opacity(i<3?0:1,.15),coin().position([-20+(i%4)*42,535-Math.floor(i/4)*43],.42))));
  yield* all(sun().position([120,-445],1.2), moon().opacity(.95,.35), hero.leftLeg().rotation(13,.45).to(-13,.45), hero.rightLeg().rotation(-13,.45).to(13,.45), bank().opacity(.55,1.1));
  yield* all(moon().position([420,-450],1.0), sun().opacity(.9,.3), bank().opacity(.8,1.0));
  yield* all(hero.root().position.x(-135,.45), hero.head().rotation(-6,.3), hero.leftArm().rotation(0,.3));

  // The same shock returns: the reserve pays the mechanic, the chain never returns, and the habit restarts.
  yield* all(cam().position([-10,0],.55), car().rotation(-2,.22), tire().scale(.34,.2), tireMark().opacity(.95,.1), hero.root().position.x(80,.45), hero.head().rotation(-14,.3));
  yield* all(bank().opacity(1,.35), bankCap().opacity(1,.25), hero.leftArm().rotation(-54,.3), bank().position([105,375],.4));
  yield* all(...money.slice(8,12).map((coin,i)=>all(coin().opacity(0,.15),coin().position([240+i*26,570],.38))));
  yield* all(mechanic.root().position([385,588],.5), mechanic.rightArm().rotation(-45,.3), tire().scale(1,.32), tireMark().opacity(0,.2), car().rotation(0,.25));
  yield* all(hero.root().position.x(-70,.5), hero.root().rotation(0,.35), hero.head().rotation(0,.3), hero.rightArm().rotation(0,.3), cam().scale(1,.55));
  yield* all(bank().position([135,392],.4), money[0]().opacity(1,.2), money[0]().position([-20,535],.35), car().position.x(370,.6));
  yield* all(hero.rightArm().rotation(-35,.3), hero.mouth().points([[-18,0],[0,-8],[18,0]],.3), mechanic.root().opacity(0,.25));
  // Close on the repaired car and restored reserve together: the visual payoff
  // ties the saving habit to the emergency it solved, then lets the image breathe.
  yield* all(money[1]().opacity(1,.2), money[1]().position([112,352],.65), bank().scale(1.08,.55), cam().scale(1.04,.75));
  yield* all(money[1]().opacity(0,.2), bank().scale(1,.45), hero.leftArm().rotation(0,.45), hero.head().rotation(3,.4), cam().scale(1,.8));
  yield* waitFor(1.1);
});
