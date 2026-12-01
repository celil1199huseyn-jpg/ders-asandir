const SOURCES = new Set(['www.consumerfinance.gov','consumer.ftc.gov','www.ftc.gov','www.bls.gov','www.sec.gov','www.investor.gov','www.fdic.gov','www.federalreserve.gov','www.treasury.gov']);
const ASSETS = new Set(['cash','usd_bill','coin','wallet','bank_card','credit_card','phone','shopping_bag','groceries','cash_register','bank','atm','receipt','calendar','clock','contract','house','car','factory','store','office','laptop','chart','box','basket','shelf','person','custom']);
const ACTIONS = new Set(['walk','look','reach','take','carry','place','pay','tap','open','close','point','react','wait','press','hand_over','inspect','show_graph','hide_graph']);
const EMOTIONS = new Set(['neutral','curious','happy','surprised','worried','sad','relieved','confident']);
const SHOTS = new Set(['wide','medium','close','detail','tracking','compare']);
const LOCATIONS = new Set(['retail','bank','home','office','factory','street','exchange','atm','generic']);
import {physicalSize,WORLD_PIXELS_PER_METER} from './finance-physical-world.js';
const safeId=v=>typeof v==='string'&&/^[a-z][a-z0-9_-]{0,31}$/.test(v);
const num=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const text=(v,max=100)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const fail=m=>{throw new Error('Finance storyboard: '+m);};

