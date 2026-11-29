import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

test('章外页使用独立笔记空间，原有笔记入口仍与新入口一致', {timeout:10000}, async t=>{
  const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0',DB_FILE:':memory:'}}); t.after(()=>child.kill());
  const [line]=await once(child.stdout,'data'); const base=line.toString().trim().split('：')[1];
  const response=await fetch(base+'/api/pages'); const cookie=response.headers.get('set-cookie').split(';')[0]; const book=await response.json();
  assert.equal(new Set(book.map(p=>p.id)).size,11);assert.equal(book.filter(p=>p.exam).length,6);
  const note={body:'页边批注',anchor:'title',quote:'算法'};
  const save=(path,data)=>fetch(base+path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)});
  const list=async path=>(await fetch(base+path,{headers:{cookie}})).json();
  const appendix=book.find(p=>p.section==='附录'),about=book.find(p=>p.key==='about-the-book');
  const endpoint=p=>'/api/pages/'+p.key+'/notes';
  assert.equal((await save(endpoint(appendix),note)).status,201); assert.equal((await list(endpoint(appendix))).length,1);
  assert.deepEqual(await list(endpoint(about)),[]); assert.equal((await save(endpoint(about),note)).status,400);
  assert.equal((await save('/api/chapters/2/notes',note)).status,201);assert.equal((await list('/api/pages/chapter-2/notes'))[0].body,note.body);
  assert.equal((await fetch(base+appendix.path+'/exam')).status,404);
});
