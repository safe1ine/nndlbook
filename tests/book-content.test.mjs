import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

test('全书篇目可读，章外页与各章的真实段落均可批注', {timeout:15000},async t=>{
 const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0',DB_FILE:':memory:'}});t.after(()=>child.kill());const [line]=await once(child.stdout,'data');const base=line.toString().trim().split('：')[1];
 const index=await fetch(base+'/api/pages');const cookie=index.headers.get('set-cookie').split(';')[0];const pages=await index.json();
 for(const p of pages){const resp=await fetch(base+'/api/pages/'+p.key+'/content');assert.equal(resp.status,200,p.key);const blocks=await resp.json();assert.equal(new Set(blocks.map(b=>b.id)).size,blocks.length,p.key);
 const body=blocks.find(b=>b.kind==='p'&&b.text.trim().length>15);assert.ok(body,p.key);const quote=body.text.trim().slice(0,12);
 const save=await fetch(base+'/api/pages/'+p.key+'/notes',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({body:'验收笔记',anchor:body.id,quote})});assert.equal(save.status,201,p.key);assert.equal((await save.json())[0].quote,quote);
 }
 assert.equal((await fetch(base+'/api/pages/not-in-book/content')).status,404);
});
