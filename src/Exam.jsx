import React,{useEffect,useRef,useState} from 'react';
import {Alert,Anchor,Badge,Button,Divider,Group,Modal,Paper,Radio,Stack,Tabs,Text,Textarea,Title} from '@mantine/core';

const kinds={choice:{name:'选择题',count:3},short:{name:'问答题',count:2}};
function ExamSet({chapter,type}){
  const choice=type==='choice',kind=kinds[type],api='/api/pages/'+chapter.key+'/exam';
  const [paper,setPaper]=useState(null),[answers,setAnswers]=useState([]),[result,setResult]=useState(null),[busy,setBusy]=useState(''),[error,setError]=useState(''),[replace,confirmReplace]=useState(false);
  const request=useRef(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  async function run(action){
    if(request.current)return;const ctl=new AbortController();request.current=ctl;setBusy(action);setError('');confirmReplace(false);
    try{
      const generating=action==='generate';const r=await fetch(api+(generating?'':'/submit'),{method:'POST',headers:{'Content-Type':'application/json'},signal:ctl.signal,body:JSON.stringify(generating?{type}:{id:paper.id,answers})});
      const data=await r.json();if(!r.ok)throw Error(data.error||'请求未完成，请重试。');
      if(generating){setPaper(data);setAnswers(data.questions.map(()=>choice?null:''));setResult(null)}else setResult(data);
    }catch(e){if(!ctl.signal.aborted)setError(e.message||'连接失败，请重试。')}finally{if(request.current===ctl){request.current=null;setBusy('')}}
  }
  const completed=answers.filter(v=>choice?Number.isInteger(v):typeof v==='string'&&v.trim()).length;
  function change(i,value){setAnswers(a=>a.map((v,k)=>k===i?value:v))}
  return <Stack gap="lg"><Group justify="space-between" align="center"><div><Title order={2} size="h4">本章{kind.name}</Title><Text size="sm" c="dimmed">每套 {kind.count} 道。{choice?'提交后查看得分、解析和出处。':'提交后对照参考要点，不自动评分。'}</Text></div>
    <Button loading={busy==='generate'} disabled={busy==='submit'} variant={paper?'light':'filled'} onClick={()=>paper&&!result&&completed?confirmReplace(true):run('generate')}>{paper?'换一套题':'随机生成题目'}</Button></Group>
    {busy==='generate'&&<Text role="status" size="sm" c="dimmed">AI 正在根据本章原文出题…</Text>}{error&&<Alert color="red" title="未能完成">{error}</Alert>}
    {!paper&&!busy&&!error&&<Text size="sm">点击「随机生成题目」开始，进入页面不会调用模型。</Text>}
    {paper&&<>{result?<Alert color={choice?'blue':'teal'} title={choice?'本次得分：'+result.score+' / '+result.total:'已提交 · 对照参考要点自评'}>参考答案由 AI 根据本章材料生成；如有疑问，可打开题目下方的教材原文核对。</Alert>:<Text size="sm" c="dimmed" role="status">已作答 {completed} / {paper.questions.length}</Text>}
    {paper.questions.map((q,i)=>{const review=result?.reviews[i];return <Paper key={paper.id+'-'+i} withBorder p="md"><Stack gap="sm"><Group><Badge variant="light">第 {i+1} 题</Badge>{review&&choice&&<Badge color={review.answer===review.correct?'teal':'orange'}>{review.answer===review.correct?'答对':'答错'}</Badge>}</Group><Text fw={600} className="message-text">{q.prompt}</Text>
      {choice?<Radio.Group aria-label={'第 '+(i+1)+' 题的选项'} value={answers[i]==null?'':String(answers[i])} onChange={v=>change(i,Number(v))}><Stack gap="xs">{q.options.map((o,j)=><Radio key={j} value={String(j)} label={String.fromCharCode(65+j)+'. '+o} disabled={!!busy||!!result}/>)}</Stack></Radio.Group>:<Textarea label="你的作答" rows={3} maxLength={2000} disabled={!!busy} readOnly={!!result} value={answers[i]||''} onChange={e=>change(i,e.currentTarget.value)}/>}
      {review&&<><Divider/><Text fw={600} size="sm">{choice?'正确答案：'+String.fromCharCode(65+review.correct):'参考要点'}</Text><Text size="sm" className="message-text">{review.explanation}</Text><Anchor href={review.source.href} target="_blank" rel="noopener noreferrer" size="sm" title={review.source.excerpt}>回看原文：{review.source.label}</Anchor></>}
    </Stack></Paper>})}{!result&&<Group><Button disabled={!!busy||completed!==paper.questions.length} loading={busy==='submit'} onClick={()=>run('submit')}>提交答案</Button></Group>}</>}
    <Modal opened={replace} onClose={()=>confirmReplace(false)} title="更换试卷？" centered closeButtonProps={{'aria-label':'关闭'}}><Text>新试卷生成后会替换当前试题和未提交的作答。</Text><Group justify="flex-end" mt="md"><Button variant="default" onClick={()=>confirmReplace(false)}>继续作答</Button><Button onClick={()=>run('generate')}>确认换题</Button></Group></Modal>
  </Stack>;
}
export function Exam({ch}){
  return <Paper withBorder p="lg"><Tabs defaultValue="choice" keepMounted keepMountedMode="display-none"><Tabs.List aria-label="考试题型">{Object.entries(kinds).map(([k,v])=><Tabs.Tab value={k} key={k}>{v.name}</Tabs.Tab>)}</Tabs.List>
    {Object.keys(kinds).map(k=><Tabs.Panel key={k} value={k} pt="lg"><ExamSet chapter={ch} type={k}/></Tabs.Panel>)}
  </Tabs></Paper>;
}
