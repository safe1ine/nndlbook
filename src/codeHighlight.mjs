import hljs from 'highlight.js/lib/core';
import python from 'highlight.js/lib/languages/python';
import bash from 'highlight.js/lib/languages/bash';

hljs.registerLanguage('python',python);
hljs.registerLanguage('bash',bash);

// On a fallback the caller keeps its normal escaped-text rendering.
export function highlightCode(code,hint=''){
  if(!code||code.length>48000)return '';
  const language=hint.trim().toLowerCase();
  if(language)return hljs.getLanguage(language)?hljs.highlight(code,{language,ignoreIllegals:true}).value:'';
  if(code.length>8000)return '';
  const guess=hljs.highlightAuto(code,['python','javascript','bash','json','cpp','xml']);
  return guess.relevance>=2?guess.value:'';
}

export function prepareBookHtml(html){
  if(!html||!/<(?:code|a)\b/i.test(html))return html;
  const tpl=document.createElement('template');tpl.innerHTML=html;
  for(const link of tpl.content.querySelectorAll('a[href]')){
    link.setAttribute('target','_blank');link.setAttribute('rel','noopener noreferrer');
  }
  for(const node of tpl.content.querySelectorAll('code')){
    if(node.childElementCount)continue;
    const highlighted=highlightCode(node.textContent,node.closest('pre')?.dataset.language||'python');
    if(highlighted)node.innerHTML=highlighted;
  }
  return tpl.innerHTML;
}
