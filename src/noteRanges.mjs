// Offsets use UTF-16 code units, the same units as DOM Range and String.slice.
export function quoteRange(text,note){
  if(!note.quote)return null;
  const start=note.start??text.indexOf(note.quote);
  if(!Number.isInteger(start)||start<0||text.slice(start,start+note.quote.length)!==note.quote)return null;
  // Old notes have no offset. Only attach them when their quote identifies a unique location.
  if(note.start==null&&text.indexOf(note.quote,start+1)!==-1)return null;
  return {start,end:start+note.quote.length,id:note.id};
}
export function segments(text,notes){
  const ranges=notes.map(n=>quoteRange(text,n)).filter(Boolean);
  const cuts=[...new Set(ranges.flatMap(r=>[r.start,r.end]))].sort((a,b)=>a-b);
  return cuts.slice(0,-1).map((start,i)=>({start,end:cuts[i+1],ids:ranges.filter(r=>r.start<=start&&r.end>start).map(r=>r.id)})).filter(s=>s.ids.length);
}
