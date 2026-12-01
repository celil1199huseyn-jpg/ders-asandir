import test from 'node:test';import assert from 'node:assert/strict';
import {selectReturnProject,acceptReturnedMedia,scheduledYoutubeStatus} from './return-media.js';
const p={id:'a',channel:'finance',status:'pending',title:'Keep title',thumbnail:'thumb.jpg',video:'original.mp4',messageId:1};
test('ambiguous music return requires owner project selection',()=>{
 assert.equal(selectReturnProject([p,{...p,id:'b'}]).project,undefined);
 assert.equal(selectReturnProject([p,{...p,id:'b'}],{projectId:'a'}).project.id,'a');
});
test('replacement retains metadata and rejects invalid media',()=>{
 const media={streams:[{codec_type:'video',width:1080,height:1920,avg_frame_rate:'60/1',duration:'12'},{codec_type:'audio',duration:'12'}]};
 const updated=acceptReturnedMedia(p,'music.mp4',media);assert.equal(updated.title,p.title);assert.equal(updated.thumbnail,p.thumbnail);assert.equal(p.video,'original.mp4');
 assert.throws(()=>acceptReturnedMedia(p,'invalid.mp4',{streams:[]}));
});
test('official scheduled status is private until publishAt',()=>{
 const s=scheduledYoutubeStatus('2027-01-01T04:00:00Z',{now:new Date('2026-12-01')});assert.equal(s.privacyStatus,'private');assert.equal(s.publishAt,'2027-01-01T04:00:00.000Z');assert.throws(()=>scheduledYoutubeStatus('2020-01-01'));
});
