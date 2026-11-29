import {z} from "zod";
import {cookies} from "next/headers";
import {applicant,owner,tx,privateHeaders,sameSite} from "@/lib/server";
import {guestId,ensureAccountOwner,importGuest} from "@/runtime/applicant-data.mjs";
import {readLibrary,LibraryError} from "@/runtime/library.mjs";
import {mailMode} from "@/runtime/account-mail.mjs";
const fail=(error:string,status:number)=>Response.json({error},{status,headers:privateHeaders});
export async function GET(){
  try{
    const account=await applicant();if(!account)return Response.json({user:null,mailMode:mailMode()},{headers:privateHeaders});
    const source=guestId((await cookies()).get("nemu_pelamar")?.value);
    return await tx(async s=>{
      const current=await owner(s,true);if(!current||!("account" in current))return fail("Sesi akun sudah berakhir.",401);
      let guest=null;
      if(source){const [row]=await s.rows("SELECT id FROM search_sessions WHERE id=? AND userId IS NULL AND expiresAt>UTC_TIMESTAMP(3)",[source]);if(row){const library=await readLibrary(s,source);const [privateData]=await s.rows("SELECT (SELECT COUNT(*) FROM applicant_profiles WHERE sessionId=?) + (SELECT COUNT(*) FROM profile_cvs WHERE sessionId=?) AS count",[source,source]);if(library.saved.length||library.journey.length||Number(privateData.count))guest={scope:library.scope,revision:library.revision,saved:library.saved.length,journey:library.journey.length}}}
      const [data]=await s.rows("SELECT profileExpiresAt FROM search_sessions WHERE id=?",[current.id]);
      return Response.json({user:{name:account.user.name,email:account.user.email},library:await readLibrary(s,current.id),guest,profileExpiresAt:data.profileExpiresAt?new Date(data.profileExpiresAt).toISOString():null,mailMode:mailMode()},{headers:privateHeaders});
    });
  }catch{return fail("Akun belum dapat dimuat. Coba lagi.",503)}
}
export async function POST(req:Request){
  if(!sameSite(req))return fail("Asal permintaan tidak sesuai.",403);
  if(!req.headers.get("content-type")?.startsWith("application/json"))return fail("Format permintaan tidak sesuai.",415);
  if(Number(req.headers.get("content-length"))>4096)return fail("Permintaan terlalu besar.",413);
  try{
    const schema=z.object({action:z.literal("import-guest"),confirm:z.literal(true),scope:z.string().length(64),revision:z.number().int().nonnegative(),guestScope:z.string().length(64),guestRevision:z.number().int().nonnegative(),includeProfile:z.boolean().default(false)}).strict();
    const reader=req.body?.getReader();if(!reader)return fail("Formulir kosong.",400);let size=0;const chunks:Uint8Array[]=[];
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return fail("Permintaan terlalu besar.",413)}chunks.push(value)}
    const parsed=schema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));if(!parsed.success)return fail("Periksa konfirmasi dan revisi data guest.",400);
    const account=await applicant();if(!account)return fail("Masuk sebagai pelamar terlebih dahulu.",401);
    const source=guestId((await cookies()).get("nemu_pelamar")?.value);
    return Response.json(await tx(async s=>{const active=await owner(s,true);if(!active||!("account" in active))throw new LibraryError("Sesi akun berakhir.",401);return importGuest(s,account.user.id,source,parsed.data)}),{headers:privateHeaders});
  }catch(error){return fail(error instanceof LibraryError?error.message:error instanceof SyntaxError?"Permintaan belum terbaca.":"Pemindahan belum berhasil. Data guest tetap tersedia.",error instanceof LibraryError?error.status:error instanceof SyntaxError?400:503)}
}
