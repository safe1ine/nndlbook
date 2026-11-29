import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Alert,Anchor,Box,Button,Container,Divider,Group,Loader,MantineProvider,Menu,Paper,Stack,Text,Title} from '@mantine/core';
import '@mantine/core/styles.css';
import {Icon} from './Art';
import {Workspace} from './workspace';
import {ChatLauncher} from './ChatPanel';
import './style.css';

function Header({pages=[],current,view}){
  const header=useRef(null);
  useLayoutEffect(()=>{
    const el=header.current,root=document.documentElement;
    const measure=()=>root.style.setProperty('--header-height',Math.ceil(el.getBoundingClientRect().height)+'px');
    measure();const observer=new ResizeObserver(measure);observer.observe(el);
    return()=>{observer.disconnect();root.style.removeProperty('--header-height')};
  },[]);
  const groups=[...new Set(pages.map(p=>p.section))];
  return <header ref={header} className="site-header"><Container size={1440} py="md"><Group justify="space-between"><Anchor href="/" c="inherit" fw={600}><Group gap="xs"><Icon name="book" size={24}/>神经网络与深度学习课堂</Group></Anchor>
    <Group component="nav" aria-label="全站导航"><Anchor href="/#chapters">全书目录</Anchor><Menu position="bottom-end" shadow="md" menuItemTabIndex={0}>
      <Menu.Target><Button variant="default" disabled={!pages.length} rightSection={<Icon name="chevron" size={14}/>}>切换章节</Button></Menu.Target>
      <Menu.Dropdown aria-label="选择篇目" className="chapter-menu">{groups.map(g=><React.Fragment key={g}><Menu.Label>{g}</Menu.Label>{pages.filter(p=>p.section===g).map(p=><Menu.Item key={p.key} component="a" href={view==='exam'&&p.exam?p.exam:p.path} aria-current={p.key===current?.key?'page':undefined}>{p.number?'第 '+p.number+' 章 · ':''}{p.title}{p.key===current?.key?'（当前）':''}</Menu.Item>)}</React.Fragment>)}</Menu.Dropdown>
    </Menu></Group></Group></Container><Divider/></header>;
}
function Catalog({pages}){
  return <Stack id="chapters" gap="lg"><Group justify="space-between" align="baseline"><Title order={1}>全书目录</Title><Text size="sm" c="dimmed">6 章正文 · 5 篇章外阅读</Text></Group>
    {[...new Set(pages.map(p=>p.section))].map(group=><Paper key={group} withBorder p="lg" component="section"><Title order={2} size="h4" mb="xs">{group}</Title>
      {pages.filter(p=>p.section===group).map((p,i)=><React.Fragment key={p.key}>{i>0&&<Divider/>}<Group py="sm" gap="md">
        <Text w={26} c="dimmed" aria-hidden="true">{p.number?String(p.number).padStart(2,'0'):<Icon name="book"/>}</Text>
        <Box flex="1 1 10rem"><Anchor href={p.path}>{p.title}</Anchor>{p.topic&&<Text c="dimmed" size="sm">{p.topic}</Text>}</Box>
        <Group gap="xs"><Button component="a" variant="light" size="xs" aria-label={(p.exam?'学习：':'阅读：')+p.title} href={p.path}>{p.exam?'学习':'阅读'}</Button>{p.exam&&<Button component="a" variant="subtle" size="xs" href={p.exam} aria-label={'考试：'+p.title}>考试</Button>}</Group>
      </Group></React.Fragment>)}</Paper>)}
  </Stack>;
}
function Home({pages}){
  useEffect(()=>{if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView()},[]);
  return <><Catalog pages={pages}/><ChatLauncher/></>;
}
function App(){
  const [state,set]=useState({});
  useEffect(()=>{fetch('/api/pages').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>set({data})).catch(()=>set({error:true}))},[]);
  const path=location.pathname,ch=state.data?.find(p=>p.path===path||p.exam===path),view=ch?.exam===path?'exam':'study';
  useEffect(()=>{if(!ch)return;localStorage.setItem('lastPage',ch.key);document.title=ch.title+' · '+(view==='exam'?'考试':ch.number?'学习':'阅读')+' · 神经网络与深度学习课堂'},[ch,view]);
  return <><a className="skip-link" href="#main">跳到主要内容</a><Header pages={state.data} current={ch} view={view}/>
    <Container size={1440} component="main" id="main" mih="75vh" py="xl">{state.error?<Alert color="red" title="目录读取失败"><Button variant="light" onClick={()=>location.reload()}>重新加载</Button></Alert>:!state.data?<Group role="status"><Loader size="sm"/>正在读取全书目录…</Group>:ch?<Workspace key={ch.key} ch={ch} page={view}/>:<Home pages={state.data}/>}</Container>
    <Container size={1440} component="footer" pb={72}><Divider mb="md"/><Text size="sm" c="dimmed">神经网络与深度学习 · 中文学习站</Text></Container></>;
}
createRoot(document.getElementById('root')).render(<MantineProvider theme={{cursorType:'pointer'}}><App/></MantineProvider>);
