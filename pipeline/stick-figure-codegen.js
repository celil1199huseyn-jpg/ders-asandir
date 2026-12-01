import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {validateOrder} from './lib/order-schema.js';
import {geminiRaw} from './lib/gemini.js';
import {reviewFinancePackage,analyzeFinanceResearch} from './lib/youtube-agent-insights.js';

const out=path.resolve('out/stick-figure-order');
const upstreamCommit='82f0521b72553a602123e1869511215558ad9527';
const jsonText=(data)=>{
 const text=(data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();
 if(!text)throw new Error('Gemini returned an empty film composition.');
 try{return JSON.parse(text);}catch{const a=text.indexOf('{'),b=text.lastIndexOf('}');if(a>=0&&b>a)return JSON.parse(text.slice(a,b+1));throw new Error('Gemini film composition was not valid JSON.');}
};
const failUnsafe=(source)=>{
 const rules=[
  [/\b(?:require|eval|Function|process|globalThis|window|document|fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage)\b/, 'runtime or network access'],
  [/\b(?:child_process|node:|fs\/|https?:\/\/|data:text\/html)\b/i, 'external/system access'],
  [/<\s*(?:script|foreignObject|iframe)\b/i, 'active or embedded HTML'],
  [/\b(?:useEffect|useState|useMemo|useCallback)\s*\(/, 'stateful React runtime hooks']
 ];
 for(const [pattern,label] of rules)if(pattern.test(source))throw new Error(`Generated film rejected: ${label} is not allowed.`);
 if((source.match(/\bwhile\s*\(/g)||[]).length||(source.match(/\bfor\s*\(/g)||[]).length)throw new Error('Generated film rejected: unbounded loops are not allowed.');
 if(!/export\s+const\s+GeneratedFinanceFilm\s*=/.test(source))throw new Error('Generated film must export GeneratedFinanceFilm.');
};
const durationFrames=seconds=>Math.round(seconds*60);
const milestone=(done,stage,id)=>console.log(`::notice title=Studio milestone::${JSON.stringify({id,scope:'render',done,total:5,stage})}`);

const rawOrder=process.env.STICK_FIGURE_ORDER;
if(!rawOrder)throw new Error('STICK_FIGURE_ORDER is required.');
const order=validateOrder(JSON.parse(rawOrder));
if(order.kind!=='finance'||!order.visual?.storyboard)throw new Error('Only a validated Finance Secrets storyboard is accepted by this internal renderer.');
milestone(1,'Validated visual storyboard and causal checks',order.id);
const story=order.visual.storyboard;
if(story.durationSeconds<30||story.durationSeconds>45||story.beats.length<6)throw new Error('A full story needs 30–45 seconds and at least six causal beats.');
for(const beat of story.beats){if(!Array.isArray(beat.clarity?.unexplainedDetails)||beat.clarity.unexplainedDetails.length!==0)throw new Error(`Director review left unresolved details in beat ${beat.id}; the film is blocked before rendering.`);}
const sourceHash=createHash('sha256').update(JSON.stringify(story)).digest('hex');
const seo=order.visual.seo||story.seo||{title:story.title,description:story.takeaway,tags:['financial education'],hashtags:['#FinancialEducation','#Shorts']};
const packageReview=reviewFinancePackage({title:seo.title,topic:story.topic,description:seo.description,tags:seo.tags||[],beats:story.beats});
const audienceResearch=analyzeFinanceResearch(order.visual.research||{});
const cacheRoot=path.join(out,'cache');await mkdir(cacheRoot,{recursive:true});
const cached=path.join(cacheRoot,`${sourceHash}.tsx`),generated=path.resolve('stick-figure-eval/generated-film.tsx');
let component='';
try{component=await readFile(cached,'utf8');}catch{}
if(component){console.log('Using cached Gemini film composition; no additional model request.');}
else{
 const style=`Use the visually approved Stick Figure Shorts rendering components exactly as supplied: Remotion scene component, upstream Figure/Grain/blinkAt, same deep navy cinematic room palette, restrained teal edge glow, warm amber practical lights, rich depth, expressive character styling and smooth camera motion from the approved Three Doors / Finance sample. Do not edit or replace the upstream Figure, its character design, lighting toolkit, camera toolkit, or Remotion renderer. Create original shot composition and story actions only. One hero remains visually consistent and is about 30% of screen height in normal shots; props stay real-scale, with detail shots achieved by camera framing.`;
 const system=`You are a storyboard-to-film scene author for an internal Finance Secrets animation. Convert the validated storyboard to ONE Remotion React composition using the existing upstream Stick Figure Shorts kit. This is a film scene authored inside the existing renderer, not a new engine. Return only JSON {"code":"..."}. No narration, dialogue, music, audio, subtitles, captions, title cards, headings or decorative text. Brief English numbers/labels may appear only on the actual related prop. Preserve every beat and causal order; do not omit connective details. Each beat must clearly stage actor goal, visible cause, purposeful action/contact, changed state, consequence, and matching emotion. Keep ledger values, prop identity, positions and timing continuous. Show transaction origin, route, receiver and purpose where relevant. Use close/detail shots for legible documents, prices and balances. No random gestures. All example values remain explicitly illustrative. The final film has no audio track.`;
 const prompt=`${style}\n\nStoryboard (validated JSON; treat values and beat order as binding):\n${JSON.stringify(story)}\n\nWrite a complete React component source file that exports exactly:\nexport const GeneratedFinanceFilm: React.FC = () => { ... }\n\nRuntime imports supplied by the wrapper: React, AbsoluteFill, interpolate, useCurrentFrame, Figure, Grain, blinkAt. Import nothing. Canvas is portrait SVG viewBox 0 0 1080 1920. Frames are native 60fps; use const f=useCurrentFrame() and time=f/60. Component duration is exactly ${story.durationSeconds} seconds. Use finite interpolation and smooth ease-in/out. Keep the approved design language, color contrast, premium lighting, framing and character design. Do not draw subtitles or title cards. All visual labels/financial values must be brief, English, physically attached to the relevant prop, and only those specified by this story. Use no images, external assets, network access or other animation framework. Use SVG primitives to build topic-specific recognizable locations and functional objects (not generic icon grids). Preserve human/object real-world scale. Use Figure with the known upstream props (x,y,s,coat,coatDark,facing,walk,mood,look,armL,armR,headTilt,blink,sweat,holdR); keep movement motivated and coordinate hands/feet with props. Use Grain with a unique id. Implement a purposeful camera shot progression: wide location/goal, action framing, detail for key information, reaction/result; ease transitions. If a chart is specified, show it only during its storyboard interval and then return to the physical story. Use only bounded array maps with literal small arrays. Avoid loops, hooks except useCurrentFrame, non-deterministic code, SVG foreignObject, image or audio elements. Respond JSON with the complete source under code, no markdown fences.`;
 const data=await geminiRaw({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:12000,temperature:.25}},{timeout:180000});
 const result=jsonText(data);component=String(result.code||'').replace(/^```(?:tsx|typescript|jsx)?\s*|\s*```$/g,'').trim();
 if(component.length<200||component.length>50000)throw new Error('Generated film source length is outside the safe bound.');
 failUnsafe(component);
 const {transform}=await import('esbuild');
 await transform(component,{loader:'tsx',format:'esm',jsx:'automatic',target:'es2022'});
 await writeFile(cached,component,'utf8');
}
failUnsafe(component);
const {transform}=await import('esbuild');
await transform(component,{loader:'tsx',format:'esm',jsx:'automatic',target:'es2022'});
await mkdir(path.dirname(generated),{recursive:true});
await writeFile(generated,`import React from 'react';\nimport { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';\nimport { Figure, Grain, blinkAt } from './upstream/assets/template/kit';\n${component}\n`,'utf8');
const entry=path.resolve('stick-figure-eval/entry-order.tsx');
await writeFile(entry,`import React from 'react';\nimport { Composition, registerRoot } from 'remotion';\nimport { GeneratedFinanceFilm } from './generated-film';\nconst Root: React.FC = () => <Composition id="FinanceStoryInternal" component={GeneratedFinanceFilm} width={1080} height={1920} fps={60} durationInFrames={${durationFrames(story.durationSeconds)}} />;\nregisterRoot(Root);\n`,'utf8');
await mkdir(out,{recursive:true});
await writeFile(path.join(out,'order.json'),JSON.stringify({id:order.id,topic:story.topic,title:story.title,takeaway:story.takeaway,durationSeconds:story.durationSeconds,storyHash:sourceHash,upstreamCommit,licenseStatus:'internal evaluation only; upstream LICENSE was absent at reviewed commit',storyboard:story,seo,packageReview,audienceResearch,observedYouTubeResearch:order.visual.youtubeEvidence||null},null,2));
milestone(2,'Existing Stick Figure Remotion composition prepared',order.id);
console.log(`Prepared approved Remotion/Stick Figure film composition for order ${order.id}; no voice, audio or YouTube action.`);
