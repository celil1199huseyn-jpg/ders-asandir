import world from '../config/finance-physical-world.json' with {type:'json'};

export const FINANCE_WORLD=world;
export const WORLD_PIXELS_PER_METER=world.stageHeightPx*world.referenceHumanScreenHeight/world.referenceHumanHeightM;

export function physicalSize(kind,requested){
 const base=world.assets[kind];
 if(kind==='custom'){
  if(!requested||!Number.isFinite(requested.widthM)||!Number.isFinite(requested.heightM))throw new Error('Custom Finance prop requires physical sizeMeters.widthM/heightM');
  return {widthM:requested.widthM,heightM:requested.heightM,artWidth:100,artHeight:100,custom:true};
 }
 if(!base)throw new Error(`No real-world dimension catalog entry for ${kind}`);
 return {...base};
}

export function propPixels(kind,requested){
 const size=physicalSize(kind,requested);
 return {width:size.widthM*WORLD_PIXELS_PER_METER,height:size.heightM*WORLD_PIXELS_PER_METER,scaleX:size.widthM*WORLD_PIXELS_PER_METER/size.artWidth,scaleY:size.heightM*WORLD_PIXELS_PER_METER/size.artHeight};
}

export function shotZoom(shot,focusWidthPx,focusHeightPx){
 const desired={wide:.3,medium:.36,close:.45,detail:.60,tracking:.36,compare:.32}[shot]||.36;
 if(!Number.isFinite(focusHeightPx)||focusHeightPx<=0||!Number.isFinite(focusWidthPx)||focusWidthPx<=0)return shot==='wide'?.9:1.05;
 const widthLimit=608*(shot==='wide'?.76:.82)/focusWidthPx,heightLimit=1080*desired/focusHeightPx;
 return Math.max(.25,Math.min(18,widthLimit,heightLimit));
}
