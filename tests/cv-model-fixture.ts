type FullResponse = {
  criteria: {id:number;grade:number|null;block:number|null;quote:string;reason:string;next:string}[];
  suggestions: {block:number;proposal:string;reason:string}[];
};
type RequestData = {
  kriteria: {id:number}[];
  bukti: Record<string,{block:string;text:string}>;
  tugas: Record<string,string>;
};

// Controlled-model fixtures use the same public assessment examples, while
// speaking the new transport shape. They never replace real Ollama tests.
export function compactFixture(full:FullResponse,request:RequestData) {
  return {
    criteria:Object.fromEntries(request.kriteria.map(({id})=>{
      const row=full.criteria.find(c=>c.id===id);
      if(!row)throw Error("Kriteria fixture tidak tersedia");
      const proof=Object.entries(request.bukti).find(([,b])=>b.block===`p${row.block}`&&b.text.includes(row.quote));
      return [String(id),{
        grade:row.grade,evidence:row.grade===null?null:proof?.[0]??null,
        reason:row.reason,next:row.next,
        ...([1,3,4,11,15].includes(id)?{task:row.grade!==null&&row.grade>0?Object.keys(request.tugas)[0]:null}:{}),
      }];
    })),
    suggestions:full.suggestions.map(({block,proposal,reason})=>({block:`p${block}`,proposal,reason})),
  };
}
