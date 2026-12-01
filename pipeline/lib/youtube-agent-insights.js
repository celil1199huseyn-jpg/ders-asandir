// Read-only, dependency-free adaptations of the analysis patterns in
// Jakeschincariol/youtube-agent-skill (MIT). Inputs must be observed evidence.
const median=values=>{const a=values.filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return null;const m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const finite=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max;

export function analyzeCompetitorOutliers(videos=[]){
 const groups=new Map();
 for(const v of videos){
  if(!v||typeof v.channel!=='string'||!finite(v.views)||!finite(v.ageDays,.25,3650))continue;
  const format=['short','long','unknown'].includes(v.format)?v.format:'unknown';const key=`${v.channel}\0${format}`;
  const row={title:String(v.title||'').slice(0,180),url:String(v.url||''),channel:v.channel,format,views:Number(v.views),ageDays:Number(v.ageDays),viewsPerDay:Number(v.views)/Number(v.ageDays)};
  groups.set(key,[...(groups.get(key)||[]),row]);
 }
 const results=[];
 for(const rows of groups.values()){
  const baseline=median(rows.map(v=>v.viewsPerDay));
  for(const v of rows)results.push({...v,baselineViewsPerDay:rows.length>=4?baseline:null,outlierMultiple:rows.length>=4&&baseline>0?Math.round(v.viewsPerDay/baseline*100)/100:null,comparisonCount:rows.length,status:rows.length>=4?'normalized-to-channel-and-format-median':'insufficient-comparison-sample'});
 }
 return results.sort((a,b)=>(b.outlierMultiple??-1)-(a.outlierMultiple??-1));
}

export function parseRetentionCsv(csv){
 const lines=String(csv||'').trim().split(/\r?\n/);if(lines.length<2)return {available:false,reason:'no-retention-export'};
 const split=line=>line.split(',').map(x=>x.trim().replace(/^"|"$/g,''));const headers=split(lines[0]).map(x=>x.toLowerCase());
 const timeIdx=headers.findIndex(x=>/time|second|elapsed/.test(x)),retIdx=headers.findIndex(x=>/retention|audience|percentage|percent/.test(x));
 if(timeIdx<0||retIdx<0)return {available:false,reason:'unrecognized-retention-columns'};
 const points=lines.slice(1).map(line=>split(line)).map(c=>({time:Number(c[timeIdx]),retention:Number(String(c[retIdx]).replace('%',''))})).filter(p=>finite(p.time,0,86400)&&finite(p.retention,0,100)).sort((a,b)=>a.time-b.time);
 if(points.length<3)return {available:false,reason:'insufficient-retention-points'};
 const cliffs=[];for(let i=1;i<points.length;i++){const drop=points[i-1].retention-points[i].retention;if(drop>=12)cliffs.push({atSeconds:points[i].time,dropPercentagePoints:Math.round(drop*10)/10});}
 return {available:true,source:'owner-provided-youtube-retention-export',points,cliffs};
}

export function analyzeFinanceResearch(bundle={}){
 const competitors=analyzeCompetitorOutliers(Array.isArray(bundle.competitors)?bundle.competitors.slice(0,200):[]);
 const own=(Array.isArray(bundle.ownVideos)?bundle.ownVideos.slice(0,200):[]).filter(v=>typeof v.format==='string'&&finite(v.views)&&finite(v.ageDays,.25,3650)).map(v=>({...v,viewsPerDay:Number(v.views)/Number(v.ageDays)}));
 const ownBaseline=median(own.map(v=>v.viewsPerDay));
 const trends=(Array.isArray(bundle.trends)?bundle.trends.slice(0,100):[]).filter(t=>typeof t.query==='string'&&String(t.source||'').toLowerCase().includes('google trends')).map(t=>({query:t.query.slice(0,180),source:String(t.source).slice(0,240),observedAt:typeof t.observedAt==='string'?t.observedAt.slice(0,40):null,approxTraffic:finite(t.approxTraffic)?Number(t.approxTraffic):null,change:typeof t.change==='string'?t.change.slice(0,80):null}));
 return {method:'observed-data-only; competitor performance is views/day divided by median for matching channel and format',competitorOutliers:competitors,competitorSampleSufficient:competitors.some(v=>v.comparisonCount>=4),ownChannel:{sampleCount:own.length,medianViewsPerDay:ownBaseline,videos:own.map(v=>({title:String(v.title||'').slice(0,180),views:Number(v.views),ageDays:Number(v.ageDays),viewsPerDay:Math.round(v.viewsPerDay),vsOwnMedian:ownBaseline>0?Math.round(v.viewsPerDay/ownBaseline*100)/100:null}))},googleTrends:{available:trends.length>0,observations:trends},retention:typeof bundle.retentionCsv==='string'?parseRetentionCsv(bundle.retentionCsv.slice(0,250000)):{available:false,reason:'no-retention-export'},limitations:['Public competitor retention is not exposed by the supplied evidence and is never inferred.','View velocity and title/hook heuristics are descriptive; they do not guarantee virality.']};
}

export function reviewFinancePackage({title='',topic='',description='',tags=[],beats=[]}={}){
 const t=String(title),actions=beats.flatMap(b=>b.actions||[]),verbs=new Set(actions.map(a=>a.verb));
 const words=String(topic).toLowerCase().split(/[^a-z0-9]+/).filter(x=>x.length>3),meta=`${t} ${description} ${(tags||[]).join(' ')}`.toLowerCase();
 return {kind:'heuristic-review-only',title:{characters:t.length,withinCommonMobileRange:t.length>=32&&t.length<=68,startsWithClearSubject:/^(why|how|what|when|the|can|does|inside)\b/i.test(t)},hook:{firstBeatHasConcreteAction:actions.slice(0,3).some(a=>['take','pay','open','drop','receive','walk','look'].includes(a.verb)),uniqueActionTypes:verbs.size},seo:{descriptiveTitle:t.length>=24,excessivePunctuation:(t.match(/[!?]{2,}/g)||[]).length>0,topicTermsPresent:words.filter(w=>meta.includes(w)),topicTermCount:words.length,keywordStuffing:(tags||[]).length>12},note:'Heuristics only; use measured channel analytics and human creative review for decisions.'};
}
