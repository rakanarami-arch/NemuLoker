import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db, transaction, disconnect } from "../runtime/database.mjs";
import { curate, Conflict } from "../runtime/curation.mjs";
after(disconnect);
test("F05 dua admin dengan versi sama, satu perubahan dan satu audit", async () => {
  const id = await transaction((s) =>
    curate(s, "uji-a", {
      action: "create",
      title: "Uji transaksi",
      tasks: "Rekap barang rekaan",
      reason: "Uji atomik",
    }),
  );
  try {
    const change = {
      id,
      version: 1,
      action: "review",
      status: "closed",
      reason: "Tutup posisi uji",
      students: false,
      diploma: false,
      light: false,
    };
    const results = await Promise.allSettled(
      ["uji-a", "uji-b"].map((actor) =>
        transaction((s) => curate(s, actor, change)),
      ),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.ok(
      results.some(
        (r) => r.status === "rejected" && r.reason instanceof Conflict,
      ),
    );
    assert.equal(
      (await db.rows("SELECT id FROM audit_events WHERE jobId=?", [id])).length,
      2,
    );
  } finally {
    await db.run("DELETE FROM jobs WHERE id=?", [id]);
  }
});
test("F08–F09 sesi kedaluwarsa dan penghapusan turunan CV", async () => {
  const id = randomUUID(),
    cv = randomUUID();
  try {
    await db.run("INSERT INTO search_sessions (id,expiresAt) VALUES (?,UTC_TIMESTAMP(3))", [
      id,
    ]);
    assert.equal(
      (
        await db.rows(
          "SELECT id FROM search_sessions WHERE id=? AND expiresAt>UTC_TIMESTAMP(3)",
          [id],
        )
      ).length,
      0,
    );
    await db.run("INSERT INTO profile_cvs VALUES (?,?,?,?,?,?,?)", [
      cv,
      id,
      "1",
      "uji.docx",
      "test/data",
      1,
      Buffer.from("x"),
    ]);
    await db.run(
      "INSERT INTO cv_reviews VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(3))",
      [randomUUID(), cv, "demo-01", "1", 1, randomUUID(), "{}"],
    );
    await db.run("DELETE FROM search_sessions WHERE id=?", [id]);
    assert.equal(
      (await db.rows("SELECT id FROM cv_reviews WHERE cvId=?", [cv])).length,
      0,
    );
    assert.equal(
      (await db.rows("SELECT id FROM profile_cvs WHERE id=?", [cv])).length,
      0,
    );
  } finally {
    await db.run("DELETE FROM search_sessions WHERE id=?", [id]);
  }
});
