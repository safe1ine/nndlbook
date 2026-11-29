import test from 'node:test';
import assert from 'node:assert/strict';
import {segments,quoteRange} from '../src/noteRanges.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

test('重复文字只标记选中的一次；交叠区同时关联两条笔记',()=>{
 const text='先看梯度，再看梯度下降。';const pos=text.lastIndexOf('梯度');
 const notes=[{id:1,start:pos,quote:'梯度'},{id:2,start:pos+1,quote:'度下降'}];
 assert.deepEqual(segments(text,notes),[{start:pos,end:pos+1,ids:[1]},{start:pos+1,end:pos+2,ids:[1,2]},{start:pos+2,end:pos+4,ids:[2]}]);
 assert.equal(quoteRange(text,{id:3,quote:'梯度'}),null);assert.equal(quoteRange(text,{id:3,quote:'下降'}).start,pos+2);
 assert.equal(quoteRange(text,{id:3,start:0,quote:'下降'}),null);
});
test('恢复确切段内位置，两位读者在同一选区看到相同高亮', {timeout:10000}, async t=>{
 const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',DB_FILE:':memory:'}});t.after(()=>child.kill());const [line]=await once(child.stdout,'data');const base=line.toString().trim().split('：')[1];
 const cookie=async()=>(await fetch(base+'/api/pages')).headers.get('set-cookie').split(';')[0];const a=await cookie(),b=await cookie();const page='/api/pages/chapter-2';const row=(await(await fetch(base+page+'/content')).json()).find(x=>x.kind==='p'&&x.text.indexOf('我们')>=0&&x.text.indexOf('我们')!==x.text.lastIndexOf('我们'));
 const read=async c=>(await fetch(base+page+'/notes',{headers:{cookie:c}})).json();const note={anchor:row.id,quote:'我们',start:row.text.lastIndexOf('我们'),body:'标记第二处'};
 const post=n=>fetch(base+page+'/notes',{method:'POST',headers:{'Content-Type':'application/json',cookie:a},body:JSON.stringify(n)});
 assert.equal((await post(note)).status,201);assert.equal((await read(a))[0].start,note.start);assert.equal((await read(b))[0].start,note.start);assert.equal((await post({...note,start:note.start+1})).status,400);
 assert.equal((await post({...note,shared:true})).status,201);const others=await read(b);assert.equal(others.length,2);assert.equal(others[0].start,note.start);
 const blocks=await(await fetch(base+page+'/content')).json();const i=blocks.findIndex((x,i)=>x.text.length>4&&blocks[i+1]?.text.length>500&&blocks[i+2]?.text.length>4);
 assert.ok(i>=0);const [first,middle,last]=blocks.slice(i,i+3);const ref={anchor:first.id,start:first.text.length-4,endAnchor:last.id,end:4,body:'跨段笔记'};
 assert.equal((await post(ref)).status,201);const [multi]=await read(b);
 assert.equal(multi.quote,[first.text.slice(-4),middle.text,last.text.slice(0,4)].join('\n\n'));
 assert.deepEqual(multi.parts.map(p=>[p.anchor,p.start]),[[first.id,ref.start],[middle.id,0],[last.id,0]]);
 assert.equal((await post({...ref,endAnchor:'other'})).status,400);assert.equal((await post({...ref,end:999999})).status,400);
 const deleted=await fetch(base+page+'/notes/'+multi.id,{method:'DELETE',headers:{cookie:a}});assert.equal(deleted.status,200);assert.deepEqual((await read(b)).map(n=>n.id),others.map(n=>n.id));
});
