import Anthropic from '@anthropic-ai/sdk';
import {readFile} from 'node:fs/promises';

const configFile=()=>process.env.AI_CONFIG_FILE || new URL('../config/ai.json',import.meta.url);
export class PublicError extends Error {constructor(status,message){super(message);this.status=status}}
const missing='请在服务端 config/ai.json 中填写 baseurl、key 和 modelname。';
export async function settings(){
  try {
    const {baseurl,key,modelname}=JSON.parse(await readFile(configFile(),'utf8'));
    if(![baseurl,key,modelname].every(v=>typeof v==='string'&&v.trim()))throw Error();
    const u=new URL(baseurl.trim());
    if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname))))throw Error();
    // SDK 自行追加 /v1/messages，同时接受用户复制的版本根地址或完整消息地址。
    u.pathname=u.pathname.replace(/\/+$/,'').replace(/\/v1(?:\/messages)?$/,'');
    return {baseURL:u.toString().replace(/\/$/,''),apiKey:key.trim(),model:modelname.trim()};
  } catch {throw new PublicError(503,missing)}
}
export function publicError(e){
  if(e instanceof PublicError)return e;
  if(e?.status===401||e?.status===403)return new PublicError(502,'模型服务拒绝访问，请检查密钥和模型权限。');
  if(e?.status===429||e?.status===529)return new PublicError(429,'模型服务繁忙或额度不足，请稍后再试。');
  if(e?.status===404||e?.status===400)return new PublicError(502,'模型服务未接受请求，请检查接口地址和模型 ID。');
  return new PublicError(502,'没有收到完整的模型回复，请检查模型服务后重试。');
}
export function modelClient(c){
  // 兼容网关使用 x-api-key，不把密钥写入日志或转发至重定向地址。
  return new Anthropic({apiKey:c.apiKey,authToken:null,baseURL:c.baseURL,defaultHeaders:{'x-api-key':c.apiKey,authorization:null},timeout:90000,maxRetries:0,logLevel:'off',fetchOptions:{redirect:'error'}});
}
let active=0;
export function acquireSlot(){
  if(active>=3)throw new PublicError(429,'课堂正在处理多个模型请求，请稍后再试。');
  active++;return ()=>{active--};
}
