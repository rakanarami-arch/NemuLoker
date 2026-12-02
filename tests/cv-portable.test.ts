import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { writeDocx, readDocx } from "../lib/cv-docx.mjs";
import { readZip, writeZip } from "../lib/cv-zip.mjs";
import { makeDocx, readCv, validateCv, DOCX, PDF } from "../lib/cv-files";
import { cronAuthorized } from "../runtime/cron-auth.mjs";

const blocks = ["Pelamar Rekaan", "Proyek sekolah & organisasi <contoh>", "Mengolah data menggunakan lembar kerja."];
const editDoc = (update:(entries:Map<string,Buffer>)=>void) => {
  const entries = readZip(writeDocx(blocks)); update(entries);
  return writeZip([...entries]);
};

test("DOCX writer rejects characters that would corrupt XML or lose Unicode text", () => {
  for (const value of ["bad\u0000text", "bad\ufffe", "broken\ud800"])
    expect(() => writeDocx([value])).toThrow();
});

test("Node DOCX roundtrip preserves text and emits editable A4 single-column OOXML", async () => {
  const bytes = await makeDocx(blocks), entries = readZip(bytes);
  expect(await readCv(bytes,DOCX)).toEqual({blocks,complete:true});
  const text = entries.get("word/document.xml")!.toString();
  expect(text).toContain('w:w="11906"'); expect(text).toContain('w:num="1"');
  expect(text).toContain("&amp;"); expect(text).toContain("&lt;contoh&gt;");
});

test("both distributed templates can be parsed without Python", async () => {
  for (const name of ["siswa-aktif","lulusan-baru"]) {
    const parsed = await readDocx(readFileSync(`public/templates/${name}.docx`));
    expect(parsed.blocks.length).toBeGreaterThan(2);
  }
});

test("DOCX namespaces are resolved rather than relying on a particular prefix", async () => {
  const bytes = editDoc(entries => entries.set("word/document.xml",Buffer.from(entries.get("word/document.xml")!.toString().replaceAll("w:","q:").replace("xmlns:w=","xmlns:q="))));
  expect((await readDocx(bytes)).blocks).toEqual(blocks);
});

test("DOCX table text is retained while complete mapping is explicitly false", async () => {
  const bytes = editDoc(entries => entries.set("word/document.xml",Buffer.from(entries.get("word/document.xml")!.toString().replace("<w:sectPr>","<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Pengalaman tabel</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:sectPr>"))));
  const parsed = await readDocx(bytes);
  expect(parsed.blocks.at(-1)).toBe("Pengalaman tabel"); expect(parsed.complete).toBe(false);
});

test("DOCX active fields, macros, entity declarations and external file links are rejected", async () => {
  const cases = [
    editDoc(entries => entries.set("word/vbaProject.bin",Buffer.from("macro"))),
    editDoc(entries => entries.set("word/document.xml",Buffer.from(entries.get("word/document.xml")!.toString().replace("<w:body>","<w:body><w:fldSimple w:instr='DDE malicious'/>")))),
    editDoc(entries => entries.set("word/document.xml",Buffer.from("<!DOCTYPE root [<!ENTITY custom 'expanded'>]>"+entries.get("word/document.xml")!.toString()))),
    editDoc(entries => entries.set("word/_rels/document.xml.rels",Buffer.from('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rBad" Type="something/hyperlink" Target="file:///private" TargetMode="External"/></Relationships>'))),
  ];
  for (const bytes of cases) await expect(readDocx(bytes)).rejects.toThrow();
});

test("passive HTTPS hyperlinks are never fetched and make completeness false", async () => {
  const bytes = editDoc(entries => entries.set("word/_rels/document.xml.rels",Buffer.from('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rLink" Type="something/hyperlink" Target="https://example.invalid/not-fetched" TargetMode="External"/></Relationships>')));
  expect((await readDocx(bytes)).complete).toBe(false);
});

test("ZIP rejects duplicate names, traversal, bad checksums and truncation", () => {
  for(const names of [["same.xml","SAME.xml"],["../document.xml"],["word\\document.xml"]])
    expect(()=>readZip(writeZip(names.map(name=>[name,"synthetic"])))).toThrow();
  const bytes=writeDocx(blocks), corrupted=Buffer.from(bytes); corrupted[60]^=1;
  expect(()=>readZip(corrupted)).toThrow();
  expect(()=>readZip(bytes.subarray(0,bytes.length-8))).toThrow();
});

test("ZIP inflation is bounded even if the declared expanded size lies", () => {
  const bytes=writeZip([["bomb.xml",deflateRawSync(Buffer.alloc(1024*1024,65))]]);
  const directory=bytes.readUInt32LE(bytes.length-6);
  bytes.writeUInt16LE(8,8); bytes.writeUInt32LE(1,22);
  bytes.writeUInt16LE(8,directory+10); bytes.writeUInt32LE(1,directory+24);
  expect(()=>readZip(bytes)).toThrow();
});

test("oversized uploads and wrong MIME are rejected before document processing", async () => {
  await expect(validateCv(new File([Buffer.alloc(4*1024*1024+1)],"large.pdf",{type:PDF}))).rejects.toThrow("4 MB");
  await expect(validateCv(new File([writeDocx(blocks)],"cv.docx",{type:PDF}))).rejects.toThrow();
});

function textPdf(extra="") {
  const content="BT /F1 12 Tf 20 150 Td (Pelamar Rekaan) Tj 0 -18 Td (Proyek sekolah) Tj ET";
  const objects=[`<< /Type /Catalog /Pages 2 0 R ${extra} >>`,"<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",`<< /Length ${content.length} >>\nstream\n${content}\nendstream`,"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let file="%PDF-1.4\n"; const offsets=[0];
  objects.forEach((text,index)=>{offsets.push(Buffer.byteLength(file));file+=`${index+1} 0 obj\n${text}\nendobj\n`});
  const start=Buffer.byteLength(file);
  return Buffer.from(file+"xref\n0 6\n0000000000 65535 f \n"+offsets.slice(1).map(value=>String(value).padStart(10,"0")+" 00000 n \n").join("")+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
}

test("PDF text is extracted with Node and never claims a complete visual mapping", async () => {
  const result=await readCv(textPdf(),PDF);
  expect(result.blocks.join(" ")).toContain("Pelamar Rekaan");
  expect(result.blocks.join(" ")).toContain("Proyek sekolah"); expect(result.complete).toBe(false);
});

test("PDF actions hidden with escaped names are rejected", async () => {
  await expect(readCv(textPdf("/Open#41ction << /S /Java#53cript /J#53 (untrusted) >>"),PDF)).rejects.toThrow();
});

test("maintenance requires a configured exact bearer secret", () => {
  const secret="m".repeat(48);
  expect(cronAuthorized("Bearer "+secret,secret)).toBe(true);
  for(const header of [null,"",secret,"Bearer incorrect","bearer "+secret])expect(cronAuthorized(header,secret)).toBe(false);
  expect(cronAuthorized("Bearer "+secret,undefined)).toBe(false);
});
