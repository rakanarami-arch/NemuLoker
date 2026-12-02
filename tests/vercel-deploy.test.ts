import { test, expect } from "vitest";
import { deployVercel, redactOutput } from "../scripts/deploy-vercel.mjs";
import { replaceDatabasePassword } from "../scripts/set-tidb-password.mjs";
import { parseEnv } from "node:util";

const env = {
  NODE_ENV:"production", DATABASE_URL:"mysql://u:test%40private@gateway.tidbcloud.com:4000/nemu?sslaccept=strict",
  DATABASE_TLS:"1", BETTER_AUTH_SECRET:"a".repeat(48), BETTER_AUTH_URL:"https://nemu-loker.vercel.app",
  NEMU_AI_ENABLED:"0", NEMU_MAIL_MODE:"disabled", NEMU_SEED_DEMO:"1", OLLAMA_NO_CLOUD:"1",
  VERCEL_OIDC_TOKEN:"private-local-token",
};
const project = {projectName:"nemu-loker",projectId:"test-project",orgId:"test-team"};
type Call = {kind:string;args:string[];input?:string};

test("failed runtime audit stops deployment before schema sync or environment changes", async () => {
  const calls:Call[]=[];
  await expect(deployVercel({env,project,log:()=>{},run:async(call:Call)=>{
    calls.push(call);
    if(call.kind==="npm")throw Error("critical runtime dependency");
  }})).rejects.toThrow("critical runtime dependency");
  expect(calls.find(call=>call.kind==="npm")?.args).toEqual(["audit","--omit=dev","--audit-level=high"]);
  expect(calls.some(call=>call.kind==="node"||call.args[0]==="env"||call.args[0]==="deploy")).toBe(false);
});

test("failed schema sync prevents environment changes and production deployment", async () => {
  const calls:Call[]=[];
  await expect(deployVercel({env,project,log:()=>{},run:async(call:Call)=>{
    calls.push(call);
    if(call.args.includes("push"))throw Error("database unavailable");
  }})).rejects.toThrow("database unavailable");
  expect(calls.some(call=>call.args.includes("push"))).toBe(true);
  expect(calls.some(call=>call.args.includes("env")||call.args.includes("deploy"))).toBe(false);
});

test("deployment uploads only intended production keys via stdin and smoke-tests the public origin", async () => {
  const calls:Call[]=[];
  await deployVercel({env,project,log:()=>{},run:async(call:Call)=>{calls.push(call)}});
  const uploads=calls.filter(call=>call.args[0]==="env");
  expect(uploads).toHaveLength(9);
  expect(uploads.some(call=>call.args.includes("VERCEL_OIDC_TOKEN"))).toBe(false);
  const database=uploads.find(call=>call.args.includes("DATABASE_URL"))!;
  expect(database.input).toBe(env.DATABASE_URL);
  expect(database.args.join(" ")).not.toContain(env.DATABASE_URL);
  expect(calls.flatMap(call=>call.args)).not.toContain("--accept-data-loss");
  expect(calls.flatMap(call=>call.args)).not.toContain("--force-reset");
  expect(calls.at(-1)?.args).toEqual(["scripts/deploy-smoke.mjs",env.BETTER_AUTH_URL]);
});

test("wrong project is rejected before any command runs", async () => {
  let called=false;
  await expect(deployVercel({env,project:{...project,projectName:"another"},log:()=>{},run:async()=>{called=true}})).rejects.toThrow("nemu-loker");
  expect(called).toBe(false);
});

test("configured maintenance secret is uploaded without exposing local identity tokens", async () => {
  const calls:Call[]=[];
  await deployVercel({env:{...env,CRON_SECRET:"m".repeat(48)},project,log:()=>{},run:async(call:Call)=>{calls.push(call)}});
  expect(calls.find(call=>call.args.includes("CRON_SECRET"))?.input).toBe("m".repeat(48));
  expect(calls.some(call=>call.args.includes("VERCEL_OIDC_TOKEN"))).toBe(false);
});

test("output redacts database credentials, auth, maintenance and local login secrets", () => {
  const configured={...env,CRON_SECRET:"m".repeat(48)};
  const secrets=[env.DATABASE_URL,"test%40private","test@private",env.BETTER_AUTH_SECRET,configured.CRON_SECRET,env.VERCEL_OIDC_TOKEN];
  const output=redactOutput(secrets.join("\n"),configured);
  for(const secret of secrets)expect(output).not.toContain(secret);
});

test("updating password encodes special characters and preserves username, TLS, origin and other settings", () => {
  const source=Object.entries(env).map(([key,value])=>key+"="+value).join("\r\n")+"\r\n";
  const password="new@:#/%40?&=+$' password";
  const next=parseEnv(replaceDatabasePassword(source,password));
  const current=new URL(env.DATABASE_URL), updated=new URL(next.DATABASE_URL);
  expect(decodeURIComponent(updated.password)).toBe(password);
  expect(updated.username).toBe(current.username);
  expect(updated.host).toBe(current.host);
  expect(updated.pathname).toBe(current.pathname);
  expect(updated.search).toBe(current.search);
  for(const [key,value] of Object.entries(env))if(key!=="DATABASE_URL")expect(next[key]).toBe(value);
});

test("invalid password input cannot insert extra environment variables", () => {
  for(const password of ["","pass\nNEMU_AI_ENABLED=1","pass\rmore","pass\0more"])
    expect(()=>replaceDatabasePassword("DATABASE_URL="+env.DATABASE_URL,password)).toThrow();
});
