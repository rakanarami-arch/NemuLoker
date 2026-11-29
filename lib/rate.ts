// Single-process local pilot. Counts contain no profile or connection identifiers.
const counts = new Map<string, { end: number; n: number }>();
export function permitted(bucket: string, max: number, period = 60000) {
  const now = Date.now(),
    prev = counts.get(bucket);
  if (!prev || prev.end <= now) {
    counts.set(bucket, { end: now + period, n: 1 });
    return true;
  }
  return ++prev.n <= max;
}
