import React,{memo,useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Badge,Blockquote,Box,Button,ColorSwatch,Divider,Group,Paper,Stack,Text,Textarea,Title,Typography} from '@mantine/core';
import {segments} from './noteRanges.mjs';
import {resolveSelection} from '../shared/selection.mjs';
import {highlightBookHtml} from './codeHighlight.mjs';

const EMPTY=[];
function authorInk(author){return 'hsl('+((Number.isSafeInteger(author)?author:1)*137.508+82)%360+' 72% 42%)'}
export function NoteByline({note,onDelete}){
  return <Group justify="space-between" gap="xs"><Badge variant="light" color="gray" leftSection={<ColorSwatch size={10} color={authorInk(note.author)}/>}>读者 {note.author}{note.mine?'（我）':''}</Badge>{note.mine?<Button size="compact-xs" variant="light" color="red" onClick={()=>onDelete(note)}>删除</Button>:null}</Group>;
}
function decorate(block,notes,html){
  const tpl=document.createElement('template');
  if(html)tpl.innerHTML=html;else tpl.content.append(document.createTextNode(block.text));
  if(!notes.length)return tpl.innerHTML;
  const ranges=segments(tpl.content.textContent,notes);
  if(!ranges.length)return tpl.innerHTML;
  const walker=document.createTreeWalker(tpl.content,NodeFilter.SHOW_TEXT),nodes=[];
  for(let n=walker.nextNode();n;n=walker.nextNode())nodes.push(n);
  const authorById=new Map(notes.map(n=>[n.id,n.author]));
  function identify(el,ids){
    const authors=[...new Set(ids.map(id=>authorById.get(id)))].sort((a,b)=>a-b);
    el.dataset.notes=ids.join(',');el.setAttribute('role','button');el.tabIndex=0;el.setAttribute('tabindex','0');
    el.setAttribute('title',authors.map(n=>'读者 '+n).join('、')+' · 查看笔记');el.classList.add('ink-note');
    const stripes=authors.map((n,i)=>authorInk(n)+' '+100*i/authors.length+'% '+100*(i+1)/authors.length+'%');
    el.style.setProperty('--ink',authorInk(authors[0]));
    if(authors.length>1)el.style.setProperty('--ink-stripe','linear-gradient(to right, '+stripes.join(', ')+')');
  }
  let offset=0;
  for(const node of nodes){
    const text=node.data,left=offset;offset+=text.length;
    const hits=ranges.filter(r=>r.start<offset&&r.end>left);if(!hits.length)continue;
    // MathML token elements must keep their native children and layout.
    if(node.parentElement?.closest('math')){identify(node.parentElement,[...new Set(hits.flatMap(h=>h.ids))]);continue}
    const fragment=document.createDocumentFragment();let pos=0;
    for(const h of hits){const start=Math.max(0,h.start-left),end=Math.min(text.length,h.end-left);fragment.append(text.slice(pos,start));const mark=document.createElement('mark');mark.textContent=text.slice(start,end);identify(mark,h.ids);fragment.append(mark);pos=end}
    fragment.append(text.slice(pos));node.replaceWith(fragment);
  }
  return tpl.innerHTML;
}
export const AnnotatedBlock=memo(function AnnotatedBlock({block,notes=EMPTY,title=false}){
  const baseHtml=useMemo(()=>highlightBookHtml(block.html),[block]);
  const html=useMemo(()=>notes.length||!baseHtml?decorate(block,notes,baseHtml):baseHtml,[block,notes,baseHtml]);
  const anchorProps={id:'anchor-'+block.id,'data-anchor':block.id,dangerouslySetInnerHTML:{__html:html}};
  if(title)return <Typography><h2 {...anchorProps}/></Typography>;
  return <Typography {...anchorProps} className={'book-block block-'+block.kind}/>;
});
export function readSelection(container){
  const s=window.getSelection();if(!s?.rangeCount||s.isCollapsed)return null;
  const r=s.getRangeAt(0),blockOf=node=>(node.nodeType===1?node:node.parentElement)?.closest('[data-anchor]');
  const first=blockOf(r.startContainer),last=blockOf(r.endContainer);
  if(!first||!last||!container?.contains(first)||!container.contains(last))return null;
  function offset(block,node,index){const before=r.cloneRange();before.selectNodeContents(block);before.setEnd(node,index);return before.toString().length}
  const blocks=first===last?[first]:Array.from(container.querySelectorAll('[data-anchor]')).filter(el=>r.intersectsNode(el));
  return resolveSelection(blocks.map(el=>({id:el.dataset.anchor,text:el.textContent})),{
    anchor:first.dataset.anchor,start:offset(first,r.startContainer,r.startOffset),
    endAnchor:last.dataset.anchor,end:offset(last,r.endContainer,r.endOffset)
  });
}
export function NoteCard({panel,notes,onClose,onAdd,onSave,onDelete}){
  const [body,setBody]=useState(''),[busy,wait]=useState(false),[error,setError]=useState('');const box=useRef(null),card=useRef(null);
  useEffect(()=>{card.current?.scrollIntoView({block:'nearest'});(box.current||card.current)?.focus({preventScroll:true})},[]);
  async function save(e){e.preventDefault();if(busy||!body.trim())return;wait(true);setError('');try{await onSave(panel.ref,body.trim())}catch(e){setError(e.message||'未能保存，请重试。');wait(false)}}
  const items=notes.filter(n=>panel.ids?.includes(n.id));

  return <Paper ref={card} tabIndex={-1} withBorder className="margin-note" p="md" my="md" aria-label="原文批注" onKeyDown={e=>{if(e.key==='Escape'&&!busy){e.stopPropagation();onClose()}}}>
    <Stack gap="sm"><Group justify="space-between"><Title order={3} size="h5">{panel.mode==='write'?'写笔记':'此处的笔记'}</Title><Button size="compact-sm" variant="subtle" disabled={busy} onClick={onClose}>收起</Button></Group>
    {panel.mode==='write'?<Box component="form" onSubmit={save}><Stack gap="sm"><Blockquote>{panel.ref.quote}</Blockquote>
      <Textarea label="笔记内容" value={body} onChange={e=>setBody(e.currentTarget.value)} disabled={busy} ref={box} maxLength={2000} rows={3} placeholder="记下你对这段话的理解…"/>
      <Group justify="space-between"><Text c="dimmed" size="sm">发布后，所有本站读者都能看到这条笔记。</Text><Button type="submit" loading={busy} disabled={!body.trim()}>发布笔记</Button></Group>
      {error&&<Alert color="red">{error}</Alert>}</Stack></Box>:<>{items.map(n=><Stack key={n.id} gap="xs"><Divider/><NoteByline note={n} onDelete={onDelete}/><Blockquote>{n.quote}</Blockquote><Text className="message-text">{n.body}</Text></Stack>)}{panel.ref&&<Group><Button variant="light" onClick={()=>onAdd(panel.ref)}>在此处再写一条</Button></Group>}</>}
    </Stack></Paper>;
}
