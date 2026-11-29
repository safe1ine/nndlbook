import React,{useEffect,useLayoutEffect,useState,useRef,useMemo} from 'react';
import {Alert,Anchor,Blockquote,Box,Button,Divider,Group,Loader,Modal,Paper,Popover,Stack,Tabs,Text,Title} from '@mantine/core';
import {AnnotatedBlock,NoteByline,NoteCard,readSelection} from './Annotations';
import {Icon} from './Art';
import {ReadingBody,ReadingOutline,useReadingContent} from './ReadingBody';
import {useMediaQuery} from '@mantine/hooks';
import {Exam} from './Exam';
import {ChatPanel,ChatLauncher} from './ChatPanel';
import {wireSelection} from '../shared/selection.mjs';
const LabPanel=React.lazy(()=>import('./lab/LabPanel'));
const tabs=[['chat','AI 对话'],['lab','实验'],['note','笔记']];
function Study({ch}){
  const [labOpened,setLabOpened]=useState(false);
  const content=useReadingContent(ch);
  const compact=useMediaQuery('(max-width: 760px)',undefined,{getInitialValueInEffect:false});
  const [includeChildren,setIncludeChildren]=useState(false);
  const outline=<ReadingOutline page={ch} blocks={content.blocks} error={content.error} compact={compact} includeChildren={includeChildren} setIncludeChildren={setIncludeChildren}/>;
  const [tab,setTab]=useState(ch.tools[0]),[chatRef,setChatRef]=useState(null),[sel,select]=useState(null),[panel,open]=useState(null);
  const [list,setList]=useState(null),[error,err]=useState(''),[revision,reload]=useState(0);
  const [target,setTarget]=useState(null),[deleting,setDeleting]=useState(false),[deleteError,setDeleteError]=useState('');
  const paper=useRef(null),version=useRef(0),picker=useRef(null),api='/api/pages/'+ch.key+'/notes';
  const toolsRef=useRef(null),selectingMouse=useRef(null);
  useLayoutEffect(()=>{
    const aside=toolsRef.current,layout=aside.parentElement;
    // The header can wrap, and the sticky panel gains room as it scrolls past it.
    let frame=0;
    function measure(){frame=0;aside.style.setProperty('--tools-start',Math.max(0,Math.ceil(layout.getBoundingClientRect().top))+'px')}
    function schedule(){if(!frame)frame=requestAnimationFrame(measure)}
    measure();const observer=new ResizeObserver(schedule);
    for(const el of [document.querySelector('header'),layout.previousElementSibling])if(el)observer.observe(el);
    window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
    return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule)};
  },[]);
  const titleBlock=useMemo(()=>({id:'title',text:ch.title}),[ch.title]);
  const grouped=useMemo(()=>{const m=new Map();for(const n of list||[]){for(const part of n.parts||[n]){if(!part.anchor)continue;if(!m.has(part.anchor))m.set(part.anchor,[]);m.get(part.anchor).push({id:n.id,author:n.author,start:part.start,quote:part.quote})}}return m},[list]);
  useEffect(()=>{let active=true;const controller=new AbortController();async function load(){const seq=++version.current;try{const r=await fetch(api,{signal:controller.signal});if(!r.ok)throw Error();const rows=await r.json();if(active&&seq===version.current){setList(rows);err('')}}catch{if(active&&seq===version.current)err('笔记暂时未能读取。')}}load();window.addEventListener('focus',load);return()=>{active=false;controller.abort();window.removeEventListener('focus',load)}},[api,revision]);
  function syncSelection(){
    if(selectingMouse.current!==null||picker.current?.contains(document.activeElement))return;
    const ref=readSelection(paper.current);if(!ref){select(null);return}
    const selection=window.getSelection(),range=selection.getRangeAt(0),article=paper.current.getBoundingClientRect();
    let rect=range.getBoundingClientRect();
    if(ref.anchor!==ref.endAnchor){const focus=range.cloneRange();focus.collapse(selection.focusNode===range.startContainer&&selection.focusOffset===range.startOffset);const edge=focus.getBoundingClientRect();if(edge.height)rect=edge}
    if(!rect.height){select(null);return}
    select({ref,left:rect.left-article.left,top:rect.top-article.top,width:Math.max(1,rect.width),height:rect.height});
  }
  useEffect(()=>{
    function finish(e){if(e.pointerId===selectingMouse.current){selectingMouse.current=null;syncSelection()}}
    function cancel(e){if(e.type==='blur'||e.pointerId===selectingMouse.current)selectingMouse.current=null}
    window.addEventListener('pointerup',finish,true);window.addEventListener('pointercancel',cancel,true);window.addEventListener('blur',cancel);
    document.addEventListener('selectionchange',syncSelection);
    const observer=new ResizeObserver(syncSelection);observer.observe(paper.current);
    return()=>{window.removeEventListener('pointerup',finish,true);window.removeEventListener('pointercancel',cancel,true);window.removeEventListener('blur',cancel);document.removeEventListener('selectionchange',syncSelection);observer.disconnect()};
  },[]);
  function resetSelection(){select(null);window.getSelection()?.removeAllRanges()}
  function compose(ref){resetSelection();open({mode:'write',ref,anchor:ref.anchor})}
  function showNotes(ids,at){const n=list?.find(n=>ids.includes(n.id));if(!n)return;const last=n.parts?.at(-1)||n;resetSelection();open({mode:'read',ids,anchor:at||n.anchor,ref:n.start!=null?{anchor:n.anchor,quote:n.quote,start:n.start,endAnchor:last.anchor,end:last.start+last.quote.length}:null})}
  function activate(e){const mark=e.target.closest('[data-notes]');if(!mark||e.ctrlKey||e.metaKey||e.shiftKey)return;if(e.type==='keydown'&&![' ','Enter'].includes(e.key))return;if(e.type==='click'&&!window.getSelection()?.isCollapsed)return;e.preventDefault();showNotes(mark.dataset.notes.split(',').map(Number),mark.closest('[data-anchor]')?.dataset.anchor)}
  async function save(ref,body){const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...wireSelection(ref),body})});if(!r.ok){const data=await r.json().catch(()=>({}));throw Error(data.error||'笔记未保存，请重试。')}const rows=await r.json();version.current++;setList(rows);err('');const ids=rows.filter(n=>n.anchor===ref.anchor&&n.quote===ref.quote&&n.start===ref.start).map(n=>n.id);open({mode:'read',ids,anchor:ref.anchor,ref})}
  function askDelete(note){if(note.mine){setDeleteError('');setTarget(note)}}
  async function remove(){
    if(!target||deleting)return;setDeleting(true);setDeleteError('');
    try{const r=await fetch(api+'/'+target.id,{method:'DELETE'});if(!r.ok){const data=await r.json().catch(()=>({}));throw Error(data.error||'未能删除，请重试。')}
      const rows=await r.json();version.current++;setList(rows);err('');
      open(p=>{if(p?.mode!=='read')return p;const ids=p.ids.filter(id=>rows.some(n=>n.id===id));return ids.length?{...p,ids}:null});setTarget(null);
    }catch(e){setDeleteError(e.message||'未能删除，请重试。')}finally{setDeleting(false)}
  }
  const card=panel?<NoteCard key={panel.mode+'-'+panel.anchor+'-'+(panel.ids||panel.ref?.start)} panel={panel} notes={list||[]} onClose={()=>open(null)} onAdd={compose} onSave={save} onDelete={askDelete}/>:null;
  return <div className="study-layout">{compact&&outline}<article ref={paper} onClick={activate} onKeyDown={activate} onPointerDownCapture={e=>{
    if(e.pointerType==='mouse'&&e.button===0&&!picker.current?.contains(e.target)){selectingMouse.current=e.pointerId;select(null)}
  }}>
    <Paper withBorder p="lg"><Text size="sm" c="dimmed">{ch.number?'章节正文':ch.section}</Text><AnnotatedBlock block={titleBlock} notes={grouped.get('title')} title/>{panel?.anchor==='title'&&card}
      <Divider my="sm"/><ReadingBody page={ch} {...content} grouped={grouped} activeAnchor={panel?.anchor} card={card}/>
      {error&&<Alert color="red" title={error}><Button variant="light" onClick={()=>reload(n=>n+1)}>重试</Button></Alert>}
    </Paper>
    {sel&&<Popover key={[sel.left,sel.top,sel.width,sel.height].join(':')} opened position="right" offset={6} withArrow shadow="sm" withRoles={false} withinPortal={false} hideDetached transitionProps={{duration:0}} onDismiss={()=>select(null)}>
      <Popover.Target><span aria-hidden="true" className="selection-anchor" style={{left:sel.left,top:sel.top,width:sel.width,height:sel.height}}/></Popover.Target>
      <Popover.Dropdown ref={picker} p={4} onMouseDown={e=>e.preventDefault()}><Group gap={4} wrap="nowrap" role="group" aria-label="所选原文操作"><Button leftSection={<Icon name="note"/>} onClick={()=>compose(sel.ref)}>写笔记</Button><Button variant="light" onClick={()=>{setChatRef(sel.ref);setTab('chat');resetSelection()}}>问 AI</Button></Group></Popover.Dropdown>
    </Popover>}
  </article><aside ref={toolsRef} aria-label="学习工具" className="study-tools">{!compact&&outline}<Paper withBorder p="sm" className="tools-card"><Tabs value={tab} onChange={v=>{if(v==='lab')setLabOpened(true);setTab(v)}} keepMounted keepMountedMode="display-none" className="tool-tabs">
    <Tabs.List aria-label="学习工具">{tabs.filter(([k])=>ch.tools.includes(k)).map(([k,v])=><Tabs.Tab key={k} value={k}>{v}</Tabs.Tab>)}</Tabs.List>
    <Tabs.Panel value="chat" pt="sm" className="tool-panel chat-tab"><ChatPanel page={ch} reference={chatRef} setReference={setChatRef}/></Tabs.Panel>
    {ch.tools.includes('lab')&&<Tabs.Panel value="lab" pt="sm" className="tool-panel">{labOpened&&<React.Suspense fallback={<Text role="status" size="sm">正在打开编辑器…</Text>}><LabPanel chapter={ch.number}/></React.Suspense>}</Tabs.Panel>}
    <Tabs.Panel value="note" pt="md" className="tool-panel"><Stack gap="sm"><Title order={3} size="h5">本页笔记</Title><Text size="sm" c="dimmed">选中正文后点「写笔记」，也可以跨段选择。笔记对本站读者公开，点任一处高亮即可查看。</Text>
      {error?<Alert color="red" title={error}><Button variant="light" onClick={()=>reload(n=>n+1)}>重新读取</Button></Alert>:list===null?<Group role="status"><Loader size="sm"/>正在读取笔记…</Group>:!list.length?<Text c="dimmed" size="sm">还没有可见笔记。</Text>:list.map(n=><Stack gap="xs" key={n.id}><Divider/><NoteByline note={n} onDelete={askDelete}/>{n.quote&&<><Blockquote>{n.quote}</Blockquote><Anchor href={'#anchor-'+n.anchor} onClick={()=>showNotes([n.id])}>查看原文</Anchor></>}<Text className="message-text">{n.body}</Text></Stack>)}
    </Stack></Tabs.Panel>
  </Tabs></Paper></aside>
    <Modal opened={!!target} onClose={()=>{if(!deleting)setTarget(null)}} title="删除这条笔记？" centered closeButtonProps={{'aria-label':'关闭'}} closeOnEscape={!deleting} closeOnClickOutside={!deleting}>
      <Stack><Text>删除后无法恢复，其他读者的笔记不会受影响。</Text>{target&&<Blockquote>{target.body.slice(0,100)}{target.body.length>100?'…':''}</Blockquote>}{deleteError&&<Alert color="red">{deleteError}</Alert>}
      <Group justify="flex-end"><Button variant="default" data-autofocus disabled={deleting} onClick={()=>setTarget(null)}>取消</Button><Button color="red" loading={deleting} onClick={remove}>确认删除</Button></Group></Stack>
    </Modal>
  </div>;
}
export function Workspace({ch,page}){
  return <><Group mb="lg" justify="space-between"><Title order={1}>{ch.title}</Title>{ch.exam&&<Box component="nav" aria-label="章节模式"><Button.Group>{[['study','学习',ch.path],['exam','考试',ch.exam]].map(([k,v,path])=><Button component="a" href={path} key={k} aria-current={page===k?'page':undefined} variant={page===k?'filled':'default'}>{v}</Button>)}</Button.Group></Box>}</Group>
    {page==='exam'?<><Exam ch={ch}/><ChatLauncher page={ch} mode="exam"/></>:<Study ch={ch}/>}</>;
}
