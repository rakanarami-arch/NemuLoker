export const RUBRIC = [
  ["Relevansi dengan posisi", 12],
  ["Informasi kontak jelas dan aktif", 5],
  ["Pengalaman atau proyek yang relevan", 11],
  ["Keterampilan sesuai kebutuhan posisi", 10],
  ["Pencapaian atau bukti kontribusi", 9],
  ["Struktur rapi dan mudah dibaca", 6],
  ["Keterbacaan oleh ATS", 6],
  ["Ringkas dan padat", 5],
  ["Ketepatan penulisan", 5],
  ["Informasi jujur dan dapat dipertanggungjawabkan", 7],
  ["Kata kunci sesuai deskripsi pekerjaan", 8],
  ["Portofolio atau GitHub jika relevan", 4],
  ["Format dan tata letak profesional", 5],
  ["Urutan informasi jelas", 3],
  ["CV disesuaikan untuk setiap posisi", 4],
] as const;

export type Criterion = {
  id: number;
  grade: number | null;
  block: number | null;
  quote: string;
  reason: string;
  next: string;
};
export type Suggestion = {
  block: number;
  original: string;
  proposal: string;
  reason: string;
};
export type CvChoice = {
  block: number;
  action: "accept" | "edit" | "skip";
  text?: string;
};
export type CvAssessment = {
  notices?: string[];
  criteria: Criterion[];
  suggestions: Suggestion[];
  blocks: string[];
  complete: boolean;
  score: number | null;
  covered: number;
  applicable: number;
  model: string;
  rubric: string;
  title: string;
};

export function scoreCv(
  criteria: Criterion[],
  portfolio: boolean,
  readable: boolean,
) {
  if (
    criteria.length !== RUBRIC.length ||
    new Set(criteria.map((c) => c.id)).size !== RUBRIC.length
  )
    throw new Error("Rincian penilaian belum lengkap.");
  let weighted = 0,
    covered = 0;
  for (const { id, grade } of criteria) {
    if (
      !Number.isInteger(id) ||
      id < 1 ||
      id > 15 ||
      (grade !== null && (!Number.isInteger(grade) || grade < 0 || grade > 4))
    )
      throw new Error("Nilai kriteria tidak valid.");
    if (grade === null || (id === 12 && !portfolio)) continue;
    const weight = RUBRIC[id - 1][1];
    weighted += (weight * grade) / 4;
    covered += weight;
  }
  const applicable = portfolio ? 100 : 96;
  const available =
    readable &&
    covered / applicable >= 0.8 &&
    [1, 3, 4].every((id) =>
      criteria.some((c) => c.id === id && c.grade !== null),
    );
  return {
    score: available ? Math.round((100 * weighted) / covered) : null,
    covered,
    applicable,
  };
}

export function previewCv(
  review: CvAssessment,
  choices: CvChoice[],
  confirmed: boolean,
): string[] {
  if (
    !confirmed ||
    !review.complete ||
    !Array.isArray(choices) ||
    choices.length !== review.suggestions.length ||
    new Set(choices.map((c) => c.block)).size !== choices.length
  )
    throw new Error(
      "Tinjau semua bagian dan konfirmasi fakta sebelum mengunduh.",
    );
  const blocks = [...review.blocks];
  for (const suggestion of review.suggestions) {
    const choice = choices.find((c) => c.block === suggestion.block);
    if (review.blocks[suggestion.block] !== suggestion.original || !choice)
      throw new Error("Saran sudah berubah. Muat ulang ulasan.");
    if (choice.action === "skip") continue;
    const text =
      choice.action === "accept"
        ? suggestion.proposal
        : choice.action === "edit"
          ? choice.text
          : null;
    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 5000 ||
      /[\u0000-\u0008\u000b-\u001f]/.test(text)
    )
      throw new Error("Isi usulan perlu diperiksa kembali.");
    blocks[suggestion.block] = text.trim();
  }
  return blocks;
}

const contactPattern =
  /[\w.+%-]+@[\w.-]+\.[a-z]{2,}|(?:\+?62|0)[\d ()-]{7,17}\d/gi;
const urlPattern =
  /(?:https?:\/\/|www\.|github\.com\/|linkedin\.com\/)[^\s]+/gi;

export function modelInput(blocks: string[], identifiers: string[]) {
  const joined = blocks.join("\n");
  const hasContact = new RegExp(contactPattern).test(joined);
  const hasLink = new RegExp(urlPattern).test(joined);
  const data = blocks.map((source, index) => {
    let text = source;
    for (const id of identifiers
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)) {
      text = text.replace(
        new RegExp(id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu"),
        "[identitas]",
      );
    }
    if (
      /\b(?:nama lengkap|nama depan|nama belakang|alamat|jalan|jl\.|lahir|usia|umur|gender|jenis kelamin|agama|NIK|NISN|perempuan|laki-laki|domisili)\b/i.test(
        text,
      ) ||
      (index < 2 && /^\p{Lu}\p{L}*(?:\s+\p{Lu}\p{L}*){0,4}$/u.test(text))
    )
      return "[identitas]";
    return text
      .replace(contactPattern, "[kontak]")
      .replace(urlPattern, "[tautan]")
      .replace(
        /\b(?:SMA[NK]?|SMK[N]?|SMP[N]?|universitas|sekolah|politeknik|institut)(?:\s+(?:[A-Z][\p{L}.-]*|\d+))+/gu,
        "[sekolah]",
      )
      .replace(/\b\d{10,}\b/g, "[identitas]");
  });
  return { data, hasContact, hasLink };
}
