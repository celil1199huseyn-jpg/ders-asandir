import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const index=Number(process.argv[2]),count=600,start=index*count;
await fs.mkdir('frames',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:720,height:1280},deviceScaleFactor:1});
 let error;page.on('pageerror',e=>{error=e;console.error('SCENE ERROR',e)});page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text())});
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 for(let i=0;i<120;i++){if(error)throw error;if(await page.evaluate(()=>window.ready===true))break;await new Promise(r=>setTimeout(r,500));if(i===119)throw Error('Scene did not initialize')}
 const meta=await page.evaluate(()=>window.meta);
 console.log('Motion metadata',meta);
 await fs.writeFile('motion.json',JSON.stringify(meta,null,2));
 for(let i=0;i<count;i++){
   if(error)throw error;
   const data=await page.evaluate(f=>window.renderFrame(f),start+i);
   if(!data||data.length<1000)throw Error('Empty frame '+i);
   await fs.writeFile('frames/'+String(i).padStart(5,'0')+'.jpg',Buffer.from(data,'base64'));
   if(i%60===0)console.log('Chunk '+index+': '+i+'/'+count);
 }
}finally{await browser.close()}
