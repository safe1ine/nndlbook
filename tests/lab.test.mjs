import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {loadPyodide} from 'pyodide';
import {catalog} from '../src/lab/catalog.mjs';
import {bookPackages} from '../shared/lab-packages.mjs';
import {mnistFiles} from '../shared/mnist-files.mjs';

test('实验使用本地 NumPy 运行原书网络、六章示例，保留报错与输出上限',async()=>{
  const events=[];
  const vendor=new URL('../vendor/pyodide/',import.meta.url),manifest=JSON.parse(await readFile(new URL('../node_modules/pyodide/pyodide-lock.json',import.meta.url),'utf8'));
  const numpy=manifest.packages.numpy,files=bookPackages(manifest);
  for(const item of Object.values(manifest.packages).filter(p=>files.has(p.file_name))){
    assert.equal(createHash('sha256').update(await readFile(new URL(item.file_name,vendor))).digest('hex'),item.sha256,item.name);
  }
  const py=await loadPyodide({packageCacheDir:fileURLToPath(vendor),packages:['numpy']});
  const self={postMessage:e=>events.push(e),loadPyodide:async opts=>{await py.loadPackage(opts.packages);return py}};
  const network=await readFile(new URL('../src/lab/network.py',import.meta.url),'utf8');
  const modules={'network.py':network,'mnist_loader.py':await readFile(new URL('../src/lab/mnist_loader.py',import.meta.url),'utf8')};
  for(const f of Object.values(catalog).flat()){
    if(!modules[f.name])modules[f.name]=await readFile(new URL('../src/lab/book/'+f.name,import.meta.url),'utf8');
    if(!f.reference)py.runPython('compile('+JSON.stringify(modules[f.name])+', '+JSON.stringify(f.name)+', "exec")');
  }
  py.FS.mkdirTree('mnist');for(const file of mnistFiles)py.FS.writeFile('mnist/'+file,await readFile(new URL('../src/lab/mnist/'+file,import.meta.url)));
  runInNewContext(await readFile(new URL('../src/lab/python-worker.js',import.meta.url),'utf8'),{self,importScripts(){},TextDecoder,performance});
  async function run(code,packages=[]){
    events.length=0;await self.onmessage({data:{code,packages,base:'',mnistFiles,modules}});
    return {last:events.at(-1),output:events.filter(e=>e.type==='output').map(e=>e.text).join('')};
  }
  assert.match(network,/net\.SGD\(training_data, 30, 10, 3\.0, test_data=test_data\)/);
  const train=await run([
    'import numpy as np, network, mnist_loader',
    'training, validation, test = mnist_loader.load_data_wrapper()',
    'assert (len(training), len(validation), len(test)) == (50000, 10000, 10000)',
    'assert training[0][0].shape == (784, 1) and training[0][1].shape == (10, 1)',
    'assert np.argmax(training[0][1]) == 5 and validation[0][1] == 3 and test[0][1] == 7',
    'net = network.Network([784, 30, 10])',
    'old = net.weights[0].copy()',
    'net.SGD(training[:10], 1, 10, 3.0, test_data=test)',
    'assert not np.array_equal(old, net.weights[0])',
    'print(np.__version__)'
  ].join('\n'));
  assert.equal(train.last.type,'done',train.last.text);assert.match(train.output,/Epoch 0: \d+ \/ 10000\n/);assert.ok(train.output.includes(numpy.version));
  const plot=await run(modules['approximate_function.py'],['matplotlib']);assert.equal(plot.last.type,'done',plot.last.text);
  assert.ok(events.some(e=>e.type==='plot'&&Buffer.from(e.png,'base64').subarray(1,4).toString()==='PNG'));
  const cnn=await run([
    'from network3 import Network, ConvPoolLayer, FullyConnectedLayer, SoftmaxLayer',
    'from expand_mnist import ExpandedImages',
    'x = np.zeros((1,784), dtype=np.float32); x[0,29]=1',
    'images=ExpandedImages(x,np.arange(5))',
    'assert images[:].argmax(axis=1).tolist()==[29,57,1,30,28]',
    'x=np.stack([v.ravel() for v,_ in training[:10]]); y=np.array([v.argmax() for _,v in training[:10]])',
    'conv=ConvPoolLayer((2,1,5,5),(10,1,28,28)); net=Network([conv,FullyConnectedLayer(2*12*12,8),SoftmaxLayer(8,10)],10)',
    'before=conv.w.copy(); net.SGD((x,y),2,10,0.1,(x,y),(x,y)); assert not np.array_equal(conv.w,before)',
    'from sklearn import svm',
    'assert len(svm.SVC(gamma="auto").fit(x,y).predict(x))==len(y)'
  ].join('\n'),['scikit-learn']);assert.equal(cnn.last.type,'done',cnn.last.text);assert.match(cnn.output,/Epoch 1:/);
  const bad=await run('print("开始", end="")\n1 / 0');assert.equal(bad.output,'开始');assert.equal(bad.last.type,'error');assert.match(bad.last.text,/ZeroDivisionError/);
  const long=await run('print("x" * 40000)');assert.equal(long.last.type,'done');assert.ok(long.output.length<34000);assert.match(long.output,/输出已截断/);
});
