import {cookies} from "next/headers";
import {runtime as load,sameSite,privateHeaders} from "@/lib/server";
import {guestId} from "@/runtime/applicant-data.mjs";
export async function POST(req:Request){
  if(!sameSite(req))return new Response("Asal permintaan tidak sesuai.",{status:403,headers:privateHeaders});
  const response=new Response(null,{status:303,headers:{...privateHeaders,Location:new URL("/lowongan",process.env.BETTER_AUTH_URL).href}});
  try{
    if((await cookies()).getAll().some(cookie=>cookie.name.includes("nemu_applicant"))){
      const {applicantAuth}=await load("applicant-auth");
      const signout=await applicantAuth.handler(new Request(new URL("/api/pelamar-auth/sign-out",process.env.BETTER_AUTH_URL),{method:"POST",headers:{cookie:req.headers.get("cookie")??"",Origin:process.env.BETTER_AUTH_URL!,"Content-Type":"application/json"},body:"{}"}));
      if(!signout.ok)throw Error("Logout failed");
      for(const cookie of signout.headers.getSetCookie())response.headers.append("Set-Cookie",cookie);
      const id=guestId((await cookies()).get("nemu_pelamar")?.value);if(id)await(await load("database")).db.run("DELETE FROM search_sessions WHERE id=? AND userId IS NULL",[id]);
      response.headers.append("Set-Cookie","nemu_pelamar=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax"+(process.env.BETTER_AUTH_URL?.startsWith("https:")?"; Secure":""));
    }
    return response;
  }catch{return new Response("Belum dapat keluar dari akun. Coba lagi.",{status:503,headers:privateHeaders})}
}
