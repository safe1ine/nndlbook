// DOM Range and String.slice both count offsets in UTF-16 code units.
export function resolveSelection(blocks,{anchor,start,endAnchor,end}){
  const first=blocks.findIndex(b=>b.id===anchor),last=blocks.findIndex(b=>b.id===endAnchor);
  if(first<0||last<first||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||
    start<0||start>blocks[first].text.length||end<0||end>blocks[last].text.length||first===last&&end<=start)return null;
  const parts=[];
  for(let i=first;i<=last;i++){
    const b=blocks[i],from=i===first?start:0,quote=b.text.slice(from,i===last?end:undefined);
    if(quote)parts.push({anchor:b.id,start:from,quote});
  }
  const quote=parts.map(p=>p.quote).join('\n\n');
  if(!quote.trim())return null;
  const a=parts[0],z=parts.at(-1);
  return {anchor:a.anchor,start:a.start,endAnchor:z.anchor,end:z.start+z.quote.length,quote,parts};
}

export function wireSelection(ref){
  if(!ref?.endAnchor)return ref;
  const {anchor,start,endAnchor,end}=ref;return {anchor,start,endAnchor,end};
}
