import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
for(const [mode,seconds] of [['stairs',9],['ragdoll',6]]){
 const dir='out/'+mode;await fs.mkdir(dir,{recursive:true});
 const page=await browser.newPage({viewport:{width:540,height:960},deviceScaleFactor:1});
 page.on('pageerror',e=>console.error('PAGE ERROR',e));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text())});
 await page.goto('http://127.0.0.1:4173/?test='+mode);
 await page.waitForFunction(()=>window.ready===true,{timeout:60000});
 let stats;
 for(let i=0;i<seconds*30;i++){
 stats=await page.evaluate(i=>window.renderFrame(i),i);
 await page.screenshot({path:dir+'/'+String(i).padStart(5,'0')+'.jpg',type:'jpeg',quality:92});
 if(i%60===0)console.log(mode,i,stats);
 }
 await fs.writeFile('out/'+mode+'.json',JSON.stringify(stats,null,2));await page.close();
}
}finally{await browser.close()}
