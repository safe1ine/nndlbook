import http from 'node:http';
import {handleChat} from './chat.mjs';
import {handleExam} from './exam.mjs';
import {labAsset} from './lab-assets.mjs';
import {resolveSelection} from '../shared/selection.mjs';
import { randomBytes, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const chapters=JSON.parse(readFileSync(resolve(root,'content/chapters.json'),'utf8'));
const extras=JSON.parse(readFileSync(resolve(root,'content/extra-pages.json'),'utf8'));
const sections=['开始阅读前','正文六章','附录','关于本书'];
const pages=[...extras.map(p=>({...p,path:'/read/'+p.key,tools:['chat','note']})),
 ...chapters.map(ch=>({...ch,key:'chapter-'+ch.id,section:'正文六章',number:ch.id,path:'/chapters/'+ch.id+'/study',exam:'/chapters/'+ch.id+'/exam',tools:['chat','lab','note']}))
].sort((a,b)=>sections.indexOf(a.section)-sections.indexOf(b.section));
const routes=new Set(pages.flatMap(p=>p.exam?[p.path,p.exam]:[p.path]));
const contents=new Map(pages.map(page=>[page.key,JSON.parse(readFileSync(resolve(root,'content',page.key+'.json'),'utf8'))]));
const homeScope={key:'home',title:'全书目录',tools:['chat'],outline:pages.map(p=>p.title)};
const bookBlocks=pages.flatMap(p=>{let section=p.title;return contents.get(p.key).map(b=>{
  if(b.kind==='section')section=p.title+' · '+b.text;
  return {id:b.id,text:b.text,kind:b.kind,sourceLabel:section,path:p.path};
})});
const file=process.env.DB_FILE || resolve(root,'data/reading.sqlite');
if (file!==':memory:') mkdirSync(dirname(file),{recursive:true});
const db=new DatabaseSync(file);
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS readers (key TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, chapter INTEGER NOT NULL, owner TEXT NOT NULL, body TEXT NOT NULL, shared INTEGER NOT NULL, anchor TEXT NOT NULL, quote TEXT NOT NULL, created TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS note_chapter ON notes(chapter,id);`);
if(!db.prepare('PRAGMA table_info(notes)').all().some(c=>c.name==='quote_start'))db.exec('ALTER TABLE notes ADD COLUMN quote_start INTEGER');
if(!db.prepare('PRAGMA table_info(notes)').all().some(c=>c.name==='quote_parts'))db.exec('ALTER TABLE notes ADD COLUMN quote_parts TEXT');
// Reader numbers are public; the owner digest and its cookie never leave the server in note data.
db.exec('CREATE TABLE IF NOT EXISTS note_authors (id INTEGER PRIMARY KEY, owner TEXT NOT NULL UNIQUE); INSERT OR IGNORE INTO note_authors(owner) SELECT owner FROM notes GROUP BY owner ORDER BY MIN(id)');
function json(res,status,data) {res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function reader(req,res){
  let cookie=(req.headers.cookie||'').match(/(?:^|; *)reader=([a-f0-9]{64})(?:;|$)/)?.[1];
  const hash=x=>createHash('sha256').update(x).digest('hex');
  if(cookie && db.prepare('SELECT 1 FROM readers WHERE key=?').get(hash(cookie))) return hash(cookie);
  cookie=randomBytes(32).toString('hex'); const id=hash(cookie);
  db.prepare('INSERT INTO readers VALUES(?)').run(id);
  res.setHeader('Set-Cookie','reader='+cookie+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000'+(process.env.COOKIE_SECURE==='1'?'; Secure':''));return id;
}
function notes(chapter,id){return db.prepare('SELECT n.id,body,shared,anchor,quote,quote_start AS start,quote_parts,created,a.id AS author,n.owner=? AS mine FROM notes n JOIN note_authors a ON a.owner=n.owner WHERE chapter=? AND (n.owner=? OR shared=1) ORDER BY n.id DESC').all(id,chapter,id).map(({quote_parts,...note})=>quote_parts?{...note,parts:JSON.parse(quote_parts)}:note);}
const server=http.createServer(async(req,res)=>{
 try {
  const p=new URL(req.url,'http://localhost').pathname;
  res.setHeader('X-Content-Type-Options','nosniff');
  const labPrefix='/lab-runtime/0.28.3/';
  if(p.startsWith(labPrefix))return await labAsset(req,res,p.slice(labPrefix.length),json);
  const exam=p.match(new RegExp('^/api/pages/([a-z0-9-]+)/exam(?:/(submit))?$'));
  if(exam)return await handleExam(req,res,pages.find(item=>item.key===exam[1]),contents.get(exam[1]),exam[2],reader,json);
  const chatKey=p.match(new RegExp('^/api/pages/([a-z0-9-]+)/chat$'))?.[1];
  if(chatKey==='home')return await handleChat(req,res,homeScope,bookBlocks,json);
  if(chatKey)return await handleChat(req,res,pages.find(item=>item.key===chatKey),contents.get(chatKey),json);
  if(req.method==='GET' && p==='/api/chapters') {reader(req,res);return json(res,200,chapters);}
  if(req.method==='GET' && p==='/api/pages') {reader(req,res);return json(res,200,pages);}
  const contentKey=p.match(new RegExp('^/api/pages/([a-z0-9-]+)/content$'))?.[1];
  if(req.method==='GET' && contents.has(contentKey))return json(res,200,contents.get(contentKey));
  const match=p.match(new RegExp('^/api/(pages|chapters)/([a-z0-9-]+)/notes(?:/([1-9][0-9]*))?$'));
  if(match){
   const key=match[1]==='chapters'?'chapter-'+match[2]:match[2];
   const page=pages.find(item=>item.key===key);if(!page)return json(res,404,{error:'阅读页面不存在'});
   // 旧库的 chapter 列保存稳定数字 ID；保留六章 ID 和 Cookie，新页面使用独立 ID。
   const n=page.id;
   if(!match[3]&&req.method==='GET') return json(res,200,notes(n,reader(req,res)));
   if(req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&(!URL.canParse(req.headers.origin)||new URL(req.headers.origin).host!==req.headers.host)))return json(res,403,{error:'来源不匹配'});
   if(match[3]){
     if(req.method!=='DELETE')return json(res,405,{error:'不支持此操作'});
     const id=reader(req,res),noteId=Number(match[3]);
     if(!Number.isSafeInteger(noteId)||!db.prepare('DELETE FROM notes WHERE id=? AND chapter=? AND owner=?').run(noteId,n,id).changes)return json(res,404,{error:'笔记不存在或不属于你。'});
     return json(res,200,notes(n,id));
   }
   if(req.method!=='POST') return json(res,405,{error:'不支持此操作'});
   if(req.headers['content-type']?.split(';')[0]!=='application/json')return json(res,415,{error:'需要 JSON 数据'});
   const chunks=[];let len=0;for await(const part of req){len+=part.length;if(len>16384)return json(res,413,{error:'笔记过长'});chunks.push(part);}
   let v;try{v=JSON.parse(Buffer.concat(chunks).toString());}catch{return json(res,400,{error:'无效数据'});}
   if(!v||typeof v.body!=='string'||!v.body.trim()||v.body.length>2000||typeof v.anchor!=='string')return json(res,400,{error:'请检查笔记内容'});
   if('shared' in v&&v.shared!==true)return json(res,409,{error:'新版笔记统一公开。请刷新页面，确认后再发布。'});
   const blocks=contents.get(page.key);
   let {anchor,quote,start=null}=v,parts=null;
   if('endAnchor' in v||'end' in v){
     const range=resolveSelection([{id:'title',text:page.title},...blocks],v);
     if(!range)return json(res,400,{error:'选区不属于当前篇目，请重新划选。'});
     ({anchor,quote,start}=range);if(range.parts.length>1)parts=JSON.stringify(range.parts);
   }else{
     const source=anchor==='title'?page.title:blocks.find(x=>x.id===anchor)?.text;
     if(typeof quote!=='string'||quote.length>500||!(anchor===''&&quote==='')&&(!source||!quote||!source.includes(quote)))return json(res,400,{error:'引用不属于当前页面'});
     if(start!==null&&(!Number.isSafeInteger(start)||start<0||!source||!quote||source.slice(start,start+quote.length)!==quote))return json(res,400,{error:'所选文字的位置已变化，请重新划选。'});
   }
   const id=reader(req,res);db.prepare('INSERT OR IGNORE INTO note_authors(owner) VALUES(?)').run(id);
   db.prepare('INSERT INTO notes(chapter,owner,body,shared,anchor,quote,quote_start,quote_parts,created) VALUES(?,?,?,1,?,?,?,?,?)').run(n,id,v.body.trim(),anchor,quote,start,parts,new Date().toISOString());return json(res,201,notes(n,id));
  }
  const isPage=p==='/'||routes.has(p);
  const asset=new RegExp('^/assets/[A-Za-z0-9_.-]+[.](js|css)$').test(p)||new RegExp('^/book/ch[1-6]/[A-Za-z0-9_-]+[.](png|jpg|svg|txt)$').test(p);
  if(req.method!=='GET'||(!isPage&&!asset)) return json(res,404,{error:'页面不存在'});
  const path=resolve(root,'dist',isPage?'index.html':p.slice(1));let data;try{data=await readFile(path);}catch{return json(res,404,{error:'未找到文件，请先构建前端'});}
  res.setHeader('Content-Type',({'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.txt':'text/plain; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'})[extname(path)]);res.end(data);
 }catch(e){console.error(e.message);if(!res.headersSent)json(res,500,{error:'服务暂时不可用'});else res.end();}
});
server.listen(Number(process.env.PORT??4173),process.env.HOST||'127.0.0.1',()=>console.log('服务已启动：http://'+server.address().address+':'+server.address().port));
