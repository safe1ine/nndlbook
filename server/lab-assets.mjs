import {readFile,stat} from 'node:fs/promises';
import {mnistFiles} from '../shared/mnist-files.mjs';
import {bookPackages} from '../shared/lab-packages.mjs';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url),core=dirname(require.resolve('pyodide'));
const packages=bookPackages(require(join(core,'pyodide-lock.json')));
const wheels=fileURLToPath(new URL('../vendor/pyodide/',import.meta.url));
const mnist=new Map(mnistFiles.map(file=>['mnist/'+file,fileURLToPath(new URL('../src/lab/mnist/'+file,import.meta.url))]));
const assets=new Map([
  ['pyodide.js','text/javascript'],['pyodide.asm.js','text/javascript'],['pyodide.asm.wasm','application/wasm'],
  ['python_stdlib.zip','application/zip'],['pyodide-lock.json','application/json'],...Array.from(packages,file=>[file,'application/octet-stream'])
]);
export async function labAsset(req,res,name,json){
  if(mnist.has(name)&&['GET','HEAD'].includes(req.method)){
    const file=mnist.get(name),{size}=await stat(file);
    const data=req.method==='GET'?await readFile(file):undefined;
    res.writeHead(200,{'Content-Type':'application/gzip','Content-Length':size,'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=86400'});
    return res.end(data);
  }
  if(req.method!=='GET'||!assets.has(name))return json(res,404,{error:'运行资源不存在。'});
  const data=await readFile(join(packages.has(name)?wheels:core,name));
  // Only these public interpreter files are readable from the opaque sandbox.
  res.writeHead(200,{'Content-Type':assets.get(name),'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=86400'});
  res.end(data);
}
