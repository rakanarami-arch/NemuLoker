import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
const random = () => randomBytes(32).toString("base64url");
const source = await readFile(".env.example", "utf8"),
  pass = random();
const config = source
  .replaceAll("demo-local-change", pass)
  .replace("local-root-change", random())
  .replace("BETTER_AUTH_SECRET=", "BETTER_AUTH_SECRET=" + random());
try {
  await writeFile(".env", config, { flag: "wx", mode: 0o600 });
  console.log(".env lokal dibuat.");
} catch (e) {
  if (e.code !== "EEXIST") throw e;
  console.log(".env yang sudah ada dipertahankan.");
}
