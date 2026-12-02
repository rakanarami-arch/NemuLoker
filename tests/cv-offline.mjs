import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { makeDocx, readCv, validateCv, DOCX, PDF } from "../lib/cv-files.ts";
import { previewCv, scoreCv, modelInput } from "../lib/cv-rubric.ts";
import {compactFixture} from "./cv-model-fixture.ts";

const criteria = Array.from({ length: 15 }, (_, i) => ({
  id: i + 1,
  grade: 3,
  block: 1,
  quote: "Proyek",
  reason: "Bukti terbaca",
  next: "Tinjau",
}));
test("72 dari 96 = 75%; portofolio wajib yang absen bernilai nol", () => {
  assert.deepEqual(scoreCv(criteria, false, true), {
    score: 75,
    covered: 96,
    applicable: 96,
  });
  assert.deepEqual(
    scoreCv(
      criteria.map((c) => (c.id === 12 ? { ...c, grade: 0 } : c)),
      true,
      true,
    ),
    { score: 72, covered: 100, applicable: 100 },
  );
});
test("cakupan, keterbacaan, dan tiga kriteria kunci membatasi publikasi skor", () => {
  for (const id of [1, 3, 4]) {
    assert.equal(
      scoreCv(
        criteria.map((c) => (c.id === id ? { ...c, grade: null } : c)),
        false,
        true,
      ).score,
      null,
    );
  }
  assert.equal(
    scoreCv(
      criteria.map((c) => (c.id >= 6 ? { ...c, grade: null } : c)),
      false,
      true,
    ).score,
    null,
  );
  assert.equal(scoreCv(criteria, false, false).score, null);
  assert.throws(() =>
    scoreCv([...criteria.slice(1), criteria[1]], false, true),
  );
});
test("ekspor memuat bagian utuh, menolak usulan usang, mempertahankan asli, melewati saran kedua", async () => {
  const blocks = [
    "Siswa Rekaan",
    "Mengisi formulir peserta.",
    "Merapikan meja.",
  ];
  const original = await makeDocx(blocks);
  const hash = (buffer) => createHash("sha256").update(buffer).digest("hex");
  const before = hash(original);
  const valid = await validateCv(
    new File([original], "contoh.docx", { type: DOCX }),
  );
  assert.deepEqual(await readCv(valid.bytes, DOCX), { blocks, complete: true });
  const review = {
    blocks,
    complete: true,
    suggestions: [
      {
        block: 1,
        original: blocks[1],
        proposal: "Merekap data peserta.",
        reason: "Menjelaskan tugas",
      },
      {
        block: 2,
        original: blocks[2],
        proposal: "Menyusun laporan keuangan.",
        reason: "Periksa fakta",
      },
    ],
  };
  const choices = [
    { block: 1, action: "edit", text: "Merekap peserta bazar." },
    { block: 2, action: "skip" },
  ];
  assert.throws(() => previewCv(review, choices, false));
  assert.throws(() => previewCv({ ...review, complete: false }, choices, true));
  assert.throws(() =>
    previewCv({ ...review, blocks: ["A", "B", "C"] }, choices, true),
  );
  const revised = await makeDocx(previewCv(review, choices, true));
  const parsed = await readCv(revised, DOCX);
  assert.deepEqual(parsed.blocks, [
    blocks[0],
    "Merekap peserta bazar.",
    blocks[2],
  ]);
  assert.equal(hash(original), before);
});
test("penyamaran menghilangkan kontak, usia, sekolah, nama dan URL pribadi", () => {
  const { data, hasLink, hasContact } = modelInput(
    [
      "Nara Uji",
      "Usia 17",
      "nara@example.test",
      "082123456789",
      "Proyek di SMA Kota Bandung",
      "https://example.test/portfolio",
    ],
    ["Nara Uji"],
  );
  assert.ok(hasLink && hasContact);
  assert.doesNotMatch(data.join(" "), /Nara|17|example|082|Bandung/);
});
test("CV lebih dari 4 MB, MIME palsu, dan DOCX rusak ditolak", async () => {
  await assert.rejects(
    validateCv(
      new File([new Uint8Array(4 * 1024 * 1024 + 1)], "x.pdf", { type: PDF }),
    ),
  );
  await assert.rejects(
    validateCv(new File(["dummy"], "x.docx", { type: PDF })),
  );
  await assert.rejects(readCv(Buffer.from("PKspoiled"), DOCX));
});

