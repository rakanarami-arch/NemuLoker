import {test,expect} from "vitest";
import {memoryAdapter} from "better-auth/adapters/memory";
import {createApplicantAuth} from "../runtime/applicant-auth-config.mjs";
import {applicantAccountAllowed,demoLoginEmail,demoSignupEmail,isDemoEmail} from "../lib/account-policy.mjs";
import {ensureAccountOwner} from "../runtime/applicant-data.mjs";
const origin="http://127.0.0.1:3000",password="fixture-password-12-characters";
test("demo signup takes a username rather than an email, while login still supports verified email identities",()=>{
  for(const value of ["rakan.demo@example","rakan.demo","user@example.test","ab","a".repeat(33)])
    expect(()=>demoSignupEmail(value)).toThrow("nama pengguna");
  expect(demoSignupEmail("  RAKAN_DEMO  ")).toBe("rakan_demo@demo.nemuloker.test");
  expect(demoLoginEmail("verified@example.test")).toBe("verified@example.test");
});
function setup(enabled="1"){
  const store:Record<string,any[]>={user:[],account:[],session:[],verification:[]},mail:any[]=[];
  const env={BETTER_AUTH_URL:origin,BETTER_AUTH_SECRET:"s".repeat(48),NEMU_DEMO_ACCOUNTS:enabled};
  const auth=createApplicantAuth({database:memoryAdapter(store),findUser:async(id:string)=>store.user.find(user=>user.id===id),env,sendMail:async(value:any)=>{mail.push(value)}});
  const request=(action:string,body:object,cookie="")=>auth.handler(new Request(origin+"/api/pelamar-auth/"+action,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json",...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)}));
  return {store,mail,auth,request,env};
}
test("demo signup and password login use real Better Auth hashing/cookies without claiming email verification or sending mail",async()=>{
  const {request,store,mail,auth,env}=setup(),email=demoLoginEmail("pelamar-demo-01");
  expect((await request("sign-up/email",{name:"Pelamar Rekaan",email,password})).status).toBe(200);
  expect(store.user[0].emailVerified).toBe(false);expect(store.account[0].password).not.toBe(password);expect(mail).toHaveLength(0);
  expect(applicantAccountAllowed(store.user[0],env)).toBe(true);
  expect((await request("sign-in/email",{email,password:"wrong-password"})).status).toBe(401);
  const signed=await request("sign-in/email",{email,password});expect(signed.status).toBe(200);
  const cookie=signed.headers.getSetCookie().map(value=>value.split(";")[0]).join("; ");expect(cookie).toContain("nemu_applicant");
  const session=await auth.api.getSession({headers:new Headers({Cookie:cookie})});expect(session?.user.email).toBe(email);
  expect((await request("sign-out",{},cookie)).status).toBe(200);
  expect(await auth.api.getSession({headers:new Headers({Cookie:cookie})})).toBeNull();
});
test("unverified real email stays blocked even with demo enabled, then verified email can log in",async()=>{
  const {request,mail,store,auth}=setup(),email="real-user@example.test";
  expect((await request("sign-up/email",{name:"Penguji Rekaan",email,password})).status).toBe(200);expect(mail).toHaveLength(1);
  expect((await request("sign-in/email",{email,password})).status).toBe(403);expect(store.session).toHaveLength(0);
  const verified=await auth.handler(new Request(mail[0].url));expect([200,302,303]).toContain(verified.status);
  expect(store.user[0].emailVerified).toBe(true);expect((await request("sign-in/email",{email,password})).status).toBe(200);
});
test("demo identities cannot register when the feature is disabled",async()=>{
  const {request,store}=setup("0");
  expect((await request("sign-up/email",{name:"Demo",email:demoLoginEmail("test-demo"),password})).status).toBe(200);
  // Better Auth deliberately hides rejected registrations with a generic reply.
  expect(store.user).toHaveLength(0);expect((await request("sign-in/email",{email:demoLoginEmail("test-demo"),password})).status).toBe(401);
});
test("curator roles and expired demo accounts cannot obtain applicant sessions",async()=>{
  for(const kind of ["curator","expired"]){
    const {request,store}=setup(),email=demoLoginEmail("test-"+kind);
    expect((await request("sign-up/email",{name:"Demo",email,password})).status).toBe(200);
    if(kind==="curator")store.user[0].role="curator";else store.user[0].createdAt=new Date(Date.now()-8*86400000);
    expect((await request("sign-in/email",{email,password})).status).toBe(403);expect(store.session).toHaveLength(0);
  }
});
test("synthetic account policy cannot be triggered with another email domain or an arbitrary unverified user",()=>{
  expect(isDemoEmail("test-demo@demo.nemuloker.test.evil.example")).toBe(false);
  expect(demoLoginEmail("  PELAMAR-DEMO  ")).toBe("pelamar-demo@demo.nemuloker.test");
  expect(applicantAccountAllowed({role:"applicant",email:"user@example.test",emailVerified:false},{NEMU_DEMO_ACCOUNTS:"1"})).toBe(false);
  expect(applicantAccountAllowed({role:"applicant",email:demoLoginEmail("test-demo"),emailVerified:false,createdAt:new Date()},{NEMU_DEMO_ACCOUNTS:"0"})).toBe(false);
});
test("account storage accepts enabled synthetic identities while rejecting unverified real accounts before any writes",async()=>{
  const previous=process.env.NEMU_DEMO_ACCOUNTS;process.env.NEMU_DEMO_ACCOUNTS="1";
  try{
    for(const allowed of [true,false]){
      const user={id:"owner-fixture",role:"applicant",email:allowed?demoLoginEmail("storage-demo"):"real@example.test",emailVerified:false,createdAt:new Date()};let writes=0;
      const connection={rows:async(sql:string)=>sql.includes("FROM user")?[user]:[{id:"scope-fixture"}],run:async()=>{writes++;return 1}};
      if(allowed){expect(await ensureAccountOwner(connection,user.id)).toBe("scope-fixture");expect(writes).toBe(1)}
      else{await expect(ensureAccountOwner(connection,user.id)).rejects.toThrow("tidak tersedia");expect(writes).toBe(0)}
    }
  }finally{if(previous===undefined)delete process.env.NEMU_DEMO_ACCOUNTS;else process.env.NEMU_DEMO_ACCOUNTS=previous}
});
