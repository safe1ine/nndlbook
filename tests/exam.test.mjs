import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('考试只按章取材，题目无答案泄露，隔离提交、评分与换卷', {timeout:20000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'nndl-exam-')),config=join(dir,'mock.json');t.after(()=>rm(dir,{recursive:true}));
  const calls=[];let broken=false;
  const mock=createServer(async(req,res)=>{
    let raw='';for await(const part of req)raw+=part;const request=JSON.parse(raw);const input=JSON.parse(request.messages[0].content);calls.push(input);
    const questions=Array.from({length:input.count},(_,i)=>({prompt:'题目 '+(i+1),source:broken?'other':input.material[i].id,explanation:'回答要点 '+i,...(input.type==='choice'?{options:['正确项','干扰项乙','干扰项丙','干扰项丁'],correct:0}:{})}));
    res.writeHead(200,{'content-type':'text/event-stream'});
    for(const e of [{type:'message_start',message:{id:'mock',type:'message',role:'assistant',model:'mock',content:[],stop_reason:null,stop_sequence:null,usage:{input_tokens:10,output_tokens:0}}},{type:'content_block_start',index:0,content_block:{type:'text',text:''}},{type:'content_block_delta',index:0,delta:{type:'text_delta',text:JSON.stringify({questions})}},{type:'content_block_stop',index:0},{type:'message_delta',delta:{stop_reason:'end_turn',stop_sequence:null},usage:{output_tokens:80}},{type:'message_stop'}])res.write('event: '+e.type+'\ndata: '+JSON.stringify(e)+'\n\n');res.end();
  });mock.listen(0,'127.0.0.1');await once(mock,'listening');t.after(()=>mock.close());
  const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:'0',HOST:'127.0.0.1',DB_FILE:':memory:',AI_CONFIG_FILE:config}});t.after(()=>child.kill());const [msg]=await once(child.stdout,'data');const base=msg.toString().trim().split('：')[1];
  const cookie=async()=>(await fetch(base+'/api/pages')).headers.get('set-cookie').split(';')[0];const one=await cookie(),two=await cookie();
  const post=(chapter,op,body,who=one,headers={})=>fetch(base+'/api/pages/'+chapter+'/exam'+op,{method:'POST',headers:{cookie:who,'content-type':'application/json',...headers},body:JSON.stringify(body)});
  const ch='chapter-2';assert.equal((await post(ch,'',{type:'choice'})).status,503);
  await writeFile(config,JSON.stringify({key:'dummy',baseurl:'http://127.0.0.1:'+mock.address().port,modelname:'mock'}));
  assert.equal((await post('faq','',{type:'choice'})).status,404);assert.equal((await post(ch,'',{type:'fake'})).status,400);assert.equal((await post(ch,'',{type:'choice'},one,{Origin:'https://other.invalid'})).status,403);assert.equal(calls.length,0);
  let first;
  for(let n=1;n<=6;n++){
    const key='chapter-'+n,r=await post(key,'',{type:'choice'});assert.equal(r.status,201);const paper=await r.json();if(n===2)first=paper;
    const original=await(await fetch(base+'/api/pages/'+key+'/content')).json();assert.ok(calls.at(-1).material.every(m=>original.some(b=>b.id===m.id&&b.text.trim().startsWith(m.text))));
    assert.equal(paper.questions.length,3);assert.ok(paper.questions.every(q=>q.options.length===4&&!('correct' in q)&&!('explanation' in q)));
  }
  const answers=first.questions.map(q=>q.options.indexOf('正确项'));answers[2]=(answers[2]+1)%4;const body={id:first.id,answers};
  assert.equal((await post(ch,'/submit',body,two)).status,410);assert.equal((await post('chapter-1','/submit',body)).status,410);assert.equal((await post(ch,'/submit',{id:first.id,answers:[]})).status,400);
  const checked=await(await post(ch,'/submit',body)).json();assert.equal(checked.score,2);assert.equal(checked.total,3);assert.ok(checked.reviews.every(r=>r.source.href.startsWith('/chapters/2/study#anchor-')));assert.equal(calls.length,6);
  const short=await(await post(ch,'',{type:'short'})).json();assert.notEqual(short.id,first.id);assert.equal(short.questions.length,2);const self=await(await post(ch,'/submit',{id:short.id,answers:['我的理解一','我的理解二']})).json();assert.equal(self.score,null);assert.equal(self.reviews[0].explanation,'回答要点 0');assert.equal(calls.length,7);
  broken=true;assert.equal((await post(ch,'',{type:'choice'})).status,502);
});
