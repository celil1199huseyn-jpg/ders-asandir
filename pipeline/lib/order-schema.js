import {validateFinanceStoryboard} from './finance-story-schema.js';
import {analyzeFinanceResearch} from './youtube-agent-insights.js';
export const ENGINE_VERSION='motion-manim-director-v3-camera-scale';
export function validateOrder(value){
 if(!value||typeof value!=='object'||!/^job-[a-zA-Z0-9-]{6,80}$/.test(value.id)||!['finance','lesson'].includes(value.kind))throw new Error('Invalid studio order');
 if(value.kind==='lesson'&&(!['Riyaziyyat','Fizika','Kimya'].includes(value.subject)||!Number.isInteger(value.grade)||value.grade<1||value.grade>12||!Number.isInteger(value.index)||value.index<0||value.index>10000))throw new Error('Invalid lesson coordinates');
 if(typeof(value.topic||'')!=='string'||(value.topic||'').length>300)throw new Error('Invalid topic');
 let visual;
 if(value.kind==='finance'&&value.visual){
   const v=value.visual;
   if(v.storyboard||v.version===2){
     const storyboard=validateFinanceStoryboard(v.storyboard||v);
     const previewBatch=(v.previewBatch||[]).map(p=>validateFinanceStoryboard(p,{preview:true}));
     if(previewBatch.length>3)throw new Error('At most three storyboard previews are accepted');
     visual={concept:'directed',storyboard,previewBatch,seo:v.seo||storyboard.seo||{title:storyboard.title,description:storyboard.takeaway,tags:['financial education'],hashtags:['#FinancialEducation']},sources:storyboard.facts.map(f=>f.source),illustrative:storyboard.ledger.illustrative,research:v.research&&typeof v.research==='object'?analyzeFinanceResearch(v.research):null};
   }else{
     if(!['saving','inflation','debt'].includes(v.concept)||typeof v.seo?.title!=='string'||typeof v.seo?.description!=='string')throw new Error('Invalid Finance visual plan');
     const sources=(v.sources||[]).filter(s=>{try{return ['www.bls.gov','www.consumerfinance.gov','www.fdic.gov'].includes(new URL(s).hostname)&&new URL(s).protocol==='https:';}catch{return false;}});
     visual={concept:v.concept,seo:{title:v.seo.title.slice(0,100),description:v.seo.description.slice(0,1500),tags:(v.seo.tags||[]).filter(s=>typeof s==='string').slice(0,12),hashtags:(v.seo.hashtags||[]).filter(s=>typeof s==='string').slice(0,6)},sources,illustrative:true};
   }
 }
 return {id:value.id,kind:value.kind,topic:value.topic||'',subject:value.subject,grade:value.grade,index:value.index,test:value.test===true,visual,feedback:String(value.feedback||'').slice(0,1500),parent:String(value.parent||'').slice(0,80)};
}
export function authoredLesson(order){
 if(order.subject!=='Riyaziyyat'||order.grade!==5||order.index!==0)throw new Error('Bu dərs üçün yoxlanmış Motion Canvas + Manim səhnə planı hələ yoxdur. Köhnə renderer işə salınmayacaq.');
 return {title:'Natural ədədlər və onluq say sistemi',sources:['https://openstax.org/books/prealgebra-2e/pages/1-1-introduction-to-whole-numbers'],steps:[
  {n:3,say:'Qarşımızda üç əşya var. Hər əşyaya bir ədəd uyğunlaşdıraraq sayırıq: bir, iki, üç. Natural ədədlər əşyaların sayını bildirmək üçün istifadə olunur.'},
  {n:7,say:'Əşyaların sayı artdıqda saymağa davam edirik. Hər yeni əşya sayı bir vahid artırır. Yeddi əşyanı ayrı-ayrılıqda görə və saya bilərik.'},
  {n:10,say:'İndi on təklik var. Onluğu yaratmaq üçün həmin on təkliyi bir qrupa yığırıq. Əşyaların ümumi sayı dəyişmir. Yalnız onları qruplaşdırma üsulumuz dəyişir.'},
  {n:12,say:'Burada bir onluq və iki təklik görürük. Onluqdakı on əşyaya iki əşya da əlavə olunub. Nəticədə on iki alınır. Sağdakı rəqəm təklikləri göstərir.'},
  {n:20,say:'İki onluqda iyirmi təklik var. Ayrı qalan təklik yoxdur. Buna görə iyirmi ədədinin təkliklər mərtəbəsində sıfır yazılır. Sıfır həmin mərtəbənin boş olduğunu göstərir.'},
  {n:23,say:'İki onluq və üç təklik birlikdə iyirmi üçdür. Soldakı iki rəqəmi iki təkliyi deyil, iki onluğu bildirir. Rəqəmin qiyməti onun ədəddəki yerindən asılıdır.'},
  {n:14,say:'İndi özün düşün: bir onluq və dörd təklik hansı ədəddir? Əvvəl onluğu, sonra ayrı təklikləri say. Qısa fasilədən sonra cavabı birlikdə yoxlayacağıq.'},
  {n:14,say:'Bir onluq on təklikdir. Üzərinə dörd təklik gəldikdə on dörd alınır. Beləliklə, on təklik bir onluq yaradır. Onluqları və təklikləri ayırmaq ədədləri başa düşməyi asanlaşdırır.'}
 ]};
}
