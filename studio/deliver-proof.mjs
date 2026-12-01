import fs from 'node:fs/promises';
const env={};
for(const line of (await fs.readFile('C:/Users/Ferid/youtube-autopilot/backend/.env','utf8')).split(/\r?\n/)){
 const m=line.match(/^([A-Z0-9_]+)=(.*)$/);if(m)env[m[1]]=m[2].trim().replace(/^['"]|['"]$/g,'');
}
const owner=JSON.parse(await fs.readFile('C:/Users/Ferid/youtube-autopilot/backend/data/telegram-owner.json','utf8')).chatId;
const api=`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}`;
const dir='C:/Users/Ferid/Desktop/AUTOPILOT_RESULTS/production-format-proof';
async function media(method,field,name,caption){
 const form=new FormData();form.set('chat_id',String(owner));form.set('caption',caption);
 form.set(field,new Blob([await fs.readFile(dir+'/'+name)],{type:field==='video'?'video/mp4':'image/jpeg'}),name);
 if(field==='video')form.set('supports_streaming','true');
 const r=await fetch(api+'/'+method,{method:'POST',body:form});const d=await r.json();if(!d.ok)throw new Error('Telegram delivery HTTP '+r.status);console.log(name+': sent');
}
await media('sendVideo','video','finance-secrets-silent-visual-proof.mp4','Finance — şaquli səssiz sınaq, 1080×1920, native 60 FPS, 12,95 saniyə. Layihə: finance-format-46550660473. Audio və ekran mətni yoxdur. Vizual qəbulunuzu gözləyir.');
await media('sendPhoto','photo','finance-cover.jpg','Finance üçün ayrıca hazırlanmış üz qabığı namizədi.');
await media('sendVideo','video','ders-asandir-lesson-proof.mp4','Dərs Asandır — üfüqi animasiya nümunəsi, 1920×1080, native 60 FPS, 11,65 saniyə. Bu, tam uzun dərs deyil; format və hərəkət yoxlamasıdır.');
await media('sendPhoto','photo','lesson-thumbnail.jpg','Qarşılıqlı təsir mövzusu üçün ayrıca üz qabığı namizədi.');
await media('sendVideo','video','ders-asandir-short-proof.mp4','Dərs Asandır — ayrıca şaquli səhnələndirilmiş Shorts nümunəsi, 1080×1920, native 60 FPS. Üfüqi videodan kəsilməyib. Əsas dərs paylaşılmadan yayımlanmayacaq.');
const metadata=JSON.parse(await fs.readFile(dir+'/metadata.json','utf8'));
const r=await fetch(api+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:owner,text:`Finance metadata:\n${metadata.finance.title}\n\n${metadata.finance.description}\n\n${metadata.finance.tags.join(', ')}\n${metadata.finance.hashtags.join(' ')}\n\nDərs: ${metadata.lesson.title}\n${metadata.lesson.description}\n\nYouTube-da heç nə paylaşılmayıb. Bütün fayllar AUTOPILOT_RESULTS/production-format-proof qovluğundadır.`})});if(!(await r.json()).ok)throw new Error('Metadata delivery failed');
