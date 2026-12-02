import test from "node:test";
import assert from "node:assert/strict";
import { productionConfig, privateHost } from "../scripts/production-config.mjs";
import { ollamaTarget } from "../lib/ollama-target.mjs";
import { databaseConnectionConfig, migrationDatabaseUrl } from "../runtime/database-config.mjs";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const env = { DATABASE_URL: "mysql://user:password@db:3306/nemuloker", BETTER_AUTH_URL: "https://demo.example.org", BETTER_AUTH_SECRET: "z".repeat(48), NEMU_AI_ENABLED: "0" };
test("hosting accepts injected environment, variable port, and HTTPS", () => {
  assert.equal(productionConfig({ ...env, PORT: "8080" }).port, 8080);
  assert.equal(productionConfig(env).public, true);
});
test("startup rejects insecure public origins, weak secrets and invalid ports", () => {
  for (const patch of [{ BETTER_AUTH_URL: "http://demo.example.org" }, { BETTER_AUTH_URL: "https://demo.example.org/path" }, { BETTER_AUTH_SECRET: "weak" }, { PORT: "-1" }, { NEMU_MAIL_MODE: "local" }, { NEMU_MAIL_MODE: "resend" }])
    assert.throws(() => productionConfig({ ...env, ...patch }));
});
test("external database requires verified TLS; private Railway DNS is supported", () => {
  assert.throws(() => productionConfig({ ...env, DATABASE_URL: "mysql://u:p@db.example.org/nemu" }));
  assert.ok(productionConfig({ ...env, DATABASE_URL: "mysql://u:p@db.example.org/nemu", DATABASE_TLS: "1" }));
  assert.equal(privateHost("db.railway.internal"), true);
});

const tidbUrl = "mysql://cluster.root:p%40ss%3Aword@gateway.aws.tidbcloud.com:4000/nemuloker";
test("TiDB uses verified TLS and SNI without a local certificate file", () => {
  const settings = databaseConnectionConfig({ DATABASE_URL: tidbUrl });
  assert.equal(settings.port, 4000);
  assert.equal(settings.user, "cluster.root");
  assert.equal(settings.password, "p@ss:word");
  assert.equal(settings.ssl.rejectUnauthorized, true);
  assert.equal(settings.ssl.servername, "gateway.aws.tidbcloud.com");
  assert.equal(settings.ssl.minVersion, "TLSv1.2");
  assert.equal(Object.hasOwn(settings.ssl, "ca"), false);
  assert.ok(productionConfig({ ...env, DATABASE_URL: tidbUrl, PORT: "10000" }));
});

test("Prisma migration TLS matches runtime TLS, including separate credentials", () => {
  for (const source of [
    { DATABASE_URL: tidbUrl },
    { DATABASE_URL: "mysql://u:p@db.example.org/nemu", DATABASE_TLS: "1" },
    { DATABASE_URL: tidbUrl + "?sslaccept=strict&connect_timeout=15" },
  ]) {
    const migrated = new URL(migrationDatabaseUrl(source));
    assert.equal(migrated.searchParams.get("sslaccept"), "strict");
    assert.equal(migrated.searchParams.has("sslcert"), false);
  }
  const migrated = new URL(migrationDatabaseUrl({ DATABASE_URL: env.DATABASE_URL, DATABASE_MIGRATION_URL: tidbUrl }));
  assert.equal(migrated.hostname, "gateway.aws.tidbcloud.com");
  assert.equal(migrated.searchParams.get("sslaccept"), "strict");
});

