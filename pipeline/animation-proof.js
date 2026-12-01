import {mkdir, readdir, stat, copyFile, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ffmpeg, probeMedia} from './lib/ffmpeg.js';
import {productionFormat,assertProductionMedia} from './lib/production-format.js';
import {synthesize} from './lib/tts.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.resolve(process.env.ANIMATION_OUT_DIR||'out/animation-proof');
const width=Number(process.env.ANIMATION_WIDTH||1920), height=Number(process.env.ANIMATION_HEIGHT||1080);
const quality=process.env.ANIMATION_QUALITY||'preview';
const fps=60;
const progress=(pct,stage,success,remaining)=>console.log(`\n================================\nTAMAMLANIB: ${pct}%\nQALIB: ${100-pct}%\nCARİ MƏRHƏLƏ: ${stage}\nUĞURLU TESTLƏR: ${success}\nQALAN TAPŞIRIQLAR: ${remaining}\n================================\n`);
const run=(cmd,args,options={})=>new Promise((resolve,reject)=>{
  const p=spawn(cmd,args,{cwd:root,stdio:'inherit',...options});
  p.on('error',reject); p.on('close',code=>code===0?resolve():reject(new Error(`${cmd} exited with ${code}`)));
});
async function videos(dir){
  const found=[];
  async function walk(d){ for(const e of await readdir(d,{withFileTypes:true})){const f=path.join(d,e.name); if(e.isDirectory()) await walk(f); else if(/\.mp4$/i.test(e.name)) found.push(f);} }
  await walk(dir); return found;
}
async function renderMotion(story,format){
  const {width,height}=format;
  const motionRoot=path.join(root,'motion');
  await rm(path.join(motionRoot,'output'),{recursive:true,force:true});
  await run(process.execPath,[path.join(motionRoot,'render-headless.js')],{cwd:motionRoot,env:{...process.env,MOTION_CANVAS_STORY:story,MOTION_WIDTH:String(width),MOTION_HEIGHT:String(height),MOTION_FPS:String(fps)}});
  const files=await videos(path.join(motionRoot,'output'));
  if(!files.length) throw new Error(`Motion Canvas did not render ${story}`);
  const media=await probeMedia(files[0]);
  const stream=media.streams?.find(s=>s.codec_type==='video');
  if(!stream||stream.avg_frame_rate!==`${fps}/1`) throw new Error(`${story}: expected native ${fps} fps, got ${stream?.avg_frame_rate}`);
  return files[0];
}
async function makeFinance(){
  const format=productionFormat('finance');
  const raw=await renderMotion('finance-portrait',format);
  const destination=path.join(out,'finance-secrets-silent-visual-proof.mp4');
  await copyFile(raw,destination);
  const m=await probeMedia(destination); const v=m.streams.find(s=>s.codec_type==='video');
  if(m.streams.some(s=>s.codec_type==='audio')) throw new Error('Finance silent proof unexpectedly contains an audio stream');
  if(v.width!==format.width||v.height!==format.height) throw new Error(`Finance size mismatch ${v.width}x${v.height}`);
  return destination;
}
async function makeLesson(kind='lesson'){
  const {width,height}=productionFormat(kind);
  const motion=await renderMotion('physics-proof',productionFormat(kind));
  const manimDir=path.join(out,`manim-${kind}`); await mkdir(manimDir,{recursive:true});
  const qualityFlag=quality==='final'?'-qh':'-qm';
  await run(process.env.PYTHON||'python',['-m','manim',qualityFlag,'-r',`${width},${height}`,'--fps',String(fps),'--disable_caching','--media_dir',manimDir,'manim/action_reaction.py','ActionReaction']);
  const parts=await videos(manimDir); if(!parts.length) throw new Error('Manim did not render its force visualization');
  const silent=path.join(out,`ders-asandir-${kind}-silent.mp4`);
  const manimScale=Math.round(width*(kind==='short'?.85:.5));
  const m=await probeMedia(motion); const rawVideo=m.streams.find(s=>s.codec_type==='video');
  const duration=Number(rawVideo.duration||m.format.duration);
  await ffmpeg(['-i',motion,'-i',parts[0],'-filter_complex',
    `[1:v]scale=${manimScale}:-1,colorkey=0x07111c:0.12:0.08,format=rgba,colorchannelmixer=aa=0.96[law];`+
    `[0:v][law]overlay=x=(W-w)/2:y=24:enable='between(t,2.0,7.6)'[v]`,
    '-map','[v]','-an','-t',String(duration),'-fps_mode','passthrough','-c:v','libx264','-preset',quality==='final'?'slow':'medium','-crf',quality==='final'?'15':'18','-pix_fmt','yuv420p','-movflags','+faststart',silent]);
  let final=silent;
  if(process.env.ANIMATION_TTS==='edge'){
    const lines=[
      {text: "Divara itələdikdə, sən də əlinlə divara qüvvə verirsən.", start: 0.25},
      {text: "Divar da sənə eyni böyüklükdə, əks istiqamətdə qüvvə verir. Taxta geri sürüşür.", start: 4.85},
    ];
    const inputs=[];
    for(let i=0;i<lines.length;i++){const file=path.join(out,`physics-teacher-${i+1}.mp3`); const provider=await synthesize(lines[i].text,file,{voice:'az-AZ-BabekNeural',rate:'-6%'}); inputs.push({file,start:lines[i].start}); console.log(`Teacher speech ${i+1}/${lines.length}: ${provider}`);}
    final=path.join(out,`ders-asandir-${kind}-proof.mp4`);
    const args=['-i',silent,...inputs.flatMap(x=>['-i',x.file])];
    const filters=inputs.map((x,i)=>`[${i+1}:a]adelay=${Math.round(x.start*1000)}|${Math.round(x.start*1000)},volume=1[voice${i}]`);
    filters.push(`${inputs.map((_,i)=>`[voice${i}]`).join('')}amix=inputs=${inputs.length}:duration=longest:normalize=0,alimiter=limit=0.94,apad,atrim=0:${duration}[aout]`);
    args.push('-filter_complex',filters.join(';'),'-map','0:v','-map','[aout]','-c:v','copy','-c:a','aac','-b:a','160k','-t',String(duration),'-movflags','+faststart',final);
    await ffmpeg(args); await rm(silent,{force:true});
  }
  const media=await probeMedia(final); const v=media.streams.find(s=>s.codec_type==='video'); const a=media.streams.find(s=>s.codec_type==='audio');
  if(!v||v.width!==width||v.height!==height||v.avg_frame_rate!==`${fps}/1`) throw new Error(`Lesson video technical gate failed ${v?.width}x${v?.height}@${v?.avg_frame_rate}`);
  if(process.env.ANIMATION_TTS==='edge'&&(!a||Math.abs(Number(a.duration)-duration)>.08)) throw new Error(`Lesson narration track mismatch (${a?.duration}s audio vs ${duration}s picture)`);
  await ffmpeg(['-i',final,'-f','null','-']);
  const sheet=path.join(out,`ders-asandir-${kind}-contact-sheet.jpg`);
  await ffmpeg(['-i',final,'-vf','fps=1/2,scale=480:-1,tile=4x3','-frames:v','1','-q:v','3',sheet]);
  return final;
}