export function validateFinanceStoryboard(input,{preview=false}={}){
 if(!input||input.version!==2)fail('version 2 is required');
 if(!text(input.topic,220)||!text(input.title,100)||!text(input.takeaway,260))fail('topic, title, or takeaway is missing');
 const narrative=input.narrative||{};for(const k of ['actorGoal','problem','cause','change','result','finalImage'])if(!text(narrative[k],240))fail('narrative.'+k+' is required');
 if(!num(input.durationSeconds,preview?6:30,preview?15:45))fail('duration out of range');
 if(!Array.isArray(input.locations)||input.locations.length<1||input.locations.length>4)fail('one to four locations required');
 if(!Array.isArray(input.actors)||input.actors.length<1||input.actors.length>3)fail('one to three actors required');
 if(!Array.isArray(input.props)||input.props.length<2||input.props.length>24)fail('two to twenty-four props required');
 if(!Array.isArray(input.beats)||input.beats.length<(preview?4:6)||input.beats.length>10)fail(preview?'four to ten beats required':'six to ten beats required for a complete causal story');
 const locations=new Map(),actors=new Map(),props=new Map(),beats=new Map();
 for(const x of input.locations){if(!safeId(x.id)||locations.has(x.id)||!LOCATIONS.has(x.kind)||!text(x.label,24))fail('invalid location');locations.set(x.id,x);}
 for(const x of input.actors){if(!safeId(x.id)||actors.has(x.id)||!num(x.x,-.42,.42)||!num(x.y,.45,.82)||!num(x.height,.22,.38)||!EMOTIONS.has(x.emotion||'neutral'))fail('invalid actor');actors.set(x.id,x);}
 for(const x of input.props){
  if(!safeId(x.id)||props.has(x.id)||!ASSETS.has(x.kind)||!num(x.x,-.46,.46)||!num(x.y,.24,.88))fail('invalid prop: '+x.id);
  if(['bank','house','factory','store','office'].includes(x.kind))fail('place-scale asset must be a scene location, not a hand-scale prop: '+x.id);
  let physical;try{physical=physicalSize(x.kind,x.sizeMeters);}catch(e){fail(`${x.id}: ${e.message}`);}
  if(!num(physical.widthM,.01,30)||!num(physical.heightM,.01,30)||physical.widthM/physical.heightM<.035||physical.widthM/physical.heightM>30)fail('unrealistic physical prop dimensions: '+x.id);
  x.sizeMeters={widthM:physical.widthM,heightM:physical.heightM};
  if(x.location&&!locations.has(x.location))fail('unknown prop location: '+x.id);
  if(x.label!=null&&(!text(x.label,18)||!/^[A-Za-z0-9$%.,:+ -]+$/.test(x.label)))fail('invalid short English prop label: '+x.id);
  if(x.display!=null&&(!text(x.display,18)||!/^[A-Za-z0-9$%.,:+ -]+$/.test(x.display)))fail('invalid short English display: '+x.id);
  if(x.displaySequence!=null&&(!Array.isArray(x.displaySequence)||x.displaySequence.length<1||x.displaySequence.length>4||x.displaySequence.some(v=>!text(v,18)||!/^[A-Za-z0-9$%.,:+ -]+$/.test(v))))fail('invalid display sequence: '+x.id);
  if(x.value!=null&&!num(x.value,-1e8,1e8))fail('invalid value: '+x.id);
  if(x.formula&&(!['sum'].includes(x.formula.op)||!Array.isArray(x.formula.accounts)||x.formula.accounts.length<1||x.formula.accounts.some(id=>!safeId(id))))fail('invalid value formula: '+x.id);
  if(x.components!=null){if(x.kind!=='custom'||!Array.isArray(x.components)||x.components.length<1||x.components.length>20)fail('invalid custom prop: '+x.id);for(const c of x.components)if(!['rect','circle','line','polygon','label'].includes(c.shape)||!num(c.x,-1,1)||!num(c.y,-1,1)||!num(c.width||0,0,2)||!num(c.height||0,c.shape==='line'?-2:0,2)||(c.color!=null&&!/^#[0-9a-fA-F]{3,8}$/.test(c.color)))fail('invalid custom component: '+x.id);}
  props.set(x.id,x);
 }
 let seconds=0;const verbs=new Set();let interactions=0;
 for(const b of input.beats){
  const c=b.clarity||{};
  const clarityMissing=!preview&&(!text(c.viewerUnderstands,180)||!text(c.visibleCause,180)||!text(c.actorGoalVisible,180)||!text(c.continuity,180)||!Array.isArray(c.unexplainedDetails)||c.unexplainedDetails.length>8||c.unexplainedDetails.some(x=>!text(x,140)));
  if(!safeId(b.id)||beats.has(b.id)||!locations.has(b.location)||!num(b.seconds,.45,5.5)||!SHOTS.has(b.shot)||!(actors.has(b.focus)||props.has(b.focus))||!text(b.intent,180)||!text(b.cause,180)||!text(b.effect,180)||clarityMissing||!Array.isArray(b.actions)||b.actions.length<1||b.actions.length>6)fail('beat must explain purpose, visible cause, actor goal, continuity, and unresolved details');
  seconds+=b.seconds;beats.set(b.id,b);
  for(const a of b.actions){if(!ACTIONS.has(a.verb))fail('unauthorized action: '+a.verb);verbs.add(a.verb);if(a.actor&&!actors.has(a.actor))fail('unknown actor: '+a.actor);if(a.target&&!props.has(a.target)&&!actors.has(a.target))fail('unknown target: '+a.target);if(a.verb==='react'&&!EMOTIONS.has(a.emotion))fail('invalid emotion');if(['reach','take','carry','place','pay','tap','hand_over','inspect','press','open','close'].includes(a.verb)){interactions++;if(!a.actor||!a.target)fail('interaction has no target: '+a.verb);}if(a.to&&(!Array.isArray(a.to)||a.to.length!==2||!num(a.to[0],-.46,.46)||!num(a.to[1],.45,.82)))fail('invalid movement target');if(a.amount!=null&&!num(a.amount,0,1e7))fail('invalid action amount');}
 }
 if(Math.abs(seconds-input.durationSeconds)>.1)fail('beat durations must equal video duration');
 if(verbs.size<3||interactions<2)fail('story requires purposeful action and object interaction');
 if(!Array.isArray(input.facts)||input.facts.length>8)fail('invalid fact list');
 const factIds=new Set();for(const f of input.facts){if(!safeId(f.id)||factIds.has(f.id)||!text(f.claim,220)||!text(f.source,300))fail('invalid fact');let u;try{u=new URL(f.source);}catch{fail('fact source is not a URL');}if(u.protocol!=='https:'||!SOURCES.has(u.hostname))fail('fact source is not on an approved official domain');factIds.add(f.id);}
 const ledger=calculateFinanceLedger(input.simulation||{accounts:[],events:[]},beats,props);const eventMap=new Map(ledger.events.map(x=>[x.id,x]));
 for(const b of input.beats)for(const a of b.actions){if(a.event&&!eventMap.has(a.event))fail('action has no matching ledger event: '+a.event);if(a.verb==='pay'&&!a.event)fail('payment must update ledger');}
 const graph=input.graph||{kind:'none',points:[]};
 if(!['none','line','bar','balance'].includes(graph.kind)||!Array.isArray(graph.points)||graph.points.length>12)fail('invalid graph');
 for(const p of graph.points){if(!text(p.label,16)||!num(p.value,-1e8,1e8))fail('invalid graph point');if(p.event){const ev=eventMap.get(p.event);if(!ev)fail('graph references unknown event: '+p.event);const state=p.phase==='before'?ev.before:ev.after;if(p.phase!=null&&!['before','after'].includes(p.phase))fail('invalid graph ledger phase');const cents=p.account?state[p.account]:Array.isArray(p.formulaAccounts)?p.formulaAccounts.reduce((s,id)=>s+Number(state[id]||0),0):undefined;if(cents==null||Math.abs(Number(p.value)-cents/100)>.01)fail('graph point does not match calculated ledger: '+p.label);}}
 if(graph.kind==='none'&&graph.points.length)fail('none graph cannot contain data');
 if(graph.kind!=='none'&&(!beats.has(graph.startBeat)||!beats.has(graph.endBeat)||input.beats.findIndex(b=>b.id===graph.startBeat)>=input.beats.findIndex(b=>b.id===graph.endBeat)))fail('graph timing is out of story order');
 const propScaleAudit=Object.fromEntries([...props.values()].map(p=>[p.id,{widthM:p.sizeMeters.widthM,heightM:p.sizeMeters.heightM,screenHeightPx:Math.round(p.sizeMeters.heightM*WORLD_PIXELS_PER_METER)}]));
 return {...input,graph,ledger,qa:{durationSeconds:seconds,uniqueActions:verbs.size,physicalInteractions:interactions,storyBeats:input.beats.length,sourceCount:factIds.size,worldPixelsPerMeter:WORLD_PIXELS_PER_METER,propScaleAudit}};
}

export function calculateFinanceLedger(sim,beats,props=new Map()){
 const accounts=new Map();if(!Array.isArray(sim.accounts||[]))fail('invalid account list');
 for(const a of sim.accounts||[]){if(!safeId(a.id)||accounts.has(a.id)||!Number.isInteger(a.cents)||Math.abs(a.cents)>1e11)fail('invalid account balance');accounts.set(a.id,a.cents);}
 for(const p of props.values()){if(p.account&&!accounts.has(p.account))fail('missing account for prop '+p.id);if(p.formula?.accounts.some(id=>!accounts.has(id)))fail('missing formula account for prop '+p.id);}
 const events=sim.events||[];if(!Array.isArray(events)||events.length>20)fail('too many ledger events');const beatIds=new Set(beats.keys()),eventIds=new Set(),results=[];
 for(const e of events){
  if(!safeId(e.id)||eventIds.has(e.id)||!beatIds.has(e.beat)||!['deposit','purchase','borrow','repay','interest','fee','transfer','set_price','market_move'].includes(e.op)||!Number.isInteger(e.cents)||Math.abs(e.cents)>1e11)fail('invalid ledger event');
  eventIds.add(e.id);const before=Object.fromEntries(accounts),account=e.account?accounts.get(e.account):null;if(e.account&&!accounts.has(e.account))fail('unknown account '+e.account);
  if(['deposit','borrow'].includes(e.op)){if(!e.account||e.cents<0)fail('invalid positive credit event');accounts.set(e.account,account+e.cents);}
  else if(['purchase','fee'].includes(e.op)){if(!e.account||e.cents<0)fail('invalid purchase or fee');accounts.set(e.account,account-e.cents);}
  else if(e.op==='repay'){if(!e.account||!e.debtAccount||!accounts.has(e.debtAccount)||e.cents<0)fail('invalid repayment');const paid=Math.min(e.cents,Math.max(0,accounts.get(e.debtAccount)));accounts.set(e.account,account-paid);accounts.set(e.debtAccount,accounts.get(e.debtAccount)-paid);}
  else if(e.op==='interest'){if(!e.account||!Number.isInteger(e.rateBps)||e.rateBps<0||e.rateBps>5000)fail('invalid illustrative interest');const accrued=Math.round(Math.max(0,account)*e.rateBps/10000);accounts.set(e.account,account+accrued);e.computedCents=accrued;}
  else if(e.op==='transfer'){if(!e.account||!e.toAccount||!accounts.has(e.toAccount)||e.cents<0)fail('invalid transfer');accounts.set(e.account,account-e.cents);accounts.set(e.toAccount,accounts.get(e.toAccount)+e.cents);}
  else if(e.op==='set_price'){if(!Number.isInteger(e.valueCents))fail('invalid price in cents');e.computedCents=e.valueCents;}
  else if(e.op==='market_move'){if(!e.account)fail('market move requires an account');accounts.set(e.account,account+e.cents);}
  results.push({id:e.id,beat:e.beat,op:e.op,amountCents:e.computedCents??e.cents,before,after:Object.fromEntries(accounts),illustrative:e.illustrative!==false});
 }
 return {currency:sim.currency||'USD',events:results,ending:Object.fromEntries(accounts),illustrative:events.some(e=>e.illustrative!==false)};
}