test("TLS cannot be disabled for TiDB or weakened by URL/global overrides", () => {
  for (const patch of [
    { DATABASE_TLS: "0" },
    { DATABASE_TLS: "false" },
    { DATABASE_URL: tidbUrl + "?sslaccept=accept_invalid_certs" },
    { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
  ]) {
    const source = { DATABASE_URL: tidbUrl, ...patch };
    assert.throws(() => databaseConnectionConfig(source));
    assert.throws(() => migrationDatabaseUrl(source));
    assert.throws(() => productionConfig({ ...env, ...source }));
  }
});

test("local MariaDB retains non-TLS configuration and credentials stay out of config errors", () => {
  assert.equal(databaseConnectionConfig({ DATABASE_URL: env.DATABASE_URL, DATABASE_TLS: "0" }).ssl, undefined);
  assert.equal(new URL(migrationDatabaseUrl({ DATABASE_URL: env.DATABASE_URL })).search, "");
  assert.throws(() => databaseConnectionConfig({ DATABASE_URL: "mysql://user:PRIVATE%xx@db/nemu" }), error => !error.message.includes("PRIVATE"));
});

for (const failed of [false, true]) {
  test(`Render startup ${failed ? "stops after failed migration" : "prepares before starting and preserves PORT"}`, t => {
    const folder = mkdtempSync(join(tmpdir(), "nemu-render-"));
    t.after(() => {
      assert.equal(dirname(resolve(folder)), resolve(tmpdir()));
      assert.ok(basename(folder).startsWith("nemu-render-"));
      rmSync(folder, { recursive: true, force: true });
    });
    mkdirSync(join(folder, "scripts"));
    writeFileSync(join(folder, "scripts/deploy-prepare.mjs"), `import {writeFileSync} from 'node:fs'; writeFileSync('prepared', 'yes'); process.exit(${failed ? 9 : 0});`);
    writeFileSync(join(folder, "scripts/start-production.mjs"), "import {existsSync,writeFileSync} from 'node:fs'; if(!existsSync('prepared'))process.exit(8); writeFileSync('started',process.env.PORT);");
    const result = spawnSync(process.execPath, [fileURLToPath(new URL("../scripts/start-render.mjs", import.meta.url))], {
      cwd: folder, encoding: "utf8", timeout: 15000, windowsHide: true,
      env: { ...process.env, ...env, DATABASE_TLS: "0", DATABASE_MIGRATION_URL: "", PORT: "10000" },
    });
    assert.ifError(result.error);
    assert.equal(result.status, failed ? 1 : 0, result.stderr);
    assert.equal(readFileSync(join(folder, "prepared"), "utf8"), "yes");
    if (failed) assert.throws(() => readFileSync(join(folder, "started")));
    else assert.equal(readFileSync(join(folder, "started"), "utf8"), "10000");
  });
}
test("Ollama supports private containers and preserves loopback default", () => {
  assert.equal(ollamaTarget({}), "http://127.0.0.1:11434/api/chat");
  for (const host of ["ollama", "ollama.railway.internal", "10.0.0.2", "192.168.1.5", "172.20.1.2"])
    assert.equal(ollamaTarget({ OLLAMA_BASE_URL: "http://" + host + ":11434" }), "http://" + host + ":11434/api/chat");
});
test("Render uses db push only when explicitly selected and never accepts data loss", t => {
  const folder=mkdtempSync(join(tmpdir(),"nemu-render-"));
  t.after(()=>{assert.equal(dirname(resolve(folder)),resolve(tmpdir()));assert.ok(basename(folder).startsWith("nemu-render-"));rmSync(folder,{recursive:true,force:true})});
  mkdirSync(join(folder,"scripts"));mkdirSync(join(folder,"node_modules/prisma/build"),{recursive:true});
  writeFileSync(join(folder,"scripts/deploy-migrate.mjs"),`await import(${JSON.stringify(new URL("../scripts/deploy-migrate.mjs",import.meta.url).href)});`);
  writeFileSync(join(folder,"node_modules/prisma/build/index.js"),"require('node:fs').writeFileSync('schema-args',JSON.stringify(process.argv.slice(2)));");
  for(const mode of ["migrate","push"]){
    const result=spawnSync(process.execPath,[fileURLToPath(new URL("../scripts/deploy-prepare.mjs",import.meta.url))],{cwd:folder,encoding:"utf8",timeout:15000,windowsHide:true,env:{...process.env,...env,DATABASE_TLS:"0",DATABASE_MIGRATION_URL:"",DATABASE_SCHEMA_MODE:mode,NEMU_SEED_DEMO:"0"}});
    assert.ifError(result.error);assert.equal(result.status,0,result.stderr);
    assert.deepEqual(JSON.parse(readFileSync(join(folder,"schema-args"),"utf8")),mode==="push"?["db","push"]:["migrate","deploy"]);
  }
});
test("disabled AI fails immediately; public targets, embedded auth, paths and redirects cannot be configured", () => {
  assert.throws(() => ollamaTarget({ NEMU_AI_ENABLED: "0" }), /belum diaktifkan/);
  for (const base of ["https://api.example.org", "http://ollama.evil.org", "http://ollama:11434/other", "http://u:p@ollama", "http://169.254.169.254", "http://ollama?url=bad", "file:///etc/passwd"])
    assert.throws(() => ollamaTarget({ OLLAMA_BASE_URL: base }));
});