async function main(){
  await mkdir(out,{recursive:true});
  const isPreview=quality!=='final';
  progress(8,isPreview?`ilkin animasiya sınağı ${width}x${height}@60`:`yüksək keyfiyyətli cloud render ${width}x${height}@60`,'storyboard və rig hazırlanıb','hər iki videonun yaradılması və hərəkət QA-sı');
  const finance=await makeFinance();
  progress(36,'Finance səssiz vizual hekayə render edildi','Finance MP4 native 60 fps; audio stream yoxdur','Manim kompoziti, dərs TTS, hərəkət və hekayə QA-sı');
  const lesson=await makeLesson();
  const short=await makeLesson('short');
  if(quality==='final') {
    assertProductionMedia(await probeMedia(finance),'finance');
    assertProductionMedia(await probeMedia(lesson),'lesson');
    assertProductionMedia(await probeMedia(short),'short');
  }
  progress(72,'Motion Canvas + Manim dərs səhnəsi render edildi','finance mute + lesson native 60 fps; video/audio ölçüləri yoxlanır','faktiki kadr kontakt vərəqi və yaradıcı review');
  const sheet=path.join(out,'finance-story-contact-sheet.jpg');
  await ffmpeg(['-i',finance,'-vf','fps=1/2,scale=480:-1,tile=4x3','-frames:v','1','-q:v','3',sheet]);
  const report={quality,width,height,fps,nativeNoInterpolation:true,finance,lesson,short,financeContactSheet:sheet,lessonContactSheet:path.join(out,'ders-asandir-lesson-contact-sheet.jpg'),youtubePublished:false,geminiCalls:0};
  await writeFile(path.join(out,'animation-proof-report.json'),JSON.stringify(report,null,2));
  progress(90,'render tamam; yaradıcı QA üçün kadrlar hazırdır','iki native 60 fps video; finance səssiz; dərs TTS track-duration gate','storyboard ilə hərəkət ardıcıllığının vizual qiymətləndirilməsi');
  console.log(`FINANCE_PROOF_MP4=${finance}\nLESSON_PROOF_MP4=${lesson}\nANIMATION_CONTACT_SHEET=${sheet}`);
}
main().catch(e=>{console.error(`[animation-proof] ${e.stack||e}`);process.exit(1);});
