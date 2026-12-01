import {google} from 'googleapis';
import channels from '../../config/channels.json' with {type:'json'};
import {getOAuthClient,getYoutubeClient} from './youtube.js';
import {analyzeCompetitorOutliers} from '../../../../pipeline/lib/youtube-agent-insights.js';

const DAY=86400000;
const median=a=>{const v=a.filter(Number.isFinite).sort((x,y)=>x-y);if(!v.length)return null;const m=Math.floor(v.length/2);return v.length%2?v[m]:(v[m-1]+v[m])/2;};
const durationSeconds=iso=>{const m=/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso||'');return m?Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0):null;};
const safeTrendText=s=>String(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').trim();

async function googleTrends(){
 try{const res=await fetch('https://trends.google.com/trending/rss?geo=US',{signal:AbortSignal.timeout(12000)});if(!res.ok)return [];const xml=await res.text();return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0,40).map(m=>{const block=m[1],get=tag=>safeTrendText(block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`,'i'))?.[1]);const traffic=Number((block.match(/<ht:approx_traffic>([^<]+)/)||[])[1]?.replace(/[^0-9]/g,''));return {query:get('title'),source:'Google Trends US Daily Search Trends RSS',observedAt:get('pubDate')||null,approxTraffic:Number.isFinite(traffic)&&traffic>0?traffic:null};}).filter(t=>t.query);}catch{return [];}
}

function medianOutlierRows(rows){
 const scored=analyzeCompetitorOutliers(rows);return scored.filter(x=>x.comparisonCount>=4).map(x=>({...x,subscribers:x.subscribers||null,viewsPerSubscriber:x.subscribers?Math.round(x.views/x.subscribers*1000)/1000:null,formatBasis:'duration proxy only; public API does not identify Shorts vs vertical long-form'}));
}

/** Read-only US topic and channel evidence. YouTube search quota is one bounded query per uncached plan batch. */
export async function collectFinanceResearch(topics=[]){
 const observedAt=new Date().toISOString(),trends=await googleTrends();const channel=channels.channels.find(c=>c.id==='finance-secrets-ai');
 const result={observedAt,trends,competitors:[],ownVideos:[],dataStatus:{youtube:'unavailable',googleTrends:trends.length?'observed':'unavailable'},limitations:['Competitor retention is not exposed by public YouTube API and is not inferred.','Duration groups are a short-form/long-form proxy; YouTube Data API does not disclose Shorts format in search results.','Google Trends RSS traffic is a relative approximate volume, not a measured percentage change.']};
 if(!channel||!topics.length)return result;
 try{
  const yt=getYoutubeClient(channel),since=new Date(Date.now()-60*DAY).toISOString(),query=topics.slice(0,4).join(' OR ').slice(0,180);
  const search=await yt.search.list({part:['snippet'],q:query,type:['video'],order:'viewCount',publishedAfter:since,maxResults:50,relevanceLanguage:'en',regionCode:'US'});
  const ids=(search.data.items||[]).map(x=>x.id?.videoId).filter(Boolean);if(!ids.length){result.dataStatus.youtube='observed-empty';return result;}
  const [videos,channelsInfo]=await Promise.all([yt.videos.list({part:['snippet','statistics','contentDetails'],id:ids}),yt.channels.list({part:['statistics'],id:[...new Set((search.data.items||[]).map(x=>x.snippet?.channelId).filter(Boolean))].slice(0,50)})]);
  const subs=new Map((channelsInfo.data.items||[]).map(c=>[c.id,Number(c.statistics?.subscriberCount||0)]));
  const competitorRows=(videos.data.items||[]).map(v=>{const published=Date.parse(v.snippet?.publishedAt||'');const ageDays=Math.max(.25,(Date.now()-published)/DAY);const duration=durationSeconds(v.contentDetails?.duration);return {title:v.snippet?.title||'',url:`https://www.youtube.com/watch?v=${v.id}`,channel:v.snippet?.channelTitle||'unknown',channelId:v.snippet?.channelId,subscribers:subs.get(v.snippet?.channelId)||null,views:Number(v.statistics?.viewCount||0),ageDays,format:duration!=null&&duration<=180?'short':'long',durationSeconds:duration,observedAt};});
  result.competitors=medianOutlierRows(competitorRows);result.dataStatus.youtube='observed';result.youtubeSampleCount=competitorRows.length;
  try{
   const auth=getOAuthClient(channel),analytics=google.youtubeAnalytics({version:'v2',auth});const reports=await analytics.reports.query({ids:'channel==MINE',startDate:new Date(Date.now()-90*DAY).toISOString().slice(0,10),endDate:new Date(Date.now()-DAY).toISOString().slice(0,10),metrics:'views,averageViewDuration,averageViewPercentage',dimensions:'video',sort:'-views',maxResults:50});
   const ownIds=(reports.data.rows||[]).map(r=>r[0]).filter(Boolean);if(ownIds.length){const ownMeta=await yt.videos.list({part:['snippet','contentDetails'],id:ownIds.slice(0,50)});const lookup=new Map((ownMeta.data.items||[]).map(v=>[v.id,v]));result.ownVideos=(reports.data.rows||[]).flatMap(r=>{const v=lookup.get(r[0]);if(!v)return [];const duration=durationSeconds(v.contentDetails?.duration);return [{title:v.snippet?.title||'',videoId:v.id,views:Number(r[1]||0),ageDays:90,format:duration!=null&&duration<=180?'short':'long',averageViewDuration:Number(r[2]||0),averageViewPercentage:Number(r[3]||0),durationSeconds:duration,observedAt}];});}
  }catch{result.dataStatus.ownAnalytics='unavailable-or-not-authorized';}
 }catch{result.dataStatus.youtube='unavailable-or-not-authorized';}
 return result;
}

export function researchPromptEvidence(evidence){
 const trends=(evidence.trends||[]).slice(0,12).map(t=>({query:t.query,approxTraffic:t.approxTraffic,observedAt:t.observedAt,source:t.source}));
 const competitors=(evidence.competitors||[]).slice(0,8).map(v=>({title:v.title,channel:v.channel,views:v.views,ageDays:Math.round(v.ageDays*10)/10,viewsPerDay:Math.round(v.viewsPerDay),outlierMultiple:v.outlierMultiple,comparisonCount:v.comparisonCount,subscribers:v.subscribers,viewsPerSubscriber:v.viewsPerSubscriber,format:v.format,formatBasis:v.formatBasis,url:v.url}));
 const own=(evidence.ownVideos||[]).slice(0,10).map(v=>({title:v.title,views:v.views,ageDays:v.ageDays,format:v.format,averageViewDuration:v.averageViewDuration,averageViewPercentage:v.averageViewPercentage}));
 return JSON.stringify({observedAt:evidence.observedAt,dataStatus:evidence.dataStatus,googleTrendsUS:trends,competitorOutliers:competitors,ownChannelAnalytics:own,limitations:evidence.limitations});
}
