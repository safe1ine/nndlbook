import test from 'node:test';
import assert from 'node:assert/strict';
import {renderChatMarkdown as render} from '../src/chatMarkdown.mjs';

test('对话保留段落、表格、代码和普通链接，不自动插入教材出处',()=>{
  const tick=String.fromCharCode(96),fence=tick.repeat(3);
  const html=render(['## 推导','**结论** [1]，[例子 [1]](/read/faq)','',tick+'$x$ [1]'+tick,'',fence+'python','print("$x$ [1]")',fence,'','|项|值|','|---|---|','|a|2|'].join('\n'));
  for(const tag of ['<h2>','<strong>','<table>','<code>','language-python'])assert.ok(html.includes(tag));
  assert.equal(html.split('<a ').length,2);assert.ok(!html.includes('<math'));assert.ok(html.includes('href="/read/faq"'));assert.ok(html.includes('<code>$x$ [1]</code>'));
});
test('美元和括号定界符支持行内、独立公式，流式半截内容能继续渲染',()=>{
  for(const s of ['$x^2$','\\(x^2\\)'])assert.match(render(s),/<msup>/);
  for(const s of ['$$\n\\frac{1}{2}\n$$','\\[\\frac{1}{2}\\]']){const html=render(s);assert.match(html,/<mfrac>/);assert.match(html,/display="block"/)}
  const incomplete='推导：$x^';assert.ok(render(incomplete).includes('推导'));assert.match(render(incomplete+'2$'),/<msup>/);
  assert.ok(render('$\\unknownCommand$').includes('unknownCommand'));
});
test('原始 HTML 按文本显示，图片与不受信任的公式不会加载外部资源',()=>{
  const html=render('<em>原样</em> ![示意图](/image.png) $\\includegraphics{https://example.org/demo.png}$');assert.ok(html.includes('&lt;em&gt;'));assert.doesNotMatch(html,/<img\b|<mglyph\b/);
});
