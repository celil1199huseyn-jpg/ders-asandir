import {resolveIntent} from './intent.js';
export class StudioState {
 constructor(ctx,env){this.ctx=ctx;this.env=env;}
 async fetch(request){
  const data=await request.json();
  // Serialize the read/claim/write boundary across all requests for this owner.
  return this.ctx.blockConcurrencyWhile(async()=>{
   const key='update:'+data.update_id,existing=await this.ctx.storage.get(key);
   if(existing)return Response.json({...existing,duplicate:true});
   const context=await this.ctx.storage.get('context')||{};
   const intent=await resolveIntent(data.text,context,this.env);
   const id=crypto.randomUUID();
   const job={id,intent,status:'planned',createdAt:new Date().toISOString(),technicalPassed:false,creativeAccepted:false,productionEnabled:false};
   const next={...context,lastProject:id,...(intent.subjects?.length===1?{subject:intent.subjects[0]}:{})};
   const result={job,context:next,duplicate:false};
   await this.ctx.storage.transaction(async tx=>{await tx.put(key,result);await tx.put('project:'+id,job);await tx.put('context',next);});
   return Response.json(result);
  });
 }
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname==='/health')return Response.json({ok:true,mode:'staging',productionEnabled:false});
  if(!env.STUDIO_SECRET||request.headers.get('X-Studio-Secret')!==env.STUDIO_SECRET)return new Response('Forbidden',{status:403});
  if(request.method!=='POST'||url.pathname!=='/intent')return new Response('Not found',{status:404});
  let data;try{data=await request.json();}catch{return new Response('Invalid JSON',{status:400});}
  if(String(data.owner)!==env.TELEGRAM_OWNER_ID||!Number.isSafeInteger(data.update_id)||typeof data.text!=='string'||data.text.length>4000)return new Response('Invalid owner or update',{status:403});
  const state=env.STUDIO.get(env.STUDIO.idFromName(env.TELEGRAM_OWNER_ID));
  try{return await state.fetch(new Request('https://state/intent',{method:'POST',body:JSON.stringify(data)}));}
  catch{return Response.json({error:'Sifariş emal edilə bilmədi. Sonra yenidən yoxlayın.'},{status:503});}
 }
};