function imagePdf() {
  const head = "%PDF-1.4\n";
  const content = "q 10 0 0 10 0 0 cm /Im0 Do Q";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>",
    "<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream",
    "<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 1 >>\nstream\nX\nendstream",
  ];
  let file = head;
  const offsets = [0];
  objects.forEach((o, i) => {
    offsets.push(file.length);
    file += i + 1 + " 0 obj\n" + o + "\nendobj\n";
  });
  const start = file.length;
  return Buffer.from(
    file +
      "xref\n0 6\n0000000000 65535 f \n" +
      offsets
        .slice(1)
        .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
        .join("") +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n",
  );
}
test("PDF pindai terbaca sebagai berkas tetapi tidak menyediakan bukti ataupun skor", async () => {
  const scan = imagePdf();
  await validateCv(new File([scan], "hasil-pindai.pdf", { type: PDF }));
  assert.deepEqual(await readCv(scan, PDF), { blocks: [], complete: false });
});

test("respons model lokal terkontrol: validasi sumber, revisi, dan penilaian ulang", async (t) => {
  // Node's TypeScript runner needs an explicit extension for bundler-style imports.
  const { registerHooks } = await import("node:module");
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (
        /\/lib\/cv(?:-[a-z]+)?\.ts$/.test(context.parentURL||"") &&
        specifier.startsWith("./cv-")
      )
        return nextResolve(specifier + ".ts", context);
      return nextResolve(specifier, context);
    },
  });
  t.after(() => hooks.deregister());
  const { assessCv, evaluateResponse, exportCv } = await import("../lib/cv.ts");
  const job = {
    title: "Admin demo",
    tasks: "Merekap peserta di Excel.",
    portfolioRequired: false,
  };
  const blocks = [
    "Nara Rekaan",
    "Merekap peserta bazar di Excel.",
    "Merapikan meja.",
    "nara@example.test",
  ];
  const doc = { blocks, complete: true };
  const evaluated = criteria.map((c) => ({
    ...c,
    block: 1,
    quote: "peserta bazar",
    taskQuote: "Merekap peserta",
  }));
  const fixture = {
    criteria: evaluated,
    suggestions: [
      {
        block: 1,
        original: blocks[1],
        proposal: "Merekap peserta bazar menggunakan Excel.",
        reason: "Memperjelas tindakan.",
      },
    ],
  };
  assert.throws(() =>
    evaluateResponse(
      {
        ...fixture,
        criteria: [
          { ...evaluated[0], quote: "kutipan keliru" },
          ...evaluated.slice(1),
        ],
      },
      doc,
      job,
      [],
      "uji",
    ),
  );
  const previousCloud = process.env.OLLAMA_NO_CLOUD,
    previousModel = process.env.OLLAMA_MODEL;
  process.env.OLLAMA_NO_CLOUD = "1";
  process.env.OLLAMA_MODEL = "uji-lokal";
  t.after(() => {
    if (previousCloud === undefined) delete process.env.OLLAMA_NO_CLOUD;
    else process.env.OLLAMA_NO_CLOUD = previousCloud;
    if (previousModel === undefined) delete process.env.OLLAMA_MODEL;
    else process.env.OLLAMA_MODEL = previousModel;
  });
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "http://127.0.0.1:11434/api/chat");
    assert.doesNotMatch(opts.body, /Nara Rekaan|nara@example/);
    return Response.json({
      message: {
        content: JSON.stringify(
          compactFixture(calls++ === 0 ? fixture : { criteria: evaluated, suggestions: [] },JSON.parse(JSON.parse(opts.body).messages[1].content)),
        ),
      },
    });
  });
  const original = await makeDocx(blocks);
  const result = await assessCv(original, DOCX, job, ["Nara Rekaan"]);
  const revision = await exportCv(
    result,
    [{ block: 1, action: "accept" }],
    true,
  );
  const rerun = await assessCv(revision, DOCX, job, ["Nara Rekaan"]);
  assert.equal(rerun.blocks[1], fixture.suggestions[0].proposal);
  assert.equal(calls, 2);
  assert.equal(typeof result.score, "number");
  await assert.rejects(
    assessCv(imagePdf(), PDF, job, []),
    /Teks CV belum terbaca/,
  );
  assert.equal(calls, 2);
});
