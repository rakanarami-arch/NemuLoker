import { test, expect } from "vitest";
import { parseEnv } from "node:util";
import { renderEnvironment } from "../scripts/prepare-render.mjs";
import { productionConfig } from "../scripts/production-config.mjs";

const source={DATABASE_URL:"mysql://prefix.root:p%40ss@gateway.tidbcloud.com:4000/nemu?sslaccept=strict",DATABASE_TLS:"1",BETTER_AUTH_URL:"https://nemu-loker.vercel.app",BETTER_AUTH_SECRET:"a".repeat(48),NEMU_AI_ENABLED:"0",NEMU_MAIL_MODE:"disabled",VERCEL_OIDC_TOKEN:"local-identity-token",CRON_SECRET:"m".repeat(48)};
test("Render export preserves verified TLS and credentials, excludes Vercel origin and identity tokens",()=>{
  const values=parseEnv(renderEnvironment(source));
  expect(values.DATABASE_URL).toBe(source.DATABASE_URL);
  expect(values.BETTER_AUTH_SECRET).toBe(source.BETTER_AUTH_SECRET);
  expect(values.DATABASE_SCHEMA_MODE).toBe("push");expect(values.NEMU_SEED_DEMO).toBe("0");
  expect(values.NEMU_CV_WORKERS).toBe("1");expect(values.DATABASE_TLS).toBe("1");
  for(const key of ["VERCEL_OIDC_TOKEN","CRON_SECRET","BETTER_AUTH_URL"])expect(values).not.toHaveProperty(key);
  expect(productionConfig({...values,BETTER_AUTH_URL:"https://demo.onrender.com"}).schemaMode).toBe("push");
});
test("schema mode defaults to migrate and rejects accidental or destructive startup options",()=>{
  expect(productionConfig(source).schemaMode).toBe("migrate");
  for(const mode of ["reset","force-reset","push --accept-data-loss"])
    expect(()=>productionConfig({...source,DATABASE_SCHEMA_MODE:mode})).toThrow("DATABASE_SCHEMA_MODE");
});
test("Render export stops rather than enabling AI without a reachable private model configuration",()=>{
  expect(()=>renderEnvironment({...source,NEMU_AI_ENABLED:"1"})).toThrow("AI privat memerlukan");
  expect(()=>renderEnvironment({...source,NEMU_AI_ENABLED:"1",OLLAMA_NO_CLOUD:"1",OLLAMA_MODEL:"model-uji",OLLAMA_BASE_URL:"http://127.0.0.1:11434"})).toThrow("localhost laptop");
  expect(()=>renderEnvironment({...source,NEMU_AI_ENABLED:"1",OLLAMA_NO_CLOUD:"1",OLLAMA_MODEL:"model-uji",OLLAMA_BASE_URL:"https://public.example.test"})).toThrow("privat");
});
test("Render export includes active email credentials and a private model target without exporting unrelated secrets",()=>{
  const configured={...source,NEMU_AI_ENABLED:"1",NEMU_MAIL_MODE:"resend",RESEND_API_KEY:"fixture-key",NEMU_MAIL_FROM:"Nemu <test@example.test>",OLLAMA_NO_CLOUD:"1",OLLAMA_MODEL:"model-uji",OLLAMA_BASE_URL:"http://10.1.2.3:11434"};
  const values=parseEnv(renderEnvironment(configured));
  for(const key of ["RESEND_API_KEY","NEMU_MAIL_FROM","OLLAMA_MODEL","OLLAMA_BASE_URL"])
    expect(values[key]).toBe(configured[key as keyof typeof configured]);
  expect(values.NEMU_AI_ENABLED).toBe("1");expect(values.NEMU_MAIL_MODE).toBe("resend");
  expect(values).not.toHaveProperty("VERCEL_OIDC_TOKEN");
});
test("incomplete email configuration and multiline provider secrets are rejected before export",()=>{
  expect(()=>renderEnvironment({...source,NEMU_MAIL_MODE:"resend"})).toThrow("RESEND_API_KEY");
  expect(()=>renderEnvironment({...source,NEMU_MAIL_MODE:"resend",RESEND_API_KEY:"fixture\nINJECTED=1",NEMU_MAIL_FROM:"test@example.test"})).toThrow("satu baris");
});
