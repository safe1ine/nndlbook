self.onmessage=async({data:{base,code,modules,mnistFiles,filename='experiment.py',packages=[]}})=>{
  const bytes=[];let written=0,last=-Infinity,truncated=false;
  const decoder=new TextDecoder();
  function flush(final=false){
    const text=decoder.decode(new Uint8Array(bytes),{stream:!final});bytes.length=0;
    if(text)self.postMessage({type:'output',text});last=performance.now();
  }
  function write(chunk){
    if(truncated)return chunk.length;
    for(const c of chunk){
      if(++written>32768){flush(true);self.postMessage({type:'output',text:'\n（输出已截断）\n'});truncated=true;break}
      bytes.push(c);if(bytes.length>=2048||(c===10&&performance.now()-last>40))flush();
    }
    return chunk.length;
  }
  try{
    importScripts(base+'pyodide.js');
    const py=await self.loadPyodide({indexURL:base,packageBaseUrl:base,packages:['numpy',...packages],stdin:()=>null});
    const fs=py.FS;for(const [name,source] of Object.entries(modules))fs.writeFile(name,source);
    fs.mkdirTree('mnist');for(const name of mnistFiles){
      if(!fs.analyzePath('mnist/'+name).exists)fs.createLazyFile('mnist',name,base+'mnist/'+name,true,false);
    }
    py.globals.set('__file__',fs.cwd()+'/'+filename);
    if(packages.includes('matplotlib')){
      let plots=0;py.globals.set('_emit_lab_plot',png=>{if(plots<10&&png.length<=1400000){plots++;self.postMessage({type:'plot',png})}});
      py.runPython([
        'import matplotlib; matplotlib.use("Agg")',
        'import matplotlib.pyplot as _plt',
        'def _lab_show(*args, **kwargs):',
        '    import base64, io',
        '    for n in _plt.get_fignums():',
        '        fig = _plt.figure(n)',
        '        buf = io.BytesIO(); fig.savefig(buf, format="png", dpi=95)',
        '        _emit_lab_plot(base64.b64encode(buf.getvalue()).decode("ascii"))',
        '        _plt.close(fig)',
        '_plt.show = _lab_show'
      ].join('\n'));
    }
    py.setStdout({write});py.setStderr({write});self.postMessage({type:'running'});
    try{py.runPython(code,{filename})}finally{py.runPython('import sys; sys.stdout.flush(); sys.stderr.flush()')}
    flush(true);self.postMessage({type:'done'});
  }catch(error){flush(true);self.postMessage({type:'error',text:String(error?.message||error).slice(0,4000)})}
};
