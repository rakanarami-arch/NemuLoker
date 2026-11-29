import type { Filters } from "./domain";
export function filters(
  input: Record<string, string | string[] | undefined>,
): Filters {
  return Object.fromEntries(
    ["q", "kota", "jenis", "pemula", "cocok", "hal"].flatMap((k) =>
      typeof input[k] === "string" && input[k]
        ? [[k, input[k].slice(0, 80)]]
        : [],
    ),
  );
}
export function query(f: Filters) {
  const s = new URLSearchParams(
    Object.entries(f).filter((p): p is [string, string] => !!p[1]),
  ).toString();
  return s ? "?" + s : "";
}
