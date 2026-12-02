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
test("Render export stops rather than omitting credentials for enabled external services",()=>{
  expect(()=>renderEnvironment({...source,NEMU_AI_ENABLED:"1"})).toThrow("Helper ini");
});
