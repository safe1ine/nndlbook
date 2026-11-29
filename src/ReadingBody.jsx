import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Accordion,Alert,Anchor,Button,Checkbox,Group,Loader,Paper,Stack,Text} from '@mantine/core';
import {Icon} from './Art';
import {AnnotatedBlock} from './Annotations';
const source='https://github.com/zhanggyb/nndl';
function FirstCredits(){return <Accordion><Accordion.Item value="credits"><Accordion.Control>译文来源与版本说明</Accordion.Control><Accordion.Panel><Stack gap="xs" fz="sm"><p>原著：Michael A. Nielsen，《Neural Networks and Deep Learning》，Determination Press，2015。<Anchor target="_blank" rel="noopener noreferrer" href="https://web.archive.org/web/20260111193812/http://neuralnetworksanddeeplearning.com/chap1.html">对照英文第一章</Anchor>。</p><p>中文底本：Freeman Zhang 整理的<Anchor target="_blank" rel="noopener noreferrer" href={source+'/blob/62a02f7dca3964c4afdc1506a75fa92f97228000/chap1.tex'}>第一章译文</Anchor>；译本项目亦采纳了 Xiaohu Zhu 的译稿。原书及中译本依 <Anchor target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by-nc/3.0/">CC BY-NC 3.0</Anchor> 使用。本站转换为网页排版，展开术语，重绘两幅函数图，并保留照片署名脚注。未做出版级审校。</p><p>原章代码依 <Anchor target="_blank" rel="noopener noreferrer" href="/book/ch1/code-license.txt">MIT 许可</Anchor> 收录。示例为 Python 2；文中准确率是作者当年的实验结果，不是本站重新训练的成绩。</p></Stack></Accordion.Panel></Accordion.Item></Accordion>}
const extras={'about-the-book':'about','exercises-and-problems':'exercises_and_problems','simple-algorithm-for-intelligence':'sai','acknowledgements':'acknowledgements','faq':'faq'};
function Credits({page}){
 if(page.number===1)return <FirstCredits/>;
 const stem=page.number?'chap'+page.number:extras[page.key];
 return <Accordion><Accordion.Item value="credits"><Accordion.Control>来源与版本说明</Accordion.Control><Accordion.Panel><Stack gap="xs" fz="sm"><p>原著：Michael A. Nielsen，《Neural Networks and Deep Learning》，Determination Press，2015。<Anchor target="_blank" rel="noopener noreferrer" href={'https://web.archive.org/web/20260111193812/http://neuralnetworksanddeeplearning.com/'+stem+'.html'}>对照英文页面</Anchor>。</p>
 {page.key==='faq'?<p>本页据作者的英文常见问题补译，保留作者当时的答复。“没有 PDF 版”指作者本人的出版计划，并非指读者制作的非官方版本。</p>:<p>采用 Freeman Zhang 与 Xiaohu Zhu 等人翻译、整理的<Anchor target="_blank" rel="noopener noreferrer" href={source+'/blob/62a02f7dca3964c4afdc1506a75fa92f97228000/'+stem+'.tex'}>中文底本</Anchor>，本站转换为可批注的网页。{[3,4].includes(page.number)&&'本章按译本以静态图呈现原书中的交互演示。'}</p>}
 <p>书籍内容按 <Anchor target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by-nc/3.0/">CC BY-NC 3.0</Anchor> 用于非商业学习，未做出版级审校。{page.number&&<>配套代码保留原书版本（<Anchor target="_blank" rel="noopener noreferrer" href="/book/ch1/code-license.txt">MIT 许可</Anchor>）；文中的软件环境和实验结果均属原书年代。</>}</p></Stack></Accordion.Panel></Accordion.Item></Accordion>;
}
export function useReadingContent(page){
 const [blocks,load]=useState(null),[error,setError]=useState(false),[attempt,retry]=useState(0);
 useEffect(()=>{let active=true;setError(false);fetch('/api/pages/'+page.key+'/content').then(r=>{if(!r.ok)throw Error();return r.json()}).then(v=>{if(active)load(v)}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[page.key,attempt]);
 return {blocks,error,retry};
}
export const ReadingOutline=React.memo(function ReadingOutline({page,blocks,error,compact,includeChildren,setIncludeChildren}){
 const label=page.number?'本章目录':'本页目录';
 const [expanded,setExpanded]=useState(false),visible=!compact||expanded,linksId='outline-'+page.key;
 const [current,setCurrent]=useState(null),listRef=useRef(null);
 const sections=useMemo(()=>{const groups=[];for(const b of blocks||[]){
   if(b.kind==='section')groups.push({heading:b,children:[]});
   else if(b.kind==='h3')groups.at(-1)?.children.push(b);
 }return groups},[blocks]);
 useEffect(()=>{
   const headings=sections.flatMap(s=>includeChildren?[s.heading,...s.children]:[s.heading]).map(b=>document.getElementById('anchor-'+b.id)).filter(Boolean);
   if(!headings.length){setCurrent(null);return}
   const header=document.querySelector('.site-header'),article=headings[0].closest('article');let frame=0;
   function update(){
     frame=0;
     const line=(header?.getBoundingClientRect().bottom||0)+(parseFloat(getComputedStyle(headings[0]).scrollMarginTop)||0)+1;
     let lo=0,hi=headings.length;
     while(lo<hi){const mid=(lo+hi)>>>1;if(headings[mid].getBoundingClientRect().top<=line)lo=mid+1;else hi=mid}
     const atEnd=window.scrollY>0&&window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-1;
     setCurrent(headings[atEnd?headings.length-1:Math.max(0,lo-1)].id);
   }
   function schedule(){if(!frame)frame=requestAnimationFrame(update)}
   update();const observer=new ResizeObserver(schedule);if(header)observer.observe(header);if(article)observer.observe(article);
   window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);
   return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule)};
 },[sections,includeChildren]);
 useEffect(()=>{
   const list=listRef.current,link=list?.querySelector('[aria-current="location"]');if(!visible||!link)return;
   const row=link.getBoundingClientRect(),box=list.getBoundingClientRect();
   if(row.top<box.top)list.scrollTop+=row.top-box.top;else if(row.bottom>box.bottom)list.scrollTop+=row.bottom-box.bottom;
 },[current,visible,includeChildren]);
 const locationFor=id=>current==='anchor-'+id?'location':undefined;
 const hasChildren=sections.some(s=>s.children.length>0);
 const links=<div className="outline-links" ref={listRef} id={linksId} hidden={!visible}>{error?<Text c="dimmed" size="sm">正文未能读取，暂时无法显示目录。</Text>:!blocks?<Text c="dimmed" size="sm" role="status">正在读取目录…</Text>:sections.length?<ol className="outline-list">
   {sections.map(({heading,children})=><li key={heading.id}><a className="outline-major" aria-current={locationFor(heading.id)} href={'#anchor-'+heading.id}>{heading.text}</a>
     {includeChildren&&children.length>0&&<ul className="outline-children">{children.map(b=><li key={b.id}><a aria-current={locationFor(b.id)} href={'#anchor-'+b.id}>{b.text}</a></li>)}</ul>}
   </li>)}
 </ol>:<Anchor size="sm" href="#anchor-title">正文开头</Anchor>}</div>;
 return <Paper component="nav" aria-label={label} withBorder p="sm" className="reading-outline">
   <header className="outline-header" data-open={visible||undefined}>
     <Text component="h2" size="sm" fw={600} className="outline-title">{compact?<button type="button" aria-expanded={expanded} aria-controls={linksId} aria-label={label+'：'+page.title} onClick={()=>setExpanded(v=>!v)}><Icon name="chevron" size={14}/>{page.title}</button>:page.title}</Text>
     <Checkbox size="xs" label="包含子标题" checked={hasChildren&&includeChildren} disabled={!hasChildren} onChange={e=>setIncludeChildren(e.currentTarget.checked)}/>
   </header>{links}
 </Paper>;
});
export const ReadingBody=React.memo(function ReadingBody({page,blocks,error,retry,grouped,activeAnchor,card}){
 useEffect(()=>{if(blocks&&location.hash){let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{return}document.getElementById(id)?.scrollIntoView()}},[blocks]);
 if(error)return <Alert color="red" title="正文未能读取"><Button variant="light" onClick={()=>retry(attempt+1)}>重试</Button></Alert>;if(!blocks)return <Group role="status"><Loader size="sm"/>正在读取正文…</Group>;
 return <div><Credits page={page}/>{blocks.map(b=><React.Fragment key={b.id}><AnnotatedBlock block={b} notes={grouped.get(b.id)}/>{activeAnchor===b.id&&card}</React.Fragment>)}</div>;
});
