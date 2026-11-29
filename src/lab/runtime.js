import workerMain from './python-worker.js?raw';
import {mnistFiles} from '../../shared/mnist-files.mjs';

// The opaque sandbox can read the pinned public runtime, not classroom APIs.
const base=new URL('/lab-runtime/0.28.3/',location.origin).href;
const sandboxDoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' '+base+'; worker-src data:; connect-src '+base+'"><script>'+[
  "window.addEventListener('message',e=>{",
  "if(e.source!==parent||!e.ports[0])return;const port=e.ports[0];",
  "try{const url='data:text/javascript;charset=utf-8,'+encodeURIComponent(e.data.module);",
  "const worker=new Worker(url);worker.onmessage=ev=>port.postMessage(ev.data);",
  "worker.onerror=()=>port.postMessage({type:'error',text:'无法启动 Python 运行环境。'});",
  "port.onmessage=()=>worker.terminate();",
  "worker.postMessage({base:e.data.base,...e.data.job,mnistFiles:e.data.mnistFiles});",
  "}catch{port.postMessage({type:'error',text:'浏览器未能启动实验。'})}",
  "},{once:true});</script>"
].join('');

export function runPython(job,onEvent,{long=false}={}){
  const frame=document.createElement('iframe'),channel=new MessageChannel();let closed=false,running=false,remaining=34000,plots=0,timer;
  frame.hidden=true;frame.title='实验运行环境';frame.setAttribute('sandbox','allow-scripts');
  function stop(){if(closed)return;closed=true;clearTimeout(timer);channel.port1.postMessage('stop');channel.port1.close();channel.port2.close();frame.remove()}
  function finish(event){stop();onEvent(event)}
  channel.port1.onmessage=({data})=>{
    if(closed)return;
    if(data?.type==='running'&&!running){
      running=true;clearTimeout(timer);
      if(!long)timer=setTimeout(()=>finish({type:'error',text:'运行超过 10 秒，已停止。'}),10000);
      onEvent(data);
    }
    else if(data?.type==='output'&&typeof data.text==='string'&&remaining>0){const text=data.text.slice(0,remaining);remaining-=text.length;onEvent({type:'output',text})}
    else if(data?.type==='plot'&&plots<10&&typeof data.png==='string'&&data.png.length<=1400000&&/^[A-Za-z0-9+/]+=*$/.test(data.png)){plots++;onEvent({type:'plot',png:data.png})}
    else if(data?.type==='done')finish({type:'done'});
    else if(data?.type==='error')finish({type:'error',text:String(data.text||'运行失败。').slice(0,4000)});
  };
  frame.onload=()=>{if(!closed)frame.contentWindow.postMessage({module:workerMain,base,job,mnistFiles},'*',[channel.port2])};
  timer=setTimeout(()=>finish({type:'error',text:'Python 实验依赖加载超时，请重试。'}),120000);
  frame.srcdoc=sandboxDoc;document.body.append(frame);return stop;
}
