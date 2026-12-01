import https from "node:https";
import http2 from "node:http2";
import { spawn } from "node:child_process";

const base = new URL(process.argv[2] || "https://nemu-loker.vercel.app");
if (base.protocol !== "https:" || base.username || base.password || base.pathname !== "/" || base.search || base.hash)
  throw Error("Gunakan origin HTTPS tanpa path atau kredensial.");
const selectHeaders = headers => Object.fromEntries(
  ["location", "content-type", "content-length", "allow"].filter(key => headers[key] !== undefined).map(key => [key, headers[key]]),
);

async function probe(protocol, path, method = "GET") {
  const result = { protocol, method, path };
  const headers = method === "POST" ? { origin: base.origin, "content-type": "application/x-www-form-urlencoded", "content-length": "0" } : {};
  try {
    await new Promise((resolve, reject) => {
      let client, request, timer;
      let complete = false;
      const finish = error => {
        if (complete) return;
        complete = true;
        clearTimeout(timer);
        client?.destroy();
        if (error) reject(error); else resolve();
      };
      const receive = responseHeaders => {
        result.headers = selectHeaders(responseHeaders);
        result.bytes = 0;
      };
      if (protocol === "HTTP/2") {
        client = http2.connect(base.origin);
        client.once("error", finish);
        request = client.request({ ":method": method, ":path": path, ...headers });
        request.once("response", responseHeaders => {
          result.status = responseHeaders[":status"];
          receive(responseHeaders);
        });
        request.on("data", chunk => { result.bytes += chunk.length; });
        request.once("end", () => finish());
      } else {
        request = https.request(new URL(path, base), { method, headers, ALPNProtocols: ["http/1.1"] }, response => {
          result.status = response.statusCode;
          receive(response.headers);
          response.on("data", chunk => { result.bytes += chunk.length; });
          response.once("error", finish);
          response.once("aborted", () => finish(Error("Respons terputus.")));
          response.once("end", () => finish());
        });
      }
      request.once("error", finish);
      timer = setTimeout(() => { request.destroy(); finish(Error("Timeout 20 detik.")); }, 20000);
      request.end();
    });
  } catch (error) {
    result.error = error.code || error.message;
    if (error.cause?.code) result.cause = error.cause.code;
  }
  // No cookies, login tokens, profile data or response bodies are logged.
  return result;
}

async function auditRuntime() {
  if (!process.env.npm_execpath) return { error: "Jalankan melalui npm.cmd run diagnose:production." };
  return new Promise(resolve => {
    const child = spawn(process.execPath, [process.env.npm_execpath, "audit", "--omit=dev", "--json"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", chunk => { output = (output + chunk).slice(-2 * 1024 * 1024); });
    child.stderr.resume();
    const timer = setTimeout(() => child.kill(), 30000);
    child.once("error", error => { clearTimeout(timer); resolve({ error: error.code || "Audit tidak tersedia." }); });
    child.once("close", () => {
      clearTimeout(timer);
      try {
        const report = JSON.parse(output);
        resolve({ counts: report.metadata?.vulnerabilities, findings: Object.entries(report.vulnerabilities || {}).map(([name, item]) => ({
          name, severity: item.severity, isDirect: item.isDirect, range: item.range,
          fixAvailable: item.fixAvailable, advisories: item.via.filter(via => typeof via === "object").map(via => ({ title: via.title, url: via.url })),
        })), ...(report.error ? { error: report.error.code || "Audit registry gagal." } : {}) });
      } catch { resolve({ error: "Audit tidak menghasilkan JSON; periksa akses npm registry." }); }
    });
  });
}

console.log("Diagnosis baca-saja; POST guest dikirim tanpa cookie akun dan tanpa data profil.");
const [responses, audit] = await Promise.all([
  Promise.all(["HTTP/1.1", "HTTP/2"].flatMap(protocol => [
    probe(protocol, "/api/health"), probe(protocol, "/api/guest"), probe(protocol, "/api/guest", "POST"),
  ])),
  auditRuntime(),
]);
console.log(JSON.stringify({ origin: base.origin, responses, runtimeAudit: audit }, null, 2));
