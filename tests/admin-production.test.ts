import { test, expect } from "vitest";
import { productionAdminEnv } from "../scripts/admin-production.mjs";
const source={DATABASE_URL:"mysql://prefix.root:fixture@gateway.tidbcloud.com:4000/nemu?sslaccept=strict",DATABASE_TLS:"1",LOCAL_MYSQL2_PATH:"local-test-adapter"};
test("production admin uses the production TiDB credentials and cannot inherit a local test database adapter",()=>{
  const env=productionAdminEnv(source,"  ADMIN@example.test  ","long-generated-fixture-password");
  expect(env.DATABASE_URL).toBe(source.DATABASE_URL);expect(env.LOCAL_MYSQL2_PATH).toBe("");
  expect(env.NEMU_ADMIN_EMAIL).toBe("admin@example.test");expect(env.NODE_ENV).toBe("production");
});
test("production admin rejects non-production databases, weakened TLS and invalid credentials",()=>{
  for(const config of [{...source,DATABASE_URL:"mysql://u:p@127.0.0.1/nemu"},{...source,DATABASE_TLS:"0"}])
    expect(()=>productionAdminEnv(config,"admin@example.test","long-fixture-password")).toThrow();
  for(const email of ["invalid","admin@example.test\nINJECTED=1"])
    expect(()=>productionAdminEnv(source,email,"long-fixture-password")).toThrow();
  for(const password of ["short","long-password\nINJECTED=1","x".repeat(129)])
    expect(()=>productionAdminEnv(source,"admin@example.test",password)).toThrow();
});
