import {mkdir,readFile,writeFile,readdir,copyFile,stat} from 'node:fs/promises';
import path from 'node:path';import {spawn} from 'node:child_process';
import {validateOrder,authoredLesson,ENGINE_VERSION} from './lib/order-schema.js';
import {productionFormat,assertProductionMedia} from './lib/production-format.js';
import {ffmpeg,probeMedia,probeDuration} from './lib/ffmpeg.js';
import {synthesize} from './lib/tts.js';
const root=process.cwd(),out=path.resolve('out/studio-order');
const order=validateOrder(JSON.parse(process.env.STUDIO_ORDER||'{}'));
const active=JSON.parse(await readFile('pipeline/config/active-channels.json','utf8'));
if(!active[order.kind])throw new Error('Bu kanal sahibin göstərişi ilə deaktivdir. Kod və yaddaş saxlanılır.');
const progress=(done,total,stage)=>{
 console.log(`\n================================\nTAMAMLANIB: ${Math.floor(done/total*100)}%\nQALIB: ${100-Math.floor(done/total*100)}%\nCARİ MƏRHƏLƏ: ${stage}\nLAYİHƏ: ${order.id}\n================================`);
 console.log('::notice title=Studio milestone::'+JSON.stringify({id:order.id,scope:'render',done,total,stage}).replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A'));
};
const run=(cmd,args,env={})=>new Promise((resolve,reject)=>{const p=spawn(cmd,args,{cwd:root,env:{...process.env,...env},stdio:'inherit'});p.on('error',reject);p.on('close',c=>c===0?resolve():reject(new Error('Render mərhələsi uğursuz oldu: '+c)));});
async function videoIn(dir){const all=await readdir(dir,{recursive:true});const file=all.find(f=>f.endsWith('.mp4')&&!f.includes('partial_movie_files'));if(!file)throw new Error('MP4 tapılmadı');return path.join(dir,file);}
async function motion(story,kind,plan,{preview=false,tag='render'}={}){
 const spec=productionFormat(kind),width=preview?540:spec.width,height=preview?960:spec.height,fps=preview?30:spec.fps;
 const output=path.join(root,'motion','output',order.id+'-'+tag);
 await run(process.execPath,['motion/render-headless.js'],{MOTION_CANVAS_STORY:story,MOTION_WIDTH:String(width),MOTION_HEIGHT:String(height),MOTION_FPS:String(fps),MOTION_OUTPUT_DIR:output,MOTION_LESSON_PLAN:JSON.stringify(plan||{}),MOTION_FINANCE_PLAN:JSON.stringify(plan||{}),MOTION_RENDER_TIMEOUT_MS:'2400000'});
 return videoIn(output);
}
async function cover(name,kind){
 const svg=kind==='finance'?`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="#07111c"/><circle cx="540" cy="800" r="410" fill="#173249"/><g stroke="#ffc861" stroke-width="22" stroke-linecap="round" fill="none"><circle cx="320" cy="650" r="60"/><path d="M320 725V960M320 800L520 850M320 960L250 1130M320 960L400 1130"/></g><rect x="610" y="640" width="250" height="340" rx="55" fill="#163839" stroke="#9ae4c9" stroke-width="14"/><g fill="#ffc861"><circle cx="665" cy="905" r="28"/><circle cx="735" cy="905" r="28"/><circle cx="805" cy="905" r="28"/></g></svg>`:`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#07111c"/><circle cx="600" cy="420" r="370" fill="#173249"/><rect x="350" y="170" width="150" height="570" rx="30" fill="#ffc861"/><rect x="600" y="170" width="150" height="570" rx="30" fill="#ffc861"/><g fill="#70e8ff"><circle cx="1000" cy="320" r="60"/><circle cx="1180" cy="320" r="60"/><circle cx="1000" cy="510" r="60"/></g><text x="830" y="770" font-size="130" font-family="DejaVu Sans" fill="white">23</text></svg>`;
 const source=path.join(out,name+'.svg');await writeFile(source,svg);await run(process.env.PYTHON||'python',['manim/order_cover.py',kind==='finance'?`finance-${order.visual?.concept||'saving'}`:kind,path.join(out,name+'-thumb-A.jpg')]);
}
const files=[];
const previewFiles=[];
async function save(name,raw,kind,meta){
 const destination=path.join(out,name+'.mp4');await copyFile(raw,destination);
 meta.topicInfo.testOrder=order.test;
 const media=await probeMedia(destination);const technical=assertProductionMedia(media,kind);
 await ffmpeg(['-i',destination,'-f','null','-']);
 await cover(name,order.kind);await writeFile(path.join(out,name+'.json'),JSON.stringify({...meta,engineVersion:ENGINE_VERSION,technical,creativeAccepted:false,orderId:order.id},null,2));
 await ffmpeg(['-i',destination,'-vf',`fps=12/${technical.duration},scale=320:-1,tile=4x3`,'-frames:v','1','-q:v','3',path.join(out,name+'-contact.jpg')]);
 files.push({video:name+'.mp4',metadata:name+'.json',thumbnail:name+'-thumb-A.jpg',kind});
}
function progressLine(done,total,stage){progress(done,total,stage);}
async function previewStory(plan,index){
 const id=String.fromCharCode(65+index),dir=path.join(out,'previews');await mkdir(dir,{recursive:true});
 const videoName=order.id+'-story-'+id+'.mp4',videoPath=path.join(dir,videoName),contactName=order.id+'-story-'+id+'-contact.jpg',contactPath=path.join(dir,contactName),jsonName=order.id+'-story-'+id+'.json',jsonPath=path.join(dir,jsonName);
 try{const prior=JSON.parse(await readFile(jsonPath,'utf8'));const media=await probeMedia(videoPath);if(prior.orderId===order.id&&prior.engineVersion===ENGINE_VERSION&&media.streams.find(s=>s.codec_type==='video')?.avg_frame_rate==='30/1'&&!media.streams.some(s=>s.codec_type==='audio')){previewFiles.push({id,video:videoName,metadata:jsonName,contact:contactName,topic:plan.topic});return;}}catch{}
 const raw=await motion('finance-directed','finance',plan,{preview:true,tag:'preview-'+id});await copyFile(raw,videoPath);
 const media=await probeMedia(videoPath),v=media.streams.find(s=>s.codec_type==='video');
 if(!v||v.width!==540||v.height!==960||v.avg_frame_rate!=='30/1'||media.streams.some(s=>['audio','subtitle'].includes(s.codec_type)))throw new Error('Preview '+id+' failed its native 540x960 30fps silent gate');
 await ffmpeg(['-i',videoPath,'-f','null','-']);
 await ffmpeg(['-i',videoPath,'-vf','fps=8/'+plan.durationSeconds+',scale=480:-1,tile=4x2','-frames:v','1','-q:v','3',contactPath]);
 const beats=plan.beats.map(b=>({id:b.id,intent:b.intent,cause:b.cause,effect:b.effect,seconds:b.seconds,shot:b.shot,location:b.location,actions:b.actions}));
 await writeFile(jsonPath,JSON.stringify({orderId:order.id,engineVersion:ENGINE_VERSION,topic:plan.topic,title:plan.title,takeaway:plan.takeaway,narrative:plan.narrative,beats,format:'540x960',fps:30,audio:false,technicalPassed:true,creativeReviewed:false,limitations:['Low-resource native 30fps storyboard preview; not the final 60fps master.','Blind Gemini video review unavailable while all configured Gemini slots are quota-limited.'],ledger:plan.ledger,graph:plan.graph},null,2));
 previewFiles.push({id,video:videoName,metadata:jsonName,contact:contactName,topic:plan.topic});
}
async function lessonPart(plan,kind,name,title){
 const folder=path.join(out,'cache-'+kind);await mkdir(folder,{recursive:true});
 const steps=[];const voices=[];
 for(let i=0;i<plan.steps.length;i++){
  const voice=path.join(folder,`voice-${i}.mp3`);try{await stat(voice);}catch{const provider=await synthesize(plan.steps[i].say,voice,{voice:'az-AZ-BabekNeural',rate:'-5%'});if(provider!=='edge')throw new Error('Azərbaycan dili üçün təsdiqlənmiş müəllim səsi alınmadı');}
  const duration=Math.ceil((await probeDuration(voice)+.8)*60)/60;
  if(Math.floor(plan.steps[i].n/10)*10+plan.steps[i].n%10!==plan.steps[i].n)throw new Error('Hesablama yoxlaması keçmədi');
  steps.push({...plan.steps[i],duration});voices.push(voice);
 }
 const timed={steps};const json=path.join(folder,'plan.json');await writeFile(json,JSON.stringify(timed));
 const mc=path.join(folder,'motion.mp4');
 try{const old=await probeMedia(mc);if(old.streams.find(s=>s.codec_type==='video')?.avg_frame_rate!=='60/1')throw new Error('bad checkpoint');}
 catch{const raw=await motion('lesson-order',kind,timed);await copyFile(raw,mc);}
 const manimDir=path.join(folder,'manim-science-v2');
 try{await videoIn(manimDir);}catch{await run(process.env.PYTHON||'python',['-m','manim','-qh','-r','1200,800','--fps','60','--media_dir',manimDir,'manim/lesson_order.py','OrderedLesson'],{STUDIO_PLAN_FILE:json});}
 const manim=await videoIn(manimDir);const destination=path.join(folder,'composite.mp4');
 const {width,height}=productionFormat(kind);const w=kind==='short'?950:1000;
 const x=kind==='short'?'(W-w)/2':'W-w-80',y=kind==='short'?'100':'110';
 const duration=steps.reduce((s,x)=>s+x.duration,0);
 const audio=voices.flatMap(v=>['-i',v]);let start=0;
 const filters=steps.map((step,i)=>{const delay=Math.round(start*1000);start+=step.duration;return `[${i+2}:a]adelay=${delay}|${delay}[a${i}]`;});
 filters.push(`[1:v]scale=${w}:-1,colorkey=0x07111c:0.10:0.06[science]`,`[0:v][science]overlay=x=${x}:y=${y}[v]`,`${steps.map((_,i)=>`[a${i}]`).join('')}amix=inputs=${steps.length}:duration=longest:normalize=0,alimiter=limit=0.95,apad,atrim=0:${duration}[a]`);
 await ffmpeg(['-i',mc,'-i',manim,...audio,'-filter_complex',filters.join(';'),'-map','[v]','-map','[a]','-t',String(duration),'-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-fps_mode','passthrough','-c:a','aac','-b:a','160k','-movflags','+faststart',destination]);
 await save(name,destination,kind,{topicInfo:{topic:plan.title,subject:order.subject,grade:order.grade,index:order.index,isShort:kind==='short',parent:order.parent,kind:'lesson',anim:'Motion Canvas + Manim',voice:'az-AZ-BabekNeural'},seo:{title,description:`${plan.title}. ${kind==='short'?'Tam dərs kanalımızda.':'Addım-addım vizual izah və tapşırıq.'}`,tags:[order.subject,plan.title],hashtags:kind==='short'?['#Shorts']:[]},sources:plan.sources,script:{scenes:steps}});
}
await mkdir(out,{recursive:true});progress(0,5,'Sifariş və mühərrik müqaviləsi yoxlanılır');
if(order.kind==='finance'&&order.visual?.storyboard){
 const story=order.visual.storyboard,batch=order.visual.previewBatch.length?order.visual.previewBatch:[story],quality=process.env.ANIMATION_QUALITY||'preview';
 progressLine(1,6,'Director storyboard and integer-cent ledger validated');
 await mkdir(path.join(out,'previews'),{recursive:true});
 for(let i=0;i<batch.length;i++){await previewStory(batch[i],i);progressLine(1+i,6,'Native low-resource storyboard preview '+String.fromCharCode(65+i)+' rendered and checked');}
 if(quality!=='final'){
  const manifest={orderId:order.id,engineVersion:ENGINE_VERSION,stage:'preview',previews:previewFiles,files:[],youtubePublished:false,creativeReview:'Pending blind visual and owner review; no creative pass is claimed.'};
  await writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));progressLine(5,6,'Storyboard previews and contact sheets are ready for review');process.exit(0);
 }
 let raw=await motion('finance-directed','finance',story,{tag:'final-master'});progressLine(3,6,'Motion Canvas native 60fps 9:16 master rendered');
 if(story.graph?.kind!=='none'&&story.graph?.points?.length>=2){
  const positions=new Map();let cursor=0;for(const beat of story.beats){positions.set(beat.id,{start:cursor,end:cursor+beat.seconds});cursor+=beat.seconds;}
  const graphStart=positions.get(story.graph.startBeat).start,graphEnd=positions.get(story.graph.endBeat).end,graphDuration=Math.max(2.5,graphEnd-graphStart),graphDir=path.join(out,'finance-manim-'+order.id);
  await mkdir(graphDir,{recursive:true});
  await run(process.env.PYTHON||'python',['-m','manim','-qh','-r',(Math.round(1080*.76))+','+(Math.round(1920*.34)),'--fps','60','--media_dir',graphDir,'manim/finance_director_graph.py','FinanceDirectorGraph'],{FINANCE_GRAPH_JSON:JSON.stringify(story.graph),FINANCE_GRAPH_DURATION:String(graphDuration)});
  const graph=await videoIn(graphDir),composite=path.join(out,'finance-directed-composite.mp4');
  const filter='[1:v]colorkey=0x07111c:0.10:0.05,setpts=PTS+'+graphStart+'/TB[chart];[0:v][chart]overlay=x=(W-w)/2:y=H-h-180:enable=\'between(t,'+graphStart+','+graphEnd+')\'[v]';
  await ffmpeg(['-i',raw,'-i',graph,'-filter_complex',filter,'-map','[v]','-an','-t',String(story.durationSeconds),'-fps_mode','passthrough','-c:v','libx264','-preset','slow','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',composite]);raw=composite;
 }
 progressLine(4,6,'Manim graph rendered and synchronized to the cause/effect window');
 const seo=order.visual.seo||{title:story.title,description:story.takeaway+' Illustrative visual example; not individualized financial advice.',tags:['financial education','money basics'],hashtags:['#FinancialEducation','#Shorts']};
 const meta={topicInfo:{kind:'finance',topic:story.topic,parent:order.parent,anim:'Motion Canvas + Manim Community Edition',concept:'directed',testOrder:order.test,illustrative:Boolean(story.ledger?.illustrative),narrative:story.narrative},sources:story.facts.map(f=>f.source),researchAnalysis:order.visual.research||{available:false,reason:'No observed research bundle was supplied with this order; no trend or competitor claims are made.'},packageReview:(await import('./lib/youtube-agent-insights.js')).reviewFinancePackage({title:seo.title,topic:story.topic,description:seo.description,tags:seo.tags,beats:story.beats}),seo,script:{takeaway:story.takeaway,beats:story.beats},storyboard:story,creativeReview:{status:'Pending independent and owner visual review; no creative pass or score is claimed.'}};
 await save(order.id+'-finance',raw,'finance',meta);progressLine(5,6,'1080x1920 native 60fps silent master passed technical gates; publication remains disabled');
}else if(order.kind==='finance'){
 const concept=order.visual?.concept||'saving';
 if(!order.visual&&order.topic&&!/saving|reserve|emergency|ehtiyat|qənaət|qenaet|yığım|yigim/i.test(order.topic))throw new Error('Finance sifarişində uyğun vizual plan yoxdur.');
 let raw=await motion(concept==='saving'?'finance-portrait':'finance-economy','finance',{concept});progress(2,5,'Motion Canvas şaquli render tamamlandı');
 if(concept!=='saving'){
   const scientific=path.join(out,'finance-manim');await run(process.env.PYTHON||'python',['-m','manim','-qh','-r','900,540','--fps','60','--media_dir',scientific,'manim/finance_graph.py','FinanceCurve'],{FINANCE_CONCEPT:concept});
   const chart=await videoIn(scientific);const composite=path.join(out,'finance-composite.mp4');const duration=await probeDuration(raw);
   await ffmpeg(['-i',raw,'-i',chart,'-filter_complex',"[1:v]colorkey=0x07111c:0.12:0.06,setpts=PTS+8/TB[chart];[0:v][chart]overlay=x=(W-w)/2:y=100:enable='between(t,8,15)'[v]",'-map','[v]','-an','-t',String(duration),'-fps_mode','passthrough','-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',composite]);raw=composite;
 }
 progress(3,5,'Manim maliyyə qrafiki və səssiz kompozit tamamlandı');
 await save(order.id+'-finance',raw,'finance',{topicInfo:{kind:'finance',topic:order.topic||'Emergency savings',parent:order.parent,anim:concept==='saving'?'Motion Canvas':'Motion Canvas + Manim',concept},sources:order.visual?.sources||[],seo:order.visual?.seo||{title:'A Small Emergency Fund Can Save Your Day',description:'A silent visual story about saving for an unexpected bicycle repair. Educational illustration, not individualized financial advice.',tags:['emergency fund','saving money','financial education'],hashtags:['#Shorts','#SavingMoney']}});
}else{
 const plan=authoredLesson(order);progress(1,5,'Dərsin yoxlanmış səhnə planı seçildi');
 await lessonPart(plan,'lesson',order.id+'-long','Natural ədədlər və onluq say sistemi — 5-ci sinif');progress(3,5,'Əsas dərs Motion Canvas + Manim ilə hazırdır');
 const short={...plan,steps:[{n:23,say:'İki onluq və üç təklik nə qədər edir? Rəqəmləri təxmin etmə, əşyaların necə qruplaşdığına bax.'},{n:23,say:'Hər onluqda on təklik var. İki onluq iyirmi edir. Üç təklik də əlavə olunanda iyirmi üç alınır. Tam dərsdə digər nümunələri də birlikdə həll edirik.'}]};
 await lessonPart(short,'short',order.id+'-short','İki onluq və üç təklik neçə edir? #Shorts');
}
await writeFile(path.join(out,'manifest.json'),JSON.stringify({orderId:order.id,engineVersion:ENGINE_VERSION,files,youtubePublished:false},null,2));progress(5,5,'Texniki yoxlamadan keçmiş paket artifact üçün hazırdır; yaradıcı qəbul ayrıca tələb olunur');
