import {describe,it,expect} from "vitest";
import {compactModelRequest} from "../lib/cv-model";
import type {ModelPayload} from "../lib/cv-model";

const source:ModelPayload={
  posisi:"Admin demo",tugas:"Merekap data dan menyusun laporan.",
  butuhPortofolio:false,adaTautan:false,
  blok:["[identitas]","Merekap data peserta di Excel.","Menata meja.","[kontak]"],
  kriteria:Array.from({length:15},(_,i)=>({id:i+1,nama:"Kriteria "+(i+1),periksa:"Periksa bukti."})),
};
function fixture(input:ModelPayload=source){
  const request=compactModelRequest(input),data=JSON.parse(request.messages[1].content);
  const evidence=Object.keys(data.bukti).find(key=>data.bukti[key].block==="p1");
  const criteria=Object.fromEntries(data.kriteria.map(({id}:{id:number})=>[String(id),{
    grade:3,evidence,reason:"Ada tindakan yang relevan.",next:"Perjelas penggunaan hasil.",
    ...([1,3,4,11,15].includes(id)?{task:"t0"}:{}),
  }]));
  return {request,data,response:{criteria,suggestions:[{block:"p1",proposal:"Merekap data peserta memakai Excel.",reason:"Memadatkan tindakan."}]}};
}

describe("rujukan model ringkas",()=>{
  it("mengembalikan 15 kriteria dan kutipan yang dipilih dari sumber",()=>{
    const {request,data,response}=fixture(),decoded=request.decode(response);
    expect(data.kriteria.map((c:{id:number})=>c.id)).not.toEqual(expect.arrayContaining([2,12,13]));
    expect(decoded.criteria).toHaveLength(15);
    expect(decoded.criteria[0]).toMatchObject({id:1,grade:3,block:1,quote:source.blok[1],taskQuote:source.tugas});
    expect(decoded.suggestions[0].original).toBe(source.blok[1]);
    expect(request.messages[1].content).not.toContain("[identitas]");
  });
  it("menolak ID bukti/tugas palsu, kriteria hilang dan kutipan buatan model",()=>{
    const {request,response}=fixture();
    for(const value of ["p999","t999",-1,1.5]){
      expect(()=>request.decode({...response,criteria:{...response.criteria,"1":{...response.criteria["1"],evidence:value}}})).toThrow();
      expect(()=>request.decode({...response,criteria:{...response.criteria,"1":{...response.criteria["1"],task:value}}})).toThrow();
    }
    const missing={...response.criteria};delete missing["3"];
    expect(()=>request.decode({...response,criteria:missing})).toThrow();
    expect(()=>request.decode({...response,criteria:{...response.criteria,"1":{...response.criteria["1"],quote:"Dikarang"}}})).toThrow();
    expect(()=>request.decode({...response,criteria:{...response.criteria,"1":{...response.criteria["1"],evidence:null}}})).toThrow();
  });
  it("menolak penggantian identitas, paragraf tersamarkan dan saran ganda",()=>{
    const {request,response}=fixture();
    for(const block of ["p0","p3","p99"])expect(()=>request.decode({...response,suggestions:[{...response.suggestions[0],block}]})).toThrow();
    const duplicate=request.decode({...response,suggestions:[response.suggestions[0],response.suggestions[0]]});
    expect(duplicate.suggestions).toHaveLength(1);expect(duplicate.notices.length).toBeGreaterThan(0);
  });
  it("mempertahankan potongan panjang dan memetakan kutipan akhir ke paragraf asli",()=>{
    const text="Memeriksa data peserta. ".repeat(24)+"Menyerahkan laporan kepada tim.";
    const {request,data,response}=fixture({...source,blok:[source.blok[0],text]});
    const chunks=Object.entries(data.bukti).filter(([,p])=>(p as {block:string}).block==="p1").map(([id,p])=>({id,...p as {text:string}}));
    expect(chunks.map((p:{text:string})=>p.text).join(" ")).toBe(text);
    const decoded=request.decode({...response,suggestions:[{...response.suggestions[0],proposal:text.replace("peserta. ","peserta; ")}],criteria:{...response.criteria,"1":{...response.criteria["1"],evidence:chunks.at(-1).id}}});
    expect(decoded.criteria[0].block).toBe(1);
    expect(decoded.criteria[0].quote.length).toBeLessThanOrEqual(350);
    expect(decoded.criteria[0].quote).toContain("Menyerahkan laporan");
    expect(decoded.suggestions[0].original).toBe(text);
  });
  it("membedakan bukti absen dari belum dapat dinilai dan tetap meminta portofolio relevan",()=>{
    const {request,response}=fixture({...source,butuhPortofolio:true,adaTautan:true});
    const decoded=request.decode({...response,criteria:{...response.criteria,
      "1":{...response.criteria["1"],grade:0,task:null},
      "3":{...response.criteria["3"],grade:null,evidence:null,task:null},
    }});
    expect(decoded.criteria[0]).toMatchObject({grade:0,block:1,quote:"",taskQuote:""});
    expect(decoded.criteria[2]).toMatchObject({grade:null,block:null,quote:""});
    expect(decoded.criteria[11].grade).toBe(3);
  });
  it("menolak nilai positif ketika masukan hanya berisi penanda identitas",()=>{
    const request=compactModelRequest({...source,blok:["[identitas]","[kontak]"]});
    const data=JSON.parse(request.messages[1].content);
    const criteria=Object.fromEntries(data.kriteria.map(({id}:{id:number})=>[String(id),{
      grade:null,evidence:null,reason:"Bukti kegiatan belum terbaca.",next:"Tambahkan contoh kegiatan.",
      ...([1,3,4,11,15].includes(id)?{task:null}:{}),
    }]));
    expect(request.decode({criteria,suggestions:[]}).criteria[0].grade).toBeNull();
    expect(()=>request.decode({criteria:{...criteria,"1":{...criteria["1"],grade:4}},suggestions:[]})).toThrow();
  });
});
