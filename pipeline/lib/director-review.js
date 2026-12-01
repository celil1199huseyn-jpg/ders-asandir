import {readFile} from 'node:fs/promises';
import {geminiRaw} from './gemini.js';

function parseJson(data){const raw=(data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();try{return JSON.parse(raw);}catch{const a=raw.indexOf('{'),b=raw.lastIndexOf('}');if(a>=0&&b>a)return JSON.parse(raw.slice(a,b+1));throw new Error('Visual review JSON is invalid');}}
async function ask(prompt,files=[]){const parts=[{text:prompt}];for(const file of files){parts.push({text:`CLIP ${file.id}: eight frames, in time order.`});parts.push({inline_data:{mime_type:'image/jpeg',data:(await readFile(file.path)).toString('base64')}});}const data=await geminiRaw({contents:[{role:'user',parts}],generationConfig:{responseMimeType:'application/json',temperature:.1,maxOutputTokens:2048}},{timeout:120000});return parseJson(data);}

/** First pass is genuinely blind: it receives only unlabelled contact sheets. */
export async function blindVisualReview(contacts){
 const result=await ask(`You are a blind visual-comprehension reviewer. You are given only silent storyboard contact sheets, with no topic, title, script, or intended lesson. For each clip infer who is trying to do what, what event changes the situation, why it changes, and the final result. Report visible object-contact or body-motion problems, text dependence, and confidence. Do not guess details that are not visible. Return JSON {"clips":[{"id":"A","topicGuess":"...","actorGoal":"...","event":"...","cause":"...","change":"...","result":"...","understoodWithoutSoundOrReading":true,"comprehension":0,"naturalMotion":0,"objectContact":0,"cameraClarity":0,"confusions":[]}]} with comprehension 0-100 and other scores 1-5.`,contacts);
 if(!Array.isArray(result.clips)||result.clips.length!==contacts.length)throw new Error('Blind visual reviewer did not return one report per clip');return result;
}
export async function compareStoryboards(blind,plans){
 const targets=plans.map((p,i)=>({id:String.fromCharCode(65+i),takeaway:p.takeaway,topic:p.topic}));
 const compared=await ask(`Compare these already-recorded blind descriptions against the director's intended takeaways. Score actual match, cause-effect clarity and ambiguity. Return JSON {"clips":[{"id":"A","storyMatch":0,"causeEffect":0,"misunderstandings":[],"pass":false}]}. Pass only if the blind report captures the core action and outcome, storyMatch >= 85, causeEffect >= 85, understoodWithoutSoundOrReading=true, comprehension >= 85, and there is no blocking confusion.\nBlind descriptions: ${JSON.stringify(blind.clips)}\nIntended takeaways: ${JSON.stringify(targets)}`);
 if(!Array.isArray(compared.clips)||compared.clips.length!==plans.length)throw new Error('Story comparison did not return one result per clip');
 return {blind,compared,passed:compared.clips.every(x=>x.pass===true&&Number(x.storyMatch)>=85&&Number(x.causeEffect)>=85)};
}
export async function reviseStoryboard(plan,review){
 const result=await ask(`Revise this declarative storyboard only where blind review found a specific comprehension, action, object-contact, or camera failure. Preserve the neon visual identity and correct elements. Do not add subtitles or narration. Return exactly {"storyboard":<complete version-2 storyboard>}.\nStoryboard: ${JSON.stringify(plan)}\nBlind review: ${JSON.stringify(review)}`);
 if(!result.storyboard)throw new Error('Storyboard revision is missing');return result.storyboard;
}
