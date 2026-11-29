import MarkdownIt from 'markdown-it';
import {katex} from '@mdit/plugin-katex';
import {highlightCode} from './codeHighlight.mjs';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import json from 'highlight.js/lib/languages/json';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import sql from 'highlight.js/lib/languages/sql';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import java from 'highlight.js/lib/languages/java';
import go from 'highlight.js/lib/languages/go';
import rust from 'highlight.js/lib/languages/rust';
import r from 'highlight.js/lib/languages/r';
import yaml from 'highlight.js/lib/languages/yaml';

// These additional grammars load with chat Markdown, not with the textbook.
for(const [name,grammar] of Object.entries({javascript,typescript,json,xml,css,sql,c,cpp,java,go,rust,r,yaml}))hljs.registerLanguage(name,grammar);

// Native MathML, as in the textbook: no remote fonts, image services or HTML input.
const md=new MarkdownIt({html:false,breaks:true,highlight:highlightCode}).use(katex,{
  delimiters:'all',output:'mathml',trust:false,throwOnError:false,maxExpand:400,maxSize:12,logger:()=>'ignore'
});
md.renderer.rules.link_open=(tokens,index,options,env,renderer)=>{
  tokens[index].attrSet('target','_blank');tokens[index].attrSet('rel','noopener noreferrer');
  return renderer.renderToken(tokens,index,options);
};
md.renderer.rules.image=(tokens,index,options,env,renderer)=>
  md.utils.escapeHtml(renderer.renderInlineAsText(tokens[index].children||[],options,env));
md.renderer.rules.code_block=(tokens,index)=>{
  const code=tokens[index].content;
  return '<pre><code>'+(highlightCode(code)||md.utils.escapeHtml(code))+'</code></pre>\n';
};

export function renderChatMarkdown(text){
  try{return md.render(text)}catch{return '<p>'+md.utils.escapeHtml(text)+'</p>'}
}
