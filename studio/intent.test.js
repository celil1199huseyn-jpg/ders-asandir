import test from 'node:test';import assert from 'node:assert/strict';
import {localIntent,validateIntent,parseBakuTime,resolveIntent} from './intent.js';
test('natural subject selection and numbering',()=>{
 assert.deepEqual(localIntent('7-ci sinif kimya dərs 1'),{action:'lesson',subjects:['Kimya'],grade:7,lesson:1});
 assert.deepEqual(localIntent('Hər üç fənnə yeni video hazırla'),{action:'lesson',subjects:['Riyaziyyat','Fizika','Kimya']});
 assert.deepEqual(localIntent('Kimya'),{action:'lesson',subjects:['Kimya']});
 assert.deepEqual(localIntent('növbəti dərsi hazırla',{subject:'Fizika'}),{action:'lesson',subjects:['Fizika']});
});
test('Baku future and tomorrow conversion',()=>{
 assert.equal(parseBakuTime('Sabah 08:00',new Date('2026-12-01T12:00:00Z')),'2026-12-02T04:00:00.000Z');
 assert.throws(()=>parseBakuTime('25:90'));});
test('model output cannot choose executable operations',()=>{assert.throws(()=>validateIntent({action:'exec',command:'bad'}));assert.throws(()=>validateIntent({action:'lesson',subjects:['Other']}));});
test('model cannot turn a preparation request into publication',async()=>{
 const previous=globalThis.fetch;
 globalThis.fetch=async()=>Response.json({candidates:[{content:{parts:[{text:'{"action":"publish"}'}]}}]});
 try {await assert.rejects(resolveIntent('Yeni bir animasiya yarat',{}, {GEMINI_API_KEY:'fixture'}),/explicit owner/);}
 finally {globalThis.fetch=previous;}
});
