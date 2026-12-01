import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from '../motion/node_modules/esbuild/lib/main.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const env={...process.env};
for(const line of (await fs.readFile(process.env.AUTOPILOT_ENV_PATH||'C:/Users/Ferid/youtube-autopilot/backend/.env','utf8')).split(/\r?\n/)){const m=line.match(/^([A-Z0-9_]+)=(.*)$/);if(m)env[m[1]]=m[2].trim().replace(/^['"]|['"]$/g,'');}
const headers={Authorization:`Bearer ${env.CF_API_TOKEN}`};
const base=`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/workers`;
async function cf(endpoint,options={}){const r=await fetch(base+endpoint,{...options,headers:{...headers,...options.headers}});const d=await r.json();if(!r.ok||!d.success)throw new Error('Cloudflare operation failed '+r.status+' codes '+(d.errors||[]).map(x=>x.code).join(','));return d.result;}
let owner=env.TELEGRAM_CHAT_ID;
if(!owner){try{owner=JSON.parse(await fs.readFile('C:/Users/Ferid/youtube-autopilot/backend/data/telegram-owner.json','utf8')).chatId;}catch{}}
if(!owner)throw new Error('Existing owner identity missing; refusing first-message owner registration.');
const secretFile=path.join(root,'studio/.staging-secret');
let secret;try{secret=await fs.readFile(secretFile,'utf8');}catch{secret=crypto.randomUUID()+crypto.randomUUID();await fs.writeFile(secretFile,secret,{mode:0o600});}
const bundle=await build({entryPoints:[path.join(root,'studio/worker.js')],bundle:true,write:false,format:'esm',platform:'neutral',target:'es2022'});
const name='autopilot-studio-staging';
const bindings=[{type:'durable_object_namespace',name:'STUDIO',class_name:'StudioState'},{type:'secret_text',name:'STUDIO_SECRET',text:secret},{type:'secret_text',name:'TELEGRAM_OWNER_ID',text:String(owner)},...['GEMINI_API_KEY','GEMINI_API_KEY_2','GEMINI_API_KEY_3'].filter(k=>env[k]).map(k=>({type:'secret_text',name:k,text:env[k]}))];
let exists=false;try{const current=await cf('/scripts');exists=current.some(x=>x.id===name);}catch{}
const metadata={main_module:'worker.js',compatibility_date:'2026-12-01',usage_model:'standard',bindings,...(!exists?{migrations:{new_tag:'v1',new_sqlite_classes:['StudioState']}}:{})};
const form=new FormData();form.set('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));form.set('worker.js',new Blob([bundle.outputFiles[0].text],{type:'application/javascript+module'}),'worker.js');
await cf('/scripts/'+name,{method:'PUT',body:form});
await cf('/scripts/'+name+'/subdomain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled:true})});
const sub=await cf('/subdomain');const url=`https://${name}.${sub.subdomain}.workers.dev`;
const h=await fetch(url+'/health');console.log('External staging health HTTP '+h.status);
const testHeaders={'Content-Type':'application/json','X-Studio-Secret':secret};
const update={owner:String(owner),update_id:900000001,text:'Kimya'};
async function test(body){const resp=await fetch(url+'/intent',{method:'POST',headers:testHeaders,body:JSON.stringify(body)});if(!resp.ok)throw new Error('Staging intent HTTP '+resp.status);return resp.json();}
const first=await test(update),duplicate=await test(update),context=await test({...update,update_id:900000002,text:'novbeti dersi hazirla'});
if(first.job.id!==duplicate.job.id||!duplicate.duplicate||context.job.intent.subjects?.[0]!=='Kimya')throw new Error('Persistence or duplicate guard failed');
const unauthorized=await fetch(url+'/intent',{method:'POST',headers:testHeaders,body:JSON.stringify({...update,owner:'unauthorized'})});
console.log(JSON.stringify({external:true,durableContext:true,duplicateIdempotency:true,unauthorizedRejected:unauthorized.status===403,productionEnabled:first.job.productionEnabled,webhookChanged:false}));
await fs.writeFile(path.join(root,'studio/.staging-test-result.json'),JSON.stringify({url,external:true,durableContext:true,duplicateIdempotency:true,unauthorizedRejected:unauthorized.status===403,webhookChanged:false},null,2));

