import type { DB } from "./server";
import type { Slot } from "./domain";

// MariaDB permits ORDER BY inside JSON_ARRAYAGG; TiDB/MySQL do not.
// Fetch ordered rows instead, preserving alternative options and complete windows.
export async function loadCatalogShifts(connection: Pick<DB, "rows">) {
  const rows = await connection.rows(`
    SELECT o.jobId,o.id AS optionId,w.dayIndex,w.startMinute,w.endMinute
    FROM job_shift_options o LEFT JOIN job_shift_windows w ON w.optionId=o.id
    ORDER BY o.jobId,o.ordinal,o.id,w.dayIndex,w.startMinute,w.endMinute,w.id
  `);
  const options = new Map<string, Map<string, Slot[]>>();
  for (const row of rows) {
    const jobId = String(row.jobId), optionId = String(row.optionId);
    if (!options.has(jobId)) options.set(jobId, new Map());
    const jobOptions = options.get(jobId)!;
    if (!jobOptions.has(optionId)) jobOptions.set(optionId, []);
    if (row.dayIndex !== null) jobOptions.get(optionId)!.push({
      day: Number(row.dayIndex), start: Number(row.startMinute), end: Number(row.endMinute),
    });
  }
  return new Map([...options].map(([id, groups]) => [id, [...groups.values()]]));
}
