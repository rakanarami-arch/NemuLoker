import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";
loadEnvFile(".env");
const origin = process.env.NEMU_TEST_ORIGIN || "http://127.0.0.1:3000";
test("F04 penutupan serentak di MariaDB dan pemeriksaan ulang tab aktif", async ({
  page,
}) => {
  const { db, transaction, disconnect } =
    await import("../../runtime/database.mjs");
  const { curate } = await import("../../runtime/curation.mjs");
  const id = randomUUID();
  try {
    await db.run(
      "INSERT INTO jobs SELECT ?,employerId,title,status,1,UTC_TIMESTAMP(3),deadline,details FROM jobs WHERE id='demo-01'",
      [id],
    );
    const { recordTerms, recordPlacement } =
      await import("../../runtime/catalog.mjs");
    const [fixture] = await db.rows("SELECT details FROM jobs WHERE id=?", [
      id,
    ]);
    const details =
      typeof fixture.details === "string"
        ? JSON.parse(fixture.details)
        : fixture.details;
    await transaction(async (s) => {
      await recordTerms(s, id, 1, details, "uji", "Fixture");
      await recordPlacement(s, id, details);
    });
    await page.request.post("/api/profil", {
      headers: { Origin: origin },
      multipart: { action: "save", age: "17", education: "siswa" },
    });
    await page.goto("/lowongan/" + id);
    await expect(
      page.getByRole("button", { name: /Buka formulir resmi/ }),
    ).toBeVisible();
    await transaction((s) =>
      curate(s, "kurator-uji", {
        action: "review",
        status: "closed",
        reason: "Batas demo tercapai",
        id,
        version: 1,
        students: false,
        light: false,
        diploma: false,
      }),
    );
    const res = await page.request.post("/api/posisi/" + id + "/lamar", {
      headers: { Origin: origin },
      maxRedirects: 0,
    });
    expect(res.headers().location).toContain("/lowongan/" + id);
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await expect(
      page.locator("#utama:visible").getByText("Posisi sudah ditutup.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Buka formulir resmi/ }),
    ).toHaveCount(0);
  } finally {
    await db.run("DELETE FROM jobs WHERE id=?", [id]);
    await disconnect();
  }
});
