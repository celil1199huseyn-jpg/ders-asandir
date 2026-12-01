import test from 'node:test';
import assert from 'node:assert/strict';
import {propPixels,shotZoom,WORLD_PIXELS_PER_METER} from '../lib/finance-physical-world.js';
import {validateFinanceStoryboard} from '../lib/finance-story-schema.js';
import {analyzeCompetitorOutliers,analyzeFinanceResearch,parseRetentionCsv} from '../lib/youtube-agent-insights.js';
import fs from 'node:fs';

function story(props){return {version:2,topic:'A person checks a suspicious transfer',title:'Pause Before Sending',takeaway:'Verify an unexpected payment before approving it.',durationSeconds:8,narrative:{actorGoal:'check a request',problem:'an unknown request arrives',cause:'the person pauses and verifies it',change:'the request is canceled',result:'the balance stays the same',finalImage:'the person sets down the phone beside an unchanged wallet'},facts:[],locations:[{id:'home',kind:'home',label:'HOME'}],actors:[{id:'hero',x:-.2,y:.78,height:.3,emotion:'worried'}],props,beats:[{id:'notice',location:'home',seconds:2,shot:'wide',focus:'hero',intent:'A request arrives.',cause:'The phone lights beside the wallet.',effect:'The person looks at the phone.',actions:[{actor:'hero',verb:'look',target:'phone'}]},{id:'inspect',location:'home',seconds:2,shot:'detail',focus:'phone',intent:'The person checks the request.',cause:'The unknown sender needs verification.',effect:'The person pauses before acting.',actions:[{actor:'hero',verb:'take',target:'phone'}]},{id:'cancel',location:'home',seconds:2,shot:'close',focus:'phone',intent:'The person cancels the request.',cause:'The sender remains unknown.',effect:'No money is sent.',actions:[{actor:'hero',verb:'press',target:'phone'},{actor:'hero',verb:'react',emotion:'relieved'}]},{id:'result',location:'home',seconds:2,shot:'medium',focus:'hero',intent:'The person confirms safety.',cause:'The transfer was canceled.',effect:'The wallet balance is unchanged.',actions:[{actor:'hero',verb:'inspect',target:'wallet'}]}],simulation:{currency:'USD',accounts:[{id:'cash',cents:80000}],events:[]},graph:{kind:'none',points:[]}};}

test('world catalog keeps a phone near 16 cm and makes detail framing camera-only',()=>{
 const phone=propPixels('phone');assert.ok(phone.height>28&&phone.height<32);assert.ok(phone.height/(1080*.3)<.1);assert.ok(shotZoom('detail',phone.width,phone.height)>10);assert.equal(WORLD_PIXELS_PER_METER,1080*.3/1.75);
});
test('known props receive catalog dimensions and custom props need explicit real-world size',()=>{
 const p=[{id:'phone',kind:'phone',x:.1,y:.7},{id:'wallet',kind:'wallet',x:-.2,y:.7}];const v=validateFinanceStoryboard(story(p),{preview:true});assert.equal(v.props[0].sizeMeters.heightM,.16);assert.equal(v.qa.propScaleAudit.phone.screenHeightPx,30);assert.throws(()=>validateFinanceStoryboard(story([{id:'phone',kind:'phone',x:.1,y:.7},{id:'table',kind:'custom',x:-.2,y:.7}]),{preview:true}),/sizeMeters/);
});
test('three distinct director story fixtures still validate under the shared physical world',()=>{
 const fixtures=JSON.parse(fs.readFileSync(new URL('../fixtures/finance-director-samples.json',import.meta.url),'utf8')).plans;
 assert.equal(fixtures.length,3);const topics=new Set();for(const item of fixtures){const checked=validateFinanceStoryboard(item,{preview:true});topics.add(checked.topic);assert.ok(Object.values(checked.qa.propScaleAudit).every(p=>p.screenHeightPx>0));}assert.equal(topics.size,3);
});
test('competitor outlier ranking normalizes by channel and format and requires four samples',()=>{
 const rows=[100,120,110,900].map((views,i)=>({title:'t'+i,channel:'A',views,ageDays:1,format:'short'}));const ranked=analyzeCompetitorOutliers(rows);assert.equal(ranked[0].outlierMultiple,7.83);assert.equal(analyzeCompetitorOutliers(rows.slice(0,3))[0].status,'insufficient-comparison-sample');
});
test('unavailable competitor retention is never inferred; provided CSV alone enables cliff review',()=>{
 const a=analyzeFinanceResearch({competitors:[],ownVideos:[],trends:[]});assert.equal(a.retention.available,false);assert.ok(a.limitations.some(x=>x.includes('never inferred')));const r=parseRetentionCsv('time,retention\n0,100\n10,95\n20,70\n30,68');assert.equal(r.available,true);assert.equal(r.cliffs[0].atSeconds,20);
});
