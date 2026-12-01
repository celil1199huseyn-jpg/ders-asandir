import test from 'node:test';import assert from 'node:assert/strict';
import {assertProductionMedia} from '../pipeline/lib/production-format.js';
const fixture=(w,h,audio=false)=>({streams:[{codec_type:'video',width:w,height:h,avg_frame_rate:'60/1',duration:'12'},...(audio?[{codec_type:'audio',duration:'12'}]:[])]});
test('rejects wrong orientation and unexpected Finance audio',()=>{
 assert.throws(()=>assertProductionMedia(fixture(1920,1080),'finance'));
 assert.throws(()=>assertProductionMedia(fixture(1080,1920,true),'finance'));
 assert.equal(assertProductionMedia(fixture(1080,1920),'finance').technicalPassed,true);
});
test('requires lesson narration and distinct short composition dimensions',()=>{
 assert.throws(()=>assertProductionMedia(fixture(1920,1080),'lesson'));
 assert.equal(assertProductionMedia(fixture(1920,1080,true),'lesson').creativeAccepted,false);
 assert.throws(()=>assertProductionMedia(fixture(1920,1080,true),'short'));
 assert.equal(assertProductionMedia(fixture(1080,1920,true),'short').technicalPassed,true);
});
