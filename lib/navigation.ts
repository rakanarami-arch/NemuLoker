export function returnPath(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^\/lowongan(?:\/[a-zA-Z0-9-]+)?(?:\?[^#]*)?$/.test(value)
  )
    return "/lowongan";
  const u = new URL(value, "http://local");
  const q = new URLSearchParams();
  for (const k of ["q", "kota", "jenis", "cocok", "pemula", "hal"])
    if (u.searchParams.get(k)) q.set(k, u.searchParams.get(k)!.slice(0, 80));
  return u.pathname + (q.size ? "?" + q : "");
}
