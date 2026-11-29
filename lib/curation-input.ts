import { z } from "zod";
import type { Slot } from "./domain";
const shift = z
  .object({
    day: z.number().int().min(0).max(6),
    start: z.number().int().min(0).max(1439),
    end: z.number().int().min(0).max(1439),
  })
  .refine((s) => s.start !== s.end);
function parseShifts(raw: string) {
  if (!raw.trim()) return [];
  return raw
    .trim()
    .split(/\r?\n/)
    .map((line) =>
      line.split(";").map((part) => {
        const m = /^\s*([1-7])\s+(\d{2}):(\d{2})-(\d{2}):(\d{2})\s*$/.exec(
          part,
        );
        if (
          !m ||
          [m[2], m[4]].some((x) => +x > 23) ||
          [m[3], m[5]].some((x) => +x >= 60)
        )
          throw Error("Format sif belum sesuai.");
        return {
          day: Number(m[1]) - 1,
          start: Number(m[2]) * 60 + Number(m[3]),
          end: Number(m[4]) * 60 + Number(m[5]),
        };
      }),
    );
}
export function readTerms(f: FormData) {
  const val = (k: string) => String(f.get(k) ?? "").trim(),
    num = (k: string) => (val(k) === "" ? null : Number(val(k)));
  const rules = z
    .object({
      tasks: z.string().min(8).max(2000),
      min: z.number().int().min(15).max(100),
      max: z.number().int().min(15).max(100).nullable(),
      amount: z.number().int().min(0).max(1e9).nullable(),
      unit: z.enum(["sif", "jam", "hari", "bulan"]),
      kind: z.enum(["Magang", "Paruh waktu"]),
      experience: z.enum(["Tanpa pengalaman", "Perlu pengalaman"]).nullable(),
      shifts: z.array(z.array(shift).min(1).max(21)).max(8),
      portfolioRequired: z.boolean(),
    })
    .refine((x) => x.max === null || x.max >= x.min);
  return rules.parse({
    tasks: val("tasks"),
    min: num("min"),
    max: num("max"),
    amount: num("amount"),
    unit: val("unit"),
    kind: val("kind"),
    experience: val("experience") || null,
    shifts: parseShifts(val("shifts")),
    portfolioRequired: f.has("portfolioRequired"),
  });
}
export function lightShifts(options: Slot[][]) {
  return (
    options.length > 0 &&
    options.every((o) => {
      const minutes = Array(7).fill(0);
      for (const s of o) {
        if (s.start < 360 || s.end > 1080 || s.end <= s.start) return false;
        minutes[s.day] += s.end - s.start;
      }
      return minutes.every((n) => n <= 180);
    })
  );
}
