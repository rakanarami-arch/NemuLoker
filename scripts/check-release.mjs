import { readdir, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
const result = spawnSync("git", ["ls-files", "--cached", "-z"], { encoding: "utf8", windowsHide: true });
if (result.status !== 0) throw Error("Inisialisasi Git dan stage berkas terlebih dahulu: git add .");
const files = result.stdout.split("\0").filter(Boolean), findings = [];
if (!files.length) throw Error("Belum ada berkas dalam staging Git.");
const required = ["Dockerfile", "package-lock.json", "railway.toml", ".gitignore", ".dockerignore", "DEPLOYMENT.md", "runtime/database.mjs", "lib/cv_docx.py", "public/templates/siswa-aktif.docx", "public/templates/lulusan-baru.docx"];
for (const f of required) if (!files.includes(f)) findings.push(f + ": berkas rilis belum masuk Git");
const manifest = JSON.parse(await readFile("package.json", "utf8"));
const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
for (const kind of ["dependencies", "devDependencies"]) {
  const declared = manifest[kind] || {}, locked = lock.packages?.[""]?.[kind] || {};
  if (Object.keys(declared).length !== Object.keys(locked).length || Object.entries(declared).some(([name, version]) => locked[name] !== version))
    findings.push("package-lock.json: dependency belum sesuai package.json; jalankan npm.cmd install sebelum commit/push");
}
for (const file of files) {
  if (/(^|\/)(node_modules|\.next|\.local|test-results|playwright-report)(\/|$)|(^|\/)\.env(?!\.example$)|(^|\/).*backup-|calibration\/(packet|results)\//.test(file)) findings.push(file + ": berkas privat/hasil lokal masuk Git");
  if (/\.(png|jpeg|jpg|docx|ico|woff2?)$/.test(file)) continue;
  const content = await readFile(file, "utf8");
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|re_[A-Za-z0-9]{25,}/.test(lines[i])) findings.push(file + ":" + (i + 1) + ": kemungkinan kunci privat/token");
  }
}
for (const name of ["app", "components", "lib", "runtime", "scripts", "prisma", "public"]) {
  async function walk(folder) {
    for (const item of await readdir(folder, { withFileTypes: true })) {
      const file = folder + "/" + item.name;
      if (item.isDirectory()) { if (!["vendor", "__pycache__"].includes(item.name)) await walk(file); }
      else if (!files.includes(file)) findings.push(file + ": source/aset belum terlacak Git");
    }
  }
  await walk(name);
}
if (findings.length) { console.error(findings.join("\n")); process.exitCode = 1; }
else console.log("LULUS: " + files.length + " berkas terlacak; source/aset lengkap; tidak ada rahasia terdeteksi oleh pemeriksaan pola. Tetap tinjau git diff --cached sebelum push.");
