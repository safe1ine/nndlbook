import React,{useEffect,useRef,useState} from 'react';
import {Button,Group,NativeSelect,Text} from '@mantine/core';
import {EditorState} from '@codemirror/state';
import {EditorView,keymap,lineNumbers} from '@codemirror/view';
import {defaultHighlightStyle,indentUnit,syntaxHighlighting} from '@codemirror/language';
import {defaultKeymap,history,historyKeymap,indentWithTab} from '@codemirror/commands';
import {python} from '@codemirror/lang-python';
import {catalog} from './catalog.mjs';
import {sources} from './sources';

const states={idle:'',loading:'正在加载…',running:'运行中',done:'已完成',error:'运行失败',stopped:'已停止'};
export default function LabPanel({chapter}){
  return <FileWorkspace key={chapter} files={catalog[chapter]}/>;
}
const empty={status:'idle',output:'',plots:[]};
function FileWorkspace({files}){
  const host=useRef(null),editor=useRef(null),job=useRef(null);
  const drafts=useRef(new Map());
  const [name,select]=useState(files[0].name),[results,setResults]=useState({});
  const file=files.find(f=>f.name===name),{status,output,plots}=results[name]||empty;
  const busy=status==='loading'||status==='running';
  function change(fn){setResults(prev=>({...prev,[name]:fn(prev[name]||empty)}))}
  useEffect(()=>{
    const view=new EditorView({parent:host.current,state:drafts.current.get(name)||EditorState.create({
      doc:sources[name],extensions:[lineNumbers(),history(),python(),indentUnit.of('    '),EditorState.readOnly.of(!!file.reference),
        EditorView.lineWrapping,syntaxHighlighting(defaultHighlightStyle),keymap.of([...defaultKeymap,...historyKeymap,indentWithTab]),
        EditorView.contentAttributes.of({'aria-label':'Python 代码编辑器',spellcheck:'false'})]
    })});editor.current=view;
    return()=>{drafts.current.set(name,view.state);const last=job.current;job.current=null;last?.stop?.();editor.current=null;view.destroy()};
  },[name,file]);
  function stop(){const last=job.current;job.current=null;last?.stop?.();change(r=>({...r,status:'stopped'}))}
  async function run(){
    if(job.current||!editor.current||file.reference)return;
    const code=editor.current.state.doc.toString(),task={};job.current=task;change(()=>({...empty,status:'loading'}));
    try{
      const {runPython}=await import('./runtime');if(job.current!==task)return;
      const modules={...sources};for(const [path,state] of drafts.current)modules[path]=state.doc.toString();modules[name]=code;
      task.stop=runPython({code,filename:name,packages:file.packages,modules},e=>{
        if(job.current!==task)return;
        if(e.type==='output'){change(r=>({...r,output:r.output+e.text}));return}
        if(e.type==='plot'){change(r=>({...r,plots:[...r.plots,e.png]}));return}
        if(e.type!=='running')job.current=null;
        change(r=>({...r,status:e.type,output:e.type==='error'?[r.output.trimEnd(),e.text].filter(Boolean).join('\n'):r.output}));
      },{long:file.long});
    }catch{if(job.current===task){job.current=null;change(()=>({...empty,status:'error',output:'实验环境加载失败，请刷新页面后重试。'}))}}
  }
  const hint=file.reference?'原书使用 Theano，此文件仅供对照。选择 network3.py 可查看 NumPy 移植版。':file.long?'运行时间可能较长，可随时停止。':'运行上方文件，在这里查看结果。';
  return <div className="lab-panel">
    <div className="lab-source" onKeyDownCapture={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();run()}}}>
      <Group justify="space-between" gap="xs" wrap="nowrap">{files.length>1?
        <NativeSelect size="xs" className="lab-files" aria-label="选择实验文件" value={name} disabled={busy} onChange={e=>select(e.currentTarget.value)} data={files.map(f=>({value:f.name,label:f.name+' · '+f.title}))}/>:
        <Text fw={600} size="sm" truncate>{name}</Text>}
        {busy?<Button size="compact-sm" variant="light" onClick={stop}>停止</Button>:<Button size="compact-sm" disabled={file.reference} onClick={run} title="运行代码（Ctrl / ⌘ + Enter）">运行</Button>}
      </Group><div className="lab-editor" ref={host}/>
    </div>
    <section className="lab-result" aria-label="运行输出"><Group justify="space-between" gap="xs"><Text fw={600} size="sm">运行输出</Text><Text size="xs" c={status==='error'?'red':'dimmed'} role="status">{states[status]}</Text></Group>
      <div className="lab-output" tabIndex={0} data-empty={(!output&&!plots.length)||undefined}>{output||(!plots.length&&({idle:hint,running:'正在执行，结果会显示在这里。',done:'文件已执行，没有输出。',stopped:'未产生输出。'}[status]||''))}{plots.map((png,i)=><img key={i} src={'data:image/png;base64,'+png} alt={file.title+' · 图 '+(i+1)}/>)}</div>
    </section>
  </div>;
}
