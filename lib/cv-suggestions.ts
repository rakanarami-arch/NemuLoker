export type Candidate={block:number;original:string;proposal:string;reason:string};
const uncertainty=/\b(?:belum|tidak|ingin|berminat|berencana|akan|berharap|mungkin)\b/iu;
const protectedHeading=/^\s*(?:pendidikan|ketersediaan|kontak|nama|alamat|portofolio|email|telepon)\s*:/iu;
const action=/\b(?:mem\p{L}{3,}|men\p{L}{3,}|meng\p{L}{2,}|meny\p{L}{2,}|mer\p{L}{3,}|mel\p{L}{3,}|bantu|cek|bikin|masukin|rekap|catat|input|uji|buat|susun)\b/iu;
const functionWords=new Set(["saya","yang","dan","untuk","dengan","di","ke","dari","pada","sebagai","secara","dalam","itu","lalu","kemudian","habis","serta","adalah","ini","agar","juga","oleh","tersebut","menggunakan","memakai","pakai"]);
const forms:Record<string,string>={
  cek:"periksa",memeriksa:"periksa",periksa:"periksa",
  bantu:"bantu",membantu:"bantu",bikin:"buat",membuat:"buat",
  masukin:"masuk",memasukkan:"masuk",datanya:"data",
  merekap:"rekap",rekap:"rekap",menyusun:"susun",susun:"susun",
};
function words(text:string){return new Set((text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]).filter(word=>!functionWords.has(word)).map(word=>forms[word]??word))}
function numbers(text:string){return new Set(text.normalize("NFKC").replace(/\s+%/g,"%").match(/\d+(?:[.,:/-]\d+)*%?/g)||[])}
function same(a:Set<string>,b:Set<string>){return a.size===b.size&&[...a].every(value=>b.has(value))}

export function canRewrite(text:string){
  return text.length<=700&&!text.includes("[")&&!uncertainty.test(text)&&!protectedHeading.test(text)&&action.test(text);
}
export function groundedRewrite(original:string,proposal:string){
  // Conservative vocabulary/number preservation, not a semantic truth proof.
  // Human confirmation is still mandatory; manual edits remain independent.
  return canRewrite(original)&&proposal.trim().length>0&&proposal.trim().length<=700&&proposal.trim()!==original.trim()&&
    !uncertainty.test(proposal)&&!/[\u0000-\u0008\u000b-\u001f]/.test(proposal)&&
    same(numbers(original),numbers(proposal))&&same(words(original),words(proposal));
}
function spelling(original:string){
  let text=original.replace(/\bhabis itu\b/giu,"kemudian").replace(/\bmasukin\b/giu,"memasukkan")
    .replace(/\bdatanya\b/giu,"data").replace(/\bbikin\b/giu,"membuat")
    .replace(/\bbantu\b/giu,"membantu").replace(/\bcek\b/giu,"memeriksa");
  text=text.charAt(0).toLocaleUpperCase("id-ID")+text.slice(1);
  return groundedRewrite(original,text)?text:null;
}
export function selectSuggestions(blocks:string[],candidates:Candidate[]){
  const suggestions:Candidate[]=[],used=new Set<number>();let rejected=0,local=0;
  for(const candidate of candidates){
    if(blocks[candidate.block]!==candidate.original||used.has(candidate.block)||!groundedRewrite(candidate.original,candidate.proposal)){rejected++;continue}
    if(suggestions.length<3){suggestions.push(candidate);used.add(candidate.block)}
  }
  for(let block=0;block<blocks.length&&suggestions.length<3;block++){
    if(used.has(block)||!canRewrite(blocks[block]))continue;
    const proposal=spelling(blocks[block]);if(!proposal)continue;
    suggestions.push({block,original:blocks[block],proposal,reason:"Ejaan dirapikan tanpa menambahkan rincian pengalaman."});used.add(block);local++;
  }
  const notices:string[]=[];
  if(rejected)notices.push("Sebagian usulan tidak ditampilkan karena dapat mengubah atau menambah fakta. Kamu tetap dapat mengedit CV sendiri.");
  if(local)notices.push("Perbaikan ejaan sederhana disediakan dari teks asli. Periksa kembali maknanya sebelum menyetujui.");
  return {suggestions,notices,rejected,local};
}
