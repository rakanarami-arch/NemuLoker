import { test, expect } from "vitest";
import { finishRelease } from "../scripts/finish-release.mjs";

const env={NODE_ENV:"production",DATABASE_URL:"mysql://u:private@gateway.tidbcloud.com:4000/nemu?sslaccept=strict",DATABASE_TLS:"1",BETTER_AUTH_SECRET:"a".repeat(48),BETTER_AUTH_URL:"https://nemu-loker.vercel.app",NEMU_AI_ENABLED:"0",NEMU_MAIL_MODE:"disabled",NEMU_SEED_DEMO:"1",OLLAMA_NO_CLOUD:"1",CRON_SECRET:"m".repeat(48)};
const project={projectName:"nemu-loker",projectId:"test",orgId:"test"};
type Call={program:string;args:string[];extra?:{env?:Record<string,string>;input?:string}};
const publishing=(calls:Call[])=>calls.some(c=>c.args[0]==="push"||c.args.includes("deploy")||c.args.includes("commit"));

test("release cannot publish if dependency audit or CV bundle verification fails",async()=>{
  for(const failed of ["audit","scripts/verify-cv-bundle.mjs"]){
    const calls:Call[]=[];
    await expect(finishRelease({env,project,npm:"npm-cli.js",log:()=>{},run:async(program:string,args:string[],extra:Call["extra"])=>{
      calls.push({program,args,extra}); if(args.includes(failed))throw Error("check failed");
    }})).rejects.toThrow("check failed");
    expect(publishing(calls)).toBe(false);
  }
});

test("release runs tests and build against a dummy database, keeps production flags and never resets schema",async()=>{
  const calls:Call[]=[],logs:string[]=[];
  await finishRelease({env,project,npm:"npm-cli.js",log:(line:string)=>logs.push(line),run:async(program:string,args:string[],extra:Call["extra"])=>{
    calls.push({program,args,extra}); return args.includes("--quiet")?1:0;
  }});
  for(const call of calls.filter(c=>c.extra?.env)){
    expect(call.extra!.env!.DATABASE_URL).toContain("127.0.0.1");
    expect(call.extra!.env!.BETTER_AUTH_SECRET).not.toBe(env.BETTER_AUTH_SECRET);
  }
  const upload=calls.find(c=>c.args.includes("CRON_SECRET"))!;
  expect(upload.extra?.input).toBe(env.CRON_SECRET);
  expect(upload.args.join(" ")).not.toContain(env.CRON_SECRET);
  expect(calls.some(c=>c.args[0]==="push"&&c.args[1]==="origin")).toBe(true);
  expect(calls.findIndex(c=>c.args.includes("--prod"))).toBeGreaterThan(calls.findIndex(c=>c.args[0]==="push"));
  expect(calls.at(-1)?.args[0]).toBe("scripts/test-cv-production.mjs");
  expect(calls.flatMap(c=>c.args)).not.toContain("--force-reset");
  expect(calls.flatMap(c=>c.args)).not.toContain("--accept-data-loss");
  expect(calls.flatMap(c=>c.args)).not.toContain("db:seed");
  expect(env.NEMU_AI_ENABLED).toBe("0"); expect(env.NEMU_MAIL_MODE).toBe("disabled");
  expect(logs.some(line=>line.startsWith("SELESAI:"))).toBe(true);
});

test("release reports no completion if production CV verification fails",async()=>{
  const logs:string[]=[];
  await expect(finishRelease({env,project,npm:"npm-cli.js",log:(line:string)=>logs.push(line),run:async(_program:string,args:string[])=>{
    if(args.includes("scripts/test-cv-production.mjs"))throw Error("hosting CV failed");return 0;
  }})).rejects.toThrow("hosting CV failed");
  expect(logs.some(line=>line.startsWith("SELESAI:"))).toBe(false);
});
