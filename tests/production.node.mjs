import test from "node:test";
import assert from "node:assert/strict";
import { productionConfig, privateHost } from "../scripts/production-config.mjs";
import { ollamaTarget } from "../lib/ollama-target.mjs";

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
test("Ollama supports private containers and preserves loopback default", () => {
  assert.equal(ollamaTarget({}), "http://127.0.0.1:11434/api/chat");
  for (const host of ["ollama", "ollama.railway.internal", "10.0.0.2", "192.168.1.5", "172.20.1.2"])
    assert.equal(ollamaTarget({ OLLAMA_BASE_URL: "http://" + host + ":11434" }), "http://" + host + ":11434/api/chat");
});
test("disabled AI fails immediately; public targets, embedded auth, paths and redirects cannot be configured", () => {
  assert.throws(() => ollamaTarget({ NEMU_AI_ENABLED: "0" }), /belum diaktifkan/);
  for (const base of ["https://api.example.org", "http://ollama.evil.org", "http://ollama:11434/other", "http://u:p@ollama", "http://169.254.169.254", "http://ollama?url=bad", "file:///etc/passwd"])
    assert.throws(() => ollamaTarget({ OLLAMA_BASE_URL: base }));
});
