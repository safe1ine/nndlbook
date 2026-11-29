import React,{useEffect,useRef,useState} from 'react';
import {Affix,Alert,Blockquote,Box,Button,Divider,Group,Paper,Popover,Stack,Text,Textarea,Title} from '@mantine/core';
import {Icon} from './Art';
import {wireSelection} from '../shared/selection.mjs';

const homePage={key:'home',title:'全书目录'};
export function ChatLauncher({page=homePage,mode='home'}){
  const [open,setOpen]=useState(false),[opened,setOpened]=useState(false);
  // Keep the draft and active request on the page even when the popover closes.
  const session=useChat(page,null,()=>{},opened);
  return <Affix position={{bottom:20,right:20}}><Popover opened={open} onDismiss={()=>setOpen(false)} position="top-end" width="min(26rem, calc(100vw - 2rem))" shadow="md" trapFocus returnFocus>
    <Popover.Target><Button leftSection={<Icon name="chat"/>} onClick={()=>{setOpened(true);setOpen(v=>!v)}}>AI 对话</Button></Popover.Target>
    <Popover.Dropdown aria-label="AI 对话" className="floating-chat"><ChatBody page={page} mode={mode} session={session} onClose={()=>setOpen(false)}/></Popover.Dropdown>
  </Popover></Affix>;
}
async function readAnswer(response,onEvent){
  if(!response.ok){const data=await response.json().catch(()=>({}));throw Error(data.error||'请求失败，请重试。')}
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();let buffer='',done=false;
  try{while(true){const part=await reader.read();if(part.done)break;buffer+=part.value;let split;
    while((split=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,split);buffer=buffer.slice(split+1);if(!line.trim())continue;const e=JSON.parse(line);if(e.type==='error')throw Error(e.error);onEvent(e);if(e.type==='done')done=true;}
  }}finally{reader.releaseLock()}
  if(!done)throw Error('连接中断，回答可能不完整。');
}
const ChatMarkup=React.lazy(()=>import('./ChatMarkup'));
function Message({text}){
  return <React.Suspense fallback={<Text className="message-text" size="sm">{text}</Text>}><ChatMarkup text={text}/></React.Suspense>;
}
function useChat(page,reference,setReference,enabled=true){
  const [turns,setTurns]=useState([]),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState(null),[notice,setNotice]=useState(''),[check,setCheck]=useState(0);
  const request=useRef(null),input=useRef(null),log=useRef(null),follow=useRef(true);
  const endpoint='/api/pages/'+page.key+'/chat';
  useEffect(()=>{if(!enabled)return;const c=new AbortController();fetch(endpoint,{signal:c.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(setStatus).catch(()=>{if(!c.signal.aborted)setStatus({configured:false,message:'暂时无法读取对话服务状态。'})});return()=>c.abort()},[endpoint,check,enabled]);
  useEffect(()=>()=>request.current?.abort(),[]);
  useEffect(()=>{if(reference)input.current?.focus()},[reference]);
  useEffect(()=>{const el=log.current;if(el&&follow.current)el.scrollTop=el.scrollHeight},[turns]);
  async function send(e){
    e.preventDefault();const question=draft.trim();if(!question||request.current||!status?.configured)return;
    const controller=new AbortController();request.current=controller;follow.current=true;const id=turns.length;
    const turn={id,question,ref:reference,answer:'',complete:false};
    const update=fn=>setTurns(prev=>prev.map(t=>t.id===id?{...t,...fn(t)}:t));
    const history=turns.filter(t=>t.complete).slice(-4).flatMap(t=>[{role:'user',content:((t.ref?'所选原文：'+t.ref.quote+'\n':'')+t.question).slice(0,8000)},{role:'assistant',content:t.answer.slice(0,8000)}]);
    setTurns(prev=>[...prev,turn]);setDraft('');setReference(null);setBusy(true);setNotice('');
    try{const response=await fetch(endpoint,{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({question,history,reference:wireSelection(turn.ref)})});
      await readAnswer(response,e=>{if(e.type==='text')update(t=>({answer:t.answer+e.text}));if(e.type==='done')update(()=>({complete:true,limited:e.limited}))});
    }catch(err){update(()=>({error:controller.signal.aborted?'回答已停止。':err.message||'未能完成回答。'}));setDraft(question);setReference(turn.ref)}finally{request.current=null;setBusy(false)}
  }
  function handleInputKey(e){
    if(e.key!=='Enter'||e.nativeEvent.isComposing||e.nativeEvent.keyCode===229)return;
    if(e.ctrlKey){
      e.preventDefault();const box=e.currentTarget;
      box.setRangeText('\n',box.selectionStart,box.selectionEnd,'end');setDraft(box.value);
      return;
    }
    if(e.shiftKey||e.altKey||e.metaKey)return;
    e.preventDefault();if(!e.repeat)e.currentTarget.form.requestSubmit();
  }
  return {turns,draft,setDraft,busy,status,notice,reference,setReference,request,input,log,follow,send,handleInputKey,
    recheck:()=>setCheck(n=>n+1),newChat:()=>{setTurns([]);setDraft('');setReference(null);setNotice('已开始新对话。')}};
}
export function ChatPanel({page,reference=null,setReference=()=>{},mode='reading'}){
  const session=useChat(page,reference,setReference);
  return <ChatBody page={page} mode={mode} session={session}/>;
}
function ChatBody({page,mode,session,onClose}){
  const {turns,draft,setDraft,busy,status,notice,reference,setReference,request,input,log,follow,send,handleInputKey,recheck,newChat}=session;
  const heading=mode==='home'?'全书问答':mode==='exam'?'本章复习问答':page.number?'章节问答':'本页问答';
  useEffect(()=>{
    const el=log.current;if(!el?.firstElementChild)return;
    const sync=()=>{if(follow.current)el.scrollTop=el.scrollHeight};sync();
    // Deferred Markdown can change height after the original stream event.
    const observer=new ResizeObserver(sync);observer.observe(el.firstElementChild);return()=>observer.disconnect();
  },[log,follow]);
  const sidebar=mode==='reading';

  return <Stack component="section" aria-label={heading} className={sidebar?'reading-chat':undefined} gap="sm"><Group justify="space-between" gap="xs"><Title order={2} size="h5">{heading}</Title><Group gap={4}>
    {!!turns.length&&<Button size="compact-sm" variant="subtle" disabled={busy} onClick={newChat}>新对话</Button>}{onClose&&<Button size="compact-sm" variant="subtle" onClick={onClose}>收起</Button>}</Group></Group>
    <div ref={log} className="chat-history" onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<55}}><Stack gap="sm">
      {!turns.length&&<Text size="sm" c="dimmed">{mode==='home'?'可以问书里的概念，也可以问从哪一章开始读。':mode==='exam'?'在这里复习本章概念。对话不会读取或提交你的答卷。':'可以直接提问，也可以选中原文，再点「问 AI」。'}</Text>}
      {turns.map(t=><Stack component="article" key={t.id} gap="xs"><Stack align="flex-end" gap={2}><Text size="xs" c="dimmed">我</Text><Paper maw="88%" bg="blue.0" c="dark" radius="md" p="xs">{t.ref&&<Blockquote mb="xs">{t.ref.quote}</Blockquote>}<Message text={t.question}/></Paper></Stack>
        <Text size="xs" c="dimmed">课堂助教</Text>{t.answer?<Message text={t.answer}/>:!t.error&&<Text size="sm">正在组织回答…</Text>}
        {t.limited&&<Text size="xs">已达到单次回答长度上限，可继续追问。</Text>}{t.error&&<Alert color="orange">{t.error}</Alert>}
        <Divider/></Stack>)}
    </Stack></div>
    <Box component="form" onSubmit={send}><Stack gap="xs">{reference&&<Paper withBorder p="xs"><Text size="sm" mah={80} style={{overflow:'auto'}}>{reference.quote}</Text><Button size="compact-xs" variant="subtle" onClick={()=>setReference(null)}>移除引用</Button></Paper>}
      <Textarea aria-label="对话输入框" ref={input} value={draft} onChange={e=>setDraft(e.currentTarget.value)} readOnly={busy} rows={3} onKeyDown={busy?undefined:handleInputKey} placeholder="哪里没有读懂？"
        rightSectionWidth={64} rightSectionPointerEvents="all" rightSectionProps={{style:{alignItems:'flex-end',paddingBottom:8}}}
        rightSection={busy?<Button type="button" size="compact-sm" variant="light" aria-label="停止回答" onClick={()=>request.current?.abort()}>停止</Button>:<Button type="submit" size="compact-sm" disabled={!status?.configured||!draft.trim()}>发送</Button>}/>
      {status&&!status.configured&&<Alert color="orange"><Text size="sm">{status.message}</Text><Button size="compact-sm" variant="light" onClick={recheck}>重新检查</Button></Alert>}
      {(busy||notice)&&<Text size="xs" c="dimmed" role="status">{busy?'正在回答…':notice}</Text>}
    </Stack></Box></Stack>;
}
