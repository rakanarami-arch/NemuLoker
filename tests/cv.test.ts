import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assessCv, DOCX, evaluateResponse, exportCv } from "../lib/cv";
import { makeDocx, readCv } from "../lib/cv-files";
import {compactFixture} from "./cv-model-fixture";

const job = {
  title: "Admin toko",
  tasks: "Merekap peserta di Excel.",
  portfolioRequired: false,
};
const blocks = [
  "Nara Rekaan",
  "Merekap peserta bazar menggunakan Excel.",
  "Menyusun meja bazar.",
  "nara@example.test",
];
const criteria = Array.from({ length: 15 }, (_, i) => ({
  id: i + 1,
  grade: 3,
  block: 1,
  quote: "peserta bazar",
  taskQuote: "Merekap peserta",
  reason: "Ada kegiatan terkait.",
  next: "Tambahkan hasil yang dapat kamu jelaskan.",
}));
const suggestions = [
  {
    block: 1,
    original: blocks[1],
    proposal: "Merekap peserta bazar memakai Excel.",
    reason: "Memperjelas kegiatan.",
  },
  {
    block: 2,
    original: blocks[2],
    proposal: "Menyusun meja untuk bazar.",
    reason: "Memperjelas konteks.",
  },
];
const fixture = { criteria, suggestions };

describe("Penilaian terstruktur", () => {
  beforeEach(() => {
    vi.stubEnv("OLLAMA_NO_CLOUD", "1");
    vi.stubEnv("OLLAMA_MODEL", "model-uji");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("membaca berkas asli dan hasil ekspor melalui respons Ollama terkontrol", async () => {
    const original = await makeDocx(blocks);
    const originalCopy = Buffer.from(original);
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, options: RequestInit) => {
        expect(url).toBe("http://127.0.0.1:11434/api/chat");
        const body = JSON.parse(String(options.body));
        expect(body.messages[1].content).not.toMatch(/Nara|nara@/);
        const content = calls++ === 0 ? fixture : { criteria, suggestions: [] };
        return Response.json({ message: { content: JSON.stringify(compactFixture(content,JSON.parse(body.messages[1].content))) } });
      }),
    );
    const review = await assessCv(original, DOCX, job, ["Nara Rekaan"]);
    const revised = await exportCv(
      review,
      [
        { block: 1, action: "accept" },
        { block: 2, action: "skip" },
      ],
      true,
    );
    expect((await readCv(revised, DOCX)).blocks).toEqual([
      blocks[0],
      suggestions[0].proposal,
      blocks[2],
      blocks[3],
    ]);
    expect(
      (await assessCv(revised, DOCX, job, ["Nara Rekaan"])).score,
    ).toBeTypeOf("number");
    expect(original.equals(originalCopy)).toBe(true);
    expect(calls).toBe(2);
  }, 30000);
  it("memeriksa kelengkapan, referensi tugas dan blok sebelum menerima hasil", () => {
    const evaluate = (raw: unknown) =>
      evaluateResponse(raw, { blocks, complete: true }, job, [], "uji");
    expect(() =>
      evaluate({ ...fixture, criteria: criteria.slice(1) }),
    ).toThrow();
    expect(() =>
      evaluate({
        ...fixture,
        criteria: [
          { ...criteria[0], taskQuote: "Data yang dikarang" },
          ...criteria.slice(1),
        ],
      }),
    ).toThrow();
    expect(() =>
      evaluate({
        ...fixture,
        criteria: [
          { ...criteria[0], quote: "Bukti yang dikarang" },
          ...criteria.slice(1),
        ],
      }),
    ).toThrow();
    expect(() =>
      evaluate({
        ...fixture,
        suggestions: [{ ...suggestions[0], original: "blok lain" }],
      }),
    ).toThrow();
  });
  it("memeriksa portofolio wajib, tata letak, kontak dan kesetaraan profil", () => {
    const doc = { blocks, complete: false };
    const review = evaluateResponse(
      fixture,
      doc,
      { ...job, portfolioRequired: true },
      [],
      "uji",
    );
    expect(review.criteria[11].grade).toBe(0);
    expect(review.criteria[12].grade).toBeNull();
    expect(review.criteria[1].grade).toBe(4);
    const changed = evaluateResponse(
      fixture,
      { ...doc, blocks: [...blocks, "Usia 17", "Perempuan"] },
      { ...job, portfolioRequired: true },
      [],
      "uji",
    );
    expect(changed.score).toBe(review.score);
  });
  it("teks DOCX lengkap tetap tidak membuktikan tata letak visual", async () => {
    const review = evaluateResponse(
      fixture,
      { blocks, complete: true },
      job,
      ["Nara Rekaan"],
      "uji",
    );
    expect(review.complete).toBe(true);
    expect(review.criteria.find((c) => c.id === 13)?.grade).toBeNull();
    expect(review.covered).toBe(91);
    expect(review.score).toBeTypeOf("number");
    const exported = await exportCv(
      review,
      [{ block: 1, action: "accept" }, { block: 2, action: "skip" }],
      true,
    );
    expect((await readCv(exported, DOCX)).blocks[1]).toBe(suggestions[0].proposal);
  });
});
