import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('章节对话：模拟 Messages 流、多轮上下文、密钥隔离与错误反馈',{timeout:16000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'nndl-chat-')),file=join(dir,'ai.json');t.after(async()=>{await unlink(file);await rmdir(dir)});
 const calls=[];let reject=false;
 const upstream=http.createServer(async(req,res)=>{
   let raw='';for await(const p of req)raw+=p;calls.push({path:req.url,key:req.headers['x-api-key'],version:req.headers['anthropic-version'],body:JSON.parse(raw)});
   if(reject){res.writeHead(401,{'Content-Type':'application/json'});return res.end(JSON.stringify({type:'error',error:{type:'authentication_error',message:'mock-secret-do-not-return'}}))}
   res.writeHead(200,{'Content-Type':'text/event-stream'});
   for(const ev of [{type:'message_start',message:{id:'m1',type:'message',role:'assistant',model:'test-model',content:[],usage:{input_tokens:10,output_tokens:0},stop_reason:null,stop_sequence:null}},{type:'content_block_start',index:0,content_block:{type:'text',text:''}},{type:'content_block_delta',index:0,delta:{type:'text_delta',text:'反向传播用链式法则逐层计算梯度。'}},{type:'content_block_stop',index:0},{type:'message_delta',delta:{stop_reason:'end_turn',stop_sequence:null},usage:{output_tokens:12}},{type:'message_stop'}])res.write('event: '+ev.type+'\ndata: '+JSON.stringify(ev)+'\n\n');res.end();
 });upstream.listen(0,'127.0.0.1');await once(upstream,'listening');t.after(()=>upstream.close());
 const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,AI_CONFIG_FILE:file,DB_FILE:':memory:',PORT:'0',HOST:'127.0.0.1'}});t.after(()=>child.kill());const [l]=await once(child.stdout,'data');const base=l.toString().trim().split('：')[1];const url=base+'/api/pages/chapter-2/chat';
 const post=(v,other={})=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...other},body:JSON.stringify(v)});
 assert.equal((await(await fetch(url)).json()).configured,false);assert.equal((await post({question:'什么是误差？'})).status,503);
 await writeFile(file,JSON.stringify({baseurl:'http://127.0.0.1:'+upstream.address().port+'/gateway/v1/',key:'mock-secret-do-not-return',modelname:'test-model'}),{mode:0o600});assert.deepEqual(await(await fetch(url)).json(),{configured:true});
 const blocks=await(await fetch(base+'/api/pages/chapter-2/content')).json();const block=blocks.find(b=>b.kind==='p'&&b.text.length>30);const reference={anchor:block.id,quote:block.text.slice(0,18)};const resp=await post({question:'这句话是什么意思？',reference});const payload=await resp.text();assert.equal(resp.status,200,payload);assert.ok(!payload.includes('mock-secret'));const events=payload.trim().split('\n').map(s=>JSON.parse(s));assert.deepEqual(events,[{type:'text',text:'反向传播用链式法则逐层计算梯度。'},{type:'done',limited:false}]);
 const history=[{role:'user',content:'这句话是什么意思？'},{role:'assistant',content:'这是课堂模拟回复 [1]。'}];await(await post({question:'举个例子',history})).text();const call=calls.at(-1);assert.equal(call.path,'/gateway/v1/messages');assert.equal(call.key,'mock-secret-do-not-return');assert.ok(call.version);assert.equal(call.body.model,'test-model');assert.equal(call.body.stream,true);assert.deepEqual(call.body.messages.slice(0,2),history);assert.ok(call.body.messages.at(-1).content.includes('反向传播'));assert.ok(calls[0].body.messages[0].content.includes(reference.quote));
 assert.equal((await post({question:'问',reference:{anchor:'invalid',quote:'不属于本章'}})).status,400);assert.equal((await post({question:'问'},{Origin:'https://other.invalid'})).status,403);assert.equal((await fetch(base+'/config/ai.json')).status,404);assert.equal(calls.length,2);
 reject=true;const failure=await post({question:'再次测试'});assert.equal(failure.status,502);const msg=await failure.text();assert.match(msg,/密钥/);assert.ok(!msg.includes('mock-secret'));
 reject=false;
 const longQuestion='长'.repeat(3000)+'结尾';const longReply=await post({question:longQuestion});assert.equal(longReply.status,200);await longReply.text();assert.equal(JSON.parse(calls.at(-1).body.messages.at(-1).content).问题,longQuestion);
 const i=blocks.indexOf(block),next=blocks[i+1];const ref={anchor:block.id,start:block.text.length-5,endAnchor:next.id,end:Math.min(next.text.length,8)};
 const multi=await post({question:'这两段有什么联系？',reference:ref});assert.equal(multi.status,200);await multi.text();assert.equal(JSON.parse(calls.at(-1).body.messages.at(-1).content).选中文字,block.text.slice(-5)+'\n\n'+next.text.slice(0,ref.end));
 assert.equal((await post({question:'问',reference:{...ref,endAnchor:'other'}})).status,400);
 const pages=await(await fetch(base+'/api/pages')).json();
 const material=new Map(await Promise.all(pages.map(async p=>[p.key,(await(await fetch(base+'/api/pages/'+p.key+'/content')).json()).map(b=>b.text.slice(0,1500))])));const all=new Set([...material.values()].flat());
 for(const key of ['home',...pages.map(p=>p.key)]){
   const response=await fetch(base+'/api/pages/'+key+'/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'如何理解反向传播算法？'})});
   assert.equal(response.status,200,key);const events=(await response.text()).trim().split('\n').map(s=>JSON.parse(s));assert.deepEqual(events.map(e=>e.type),['text','done']);
   const req=calls.at(-1).body,context=JSON.parse(req.messages.at(-1).content),allowed=key==='home'?all:new Set(material.get(key));assert.equal(req.max_tokens,8192);assert.ok(context.摘录.length&&context.摘录.every(s=>allowed.has(s.原文)));
 }
});
