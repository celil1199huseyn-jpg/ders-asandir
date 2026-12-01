export const SUBJECTS=['Riyaziyyat','Fizika','Kimya'];
export function normalize(text){return String(text||'').toLocaleLowerCase('az').replace(/ı/g,'i').replace(/ə/g,'e').normalize('NFKD').replace(/[\u0300-\u036f]/g,'');}
export function validateIntent(x){
  if(!x||!['finance','lesson','revise','schedule','publish','status','stop','clarify'].includes(x.action))throw new Error('Unsupported intent');
  const out={action:x.action};
  if(x.subjects!==undefined){if(!Array.isArray(x.subjects)||!x.subjects.length||x.subjects.some(s=>!SUBJECTS.includes(s)))throw new Error('Invalid subject');out.subjects=[...new Set(x.subjects)];}
  for(const [key,min,max] of [['grade',1,12],['lesson',1,10000]])if(x[key]!=null){if(!Number.isInteger(x[key])||x[key]<min||x[key]>max)throw new Error('Invalid '+key);out[key]=x[key];}
  for(const key of ['topic','feedback','time','question'])if(x[key]!=null){if(typeof x[key]!=='string'||x[key].length>1500)throw new Error('Invalid '+key);out[key]=x[key];}
  if(x.level!=null){if(!['beginner','intermediate','high','advanced'].includes(x.level))throw new Error('Invalid level');out.level=x.level;}
  if(out.action==='lesson'&&!out.subjects)throw new Error('Lesson requires subjects');
  return out;
}
export function localIntent(text,context={}){
 const t=normalize(text).trim();
 if(/^(status|veziyyet)$/.test(t))return {action:'status'};
 if(/^(dayan|dayandir|stop)$/.test(t))return {action:'stop'};
 if(/(her uc|hamisina).*(fenn|ders)|her uc fenne/.test(t))return {action:'lesson',subjects:SUBJECTS};
 const subjects=SUBJECTS.filter(s=>t.includes(normalize(s)));
 if(subjects.length){const grade=t.match(/(\d{1,2})[- ]*(?:ci|cu)?\s*sinif/);const lesson=t.match(/ders\s*(\d+)|(\d+)[- ]*(?:ci|cu)?\s*ders/);return validateIntent({action:'lesson',subjects,...(grade?{grade:Number(grade[1])}:{}),...(lesson?{lesson:Number(lesson[1]||lesson[2])}:{})});}
 if(/(inflyasiya|maliyye|finance|pul|qenaet|borc)/.test(t)&&/(hazirla|video|movzu)/.test(t))return {action:'finance',topic:String(text).slice(0,200)};
 if(/^(basla|baslat|movzu tap|arasdir,? movzu tap,? vizuallasdir)[.!]?$/.test(t))return {action:'finance'};
 if(/^(novbeti dersi hazirla)[.!]?$/.test(t)&&context.subject)return {action:'lesson',subjects:[context.subject]};
 return null;
}
export function parseBakuTime(text,now=new Date()){
 const t=normalize(text),m=t.match(/(?:saat\s*)?(\d{1,2}):(\d{2})/);
 if(!m||+m[1]>23||+m[2]>59)throw new Error('Saatı HH:MM formatında yazın.');
 const local=new Date(now.getTime()+4*3600000);
 let stamp=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),local.getUTCDate(),+m[1]-4,+m[2]);
 if(t.includes('sabah'))stamp+=86400000;
 else if(stamp<=now.getTime())stamp+=86400000;
 return new Date(stamp).toISOString();
}
export async function resolveIntent(text,context,env){
 const quick=localIntent(text,context);if(quick)return quick;
 const slots=['GEMINI_API_KEY','GEMINI_API_KEY_2','GEMINI_API_KEY_3'].filter(k=>env[k]);
 if(!slots.length)return {action:'clarify',question:'Hansı kanal və ya fənn üçün video istəyirsiniz?'};
 const res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+(env.GEMINI_INTENT_MODEL||'gemini-flash-lite-latest')+':generateContent',{
 method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env[slots[0]]},body:JSON.stringify({systemInstruction:{parts:[{text:'Interpret Azerbaijani owner requests including spelling mistakes. Return JSON only: action finance|lesson|revise|schedule|publish|status|stop|clarify; optional subjects array of Riyaziyyat,Fizika,Kimya; grade integer1..12; lesson positive integer; level beginner|intermediate|high|advanced; topic; feedback; time; question. Preserve context. The Azerbaijani verb hazirla means CREATE, never publish. Only explicit paylas/yayimla authorizes publish. Never return executable code or shell commands. Use clarify only for essential missing data.'}]},contents:[{role:'user',parts:[{text:JSON.stringify({text,context})}]}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:512,temperature:0}}),signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw new Error('Niyyət xidməti müvəqqəti əlçatan deyil ('+res.status+').');
 const data=await res.json();const intent=validateIntent(JSON.parse(data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'{}'));
 if(intent.action==='publish'&&!/\b(paylas|yayimla|yayinla|publish|upload)\b/.test(normalize(text)))throw new Error('Publishing intent needs an explicit owner instruction');
 return intent;
}
