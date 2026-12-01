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
async function motion(story,kind,plan){
 const {width,height}=productionFormat(kind);
 await run(process.execPath,['motion/render-headless.js'],{MOTION_CANVAS_STORY:story,MOTION_WIDTH:String(width),MOTION_HEIGHT:String(height),MOTION_FPS:'60',MOTION_LESSON_PLAN:JSON.stringify(plan||{}),MOTION_FINANCE_PLAN:JSON.stringify(plan||{}),MOTION_RENDER_TIMEOUT_MS:'2400000'});
 return videoIn(path.join(root,'motion/output'));
}
async function cover(name,kind){
 const svg=kind==='finance'?`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="#07111c"/><circle cx="540" cy="800" r="410" fill="#173249"/><g stroke="#ffc861" stroke-width="22" stroke-linecap="round" fill="none"><circle cx="320" cy="650" r="60"/><path d="M320 725V960M320 800L520 850M320 960L250 1130M320 960L400 1130"/></g><rect x="610" y="640" width="250" height="340" rx="55" fill="#163839" stroke="#9ae4c9" stroke-width="14"/><g fill="#ffc861"><circle cx="665" cy="905" r="28"/><circle cx="735" cy="905" r="28"/><circle cx="805" cy="905" r="28"/></g></svg>`:`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#07111c"/><circle cx="600" cy="420" r="370" fill="#173249"/><rect x="350" y="170" width="150" height="570" rx="30" fill="#ffc861"/><rect x="600" y="170" width="150" height="570" rx="30" fill="#ffc861"/><g fill="#70e8ff"><circle cx="1000" cy="320" r="60"/><circle cx="1180" cy="320" r="60"/><circle cx="1000" cy="510" r="60"/></g><text x="830" y="770" font-size="130" font-family="DejaVu Sans" fill="white">23</text></svg>`;
 const source=path.join(out,name+'.svg');await writeFile(source,svg);await run(process.env.PYTHON||'python',['manim/order_cover.py',kind==='finance'?`finance-${order.visual?.concept||'saving'}`:kind,path.join(out,name+'-thumb-A.jpg')]);
}
const files=[];
async function save(name,raw,kind,meta){
 const destination=path.join(out,name+'.mp4');await copyFile(raw,destination);
 meta.topicInfo.testOrder=order.test;
 const media=await probeMedia(destination);const technical=assertProductionMedia(media,kind);
 await ffmpeg(['-i',destination,'-f','null','-']);
 await cover(name,order.kind);await writeFile(path.join(out,name+'.json'),JSON.stringify({...meta,engineVersion:ENGINE_VERSION,technical,creativeAccepted:false,orderId:order.id},null,2));
 await ffmpeg(['-i',destination,'-vf',`fps=12/${technical.duration},scale=320:-1,tile=4x3`,'-frames:v','1','-q:v','3',path.join(out,name+'-contact.jpg')]);
 files.push({video:name+'.mp4',metadata:name+'.json',thumbnail:name+'-thumb-A.jpg',kind});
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
if(order.kind==='finance'){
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
