import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {ffmpeg,probeMedia} from './lib/ffmpeg.js';
import {blindVisualReview,compareStoryboards} from './lib/director-review.js';

const root=process.cwd(),dir=path.resolve('out/stick-figure-order');
const order=JSON.parse(await readFile(path.join(dir,'order.json'),'utf8'));
const video=path.join(dir,'finance-story.mp4');
const media=await probeMedia(video),v=media.streams.find(s=>s.codec_type==='video');
if(!v)throw new Error('Rendered film has no video stream.');
const fps=v.avg_frame_rate||v.r_frame_rate;
if(v.width!==1080||v.height!==1920||fps!=='60/1')throw new Error(`Invalid final media format: ${v.width}x${v.height} @ ${fps}.`);
const duration=Number(media.format?.duration||0);
if(Math.abs(duration-order.durationSeconds)>.12)throw new Error(`Rendered length ${duration}s disagrees with storyboard ${order.durationSeconds}s.`);
if(media.streams.some(s=>['audio','subtitle'].includes(s.codec_type)))throw new Error('Finance internal master must contain no audio or subtitle stream.');
await ffmpeg(['-i',video,'-f','null','-']);
const contactSheet=path.join(dir,'contact-sheet.jpg');
await ffmpeg(['-i',video,'-vf','fps=1/3,scale=270:480,tile=4x3','-frames:v','1','-q:v','3',contactSheet]);
const blind=await blindVisualReview([{id:'A',path:contactSheet}]);
const creative=await compareStoryboards(blind,[order.storyboard]);
const metadata={
 orderId:order.id,engineVersion:`stick-figure-shorts-remotion-${order.upstreamCommit.slice(0,7)}`,
 upstreamCommit:order.upstreamCommit,licenseStatus:order.licenseStatus,
 topic:order.topic,title:order.title,takeaway:order.takeaway,durationSeconds:duration,
 resolution:`${v.width}x${v.height}`,fps:60,audio:false,subtitles:false,
 storyboard:order.storyboard,seo:order.seo,packageReview:order.packageReview,audienceResearch:order.audienceResearch,observedYouTubeResearch:order.observedYouTubeResearch,
 creativeReview:{status:creative.passed?'blind-visual-gate-passed':'blind-visual-gate-failed',blind:creative.blind,comparison:creative.compared,ownerReviewRequired:true},
 technicalReview:{passed:true,container:'mp4',resolution:`${v.width}x${v.height}`,fps:60,durationSeconds:duration,audioStreams:0,subtitleStreams:0}
};
await writeFile(path.join(dir,'finance-story.json'),JSON.stringify(metadata,null,2));
const manifest={orderId:order.id,engineVersion:metadata.engineVersion,stage:creative.passed?'internal-only':'quality-rejected',files:[{kind:'finance',video:'finance-story.mp4',metadata:'finance-story.json',thumbnail:null}],licenseStatus:order.licenseStatus};
await writeFile(path.join(dir,'manifest.json'),JSON.stringify(manifest,null,2));
console.log(`Verified internal silent master: ${v.width}x${v.height}, ${fps} fps, ${duration.toFixed(3)}s, 0 audio/subtitle tracks.`);
console.log(`::notice title=Studio milestone::${JSON.stringify({id:order.id,scope:'render',done:4,total:5,stage:creative.passed?'Blind visual-comprehension gate passed':'Blind visual-comprehension gate failed'})}`);
if(!creative.passed)throw new Error('Blind visual-comprehension gate rejected the rendered film. The video is not sent to Telegram.');
