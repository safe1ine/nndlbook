import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

test('笔记人人可读，作者编号稳定，只有本人可在原篇目删除', {timeout:12000}, async t=>{
 const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0',DB_FILE:':memory:'}});t.after(()=>child.kill());
 const [line]=await once(child.stdout,'data');const base=line.toString().trim().split('：')[1];const cookie=async()=>(await fetch(base+'/api/pages')).headers.get('set-cookie').split(';')[0];
 const a=await cookie(),b=await cookie(),path=base+'/api/pages/chapter-2/notes';const note={body:'公开测试',anchor:'title',quote:'反向传播'};
 const post=(c,o)=>fetch(path,{method:'POST',headers:{cookie:c,'content-type':'application/json'},body:JSON.stringify(o)});
 const list=async c=>(await fetch(path,{headers:{cookie:c}})).json();const del=(url,c,extra={})=>fetch(url,{method:'DELETE',headers:{cookie:c,...extra}});
 assert.equal((await post(a,{...note,shared:false})).status,409,'旧客户端私密请求不被静默公开');
 assert.equal((await post(a,{...note,quote:'不属于标题'})).status,400);assert.equal((await post(a,note)).status,201);
 const first=(await list(b))[0];assert.equal(first.mine,0);assert.equal(first.shared,1);assert.ok(Number.isSafeInteger(first.author));assert.ok(!('owner' in first));
 assert.equal((await post(b,{...note,mine:true,author:first.author})).status,201);const [second,again]=await list(a);assert.notEqual(second.author,first.author);assert.equal(second.mine,0);assert.equal(again.author,first.author);assert.equal(again.mine,1);
 const target=path+'/'+first.id;assert.equal((await del(target,b)).status,404);assert.equal((await del(target,'')).status,404);assert.equal((await del(target.replace('chapter-2','chapter-1'),a)).status,404);
 assert.equal((await del(target,a,{Origin:'https://other.invalid'})).status,403);assert.equal((await list(b)).length,2);
 assert.equal((await del(base+'/api/chapters/2/notes/'+first.id,a)).status,200);assert.deepEqual((await list(b)).map(n=>n.id),[second.id]);
 assert.equal((await post(a,note)).status,201);assert.equal((await list(a))[0].author,first.author);
});
