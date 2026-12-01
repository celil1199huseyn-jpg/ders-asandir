import test from 'node:test';import assert from 'node:assert/strict';
import {validateOrder,authoredLesson,ENGINE_VERSION} from '../lib/order-schema.js';
test('real orders have constrained coordinates and no executable fields',()=>{
 const x=validateOrder({id:'job-fixture-123',kind:'lesson',subject:'Riyaziyyat',grade:5,index:0,test:true,command:'forbidden'});
 assert.equal(x.test,true);assert.equal(x.command,undefined);assert.equal(ENGINE_VERSION,'motion-manim-director-v2');
 assert.throws(()=>validateOrder({...x,id:'../../bad'}));assert.throws(()=>validateOrder({...x,grade:99}));
});
test('authored lesson has validated counts and a distinct short can select its concept',()=>{
 const p=authoredLesson({subject:'Riyaziyyat',grade:5,index:0});assert.equal(p.steps.length,8);
 for(const s of p.steps){assert.equal(Number.isInteger(s.n),true);assert.equal(Math.floor(s.n/10)*10+s.n%10,s.n);assert.ok(s.say.length>20);}
 assert.throws(()=>authoredLesson({subject:'Kimya',grade:7,index:0}),/Köhnə renderer/);
});
