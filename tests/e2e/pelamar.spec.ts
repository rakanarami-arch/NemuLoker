import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const origin = process.env.NEMU_TEST_ORIGIN || "http://127.0.0.1:3000";
test("alur pelamar, peta tanpa GPS, template, profil dan kanal simulasi", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.locator("a.skip")).toBeFocused();
  await page.getByRole("button", { name: "Cari lowongan" }).click();
  await page.getByRole("link", { name: "Lengkapi profil" }).click();
  await page.getByLabel("Usia dalam tahun").fill("17");
  await page.getByLabel("Status pendidikan").selectOption("siswa");
  await page.getByRole("button", { name: "Tambah rentang" }).click();
  await page.getByRole("button", { name: "Simpan profil dan kembali" }).click();
  await page.waitForURL("**/lowongan*");
  await page.getByLabel("Posisi atau perusahaan").fill("Asisten katalog");
  await page.getByLabel("Hanya jadwal cocok").check();
  await page.getByRole("button", { name: "Terapkan filter" }).click();
  await expect(page.locator("article").first()).toContainText("Jadwal cocok");
  await page.getByRole("button", { name: "Peta Kota Bandung" }).click();
  await expect(
    page.getByRole("heading", { name: "Alamat penempatan" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tutup peta" }).click();
  await page.locator("article a").first().click();
  await page.getByRole("link", { name: "Pilih template CV" }).click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("link", { name: "Unduh CV Siswa SMA/SMK aktif" })
    .click();
  expect((await download).suggestedFilename()).toBe("siswa-aktif.docx");
  await page.getByRole("link", { name: "Kembali ke posisi asal" }).click();
  await page.getByRole("link", { name: "Kelola CV di profil" }).click();
  await page
    .locator("input[type=file]")
    .setInputFiles("public/templates/siswa-aktif.docx");
  await page.getByRole("button", { name: "Simpan CV", exact: true }).click();
  await expect(
    page.getByRole("link", { name: /Unduh CV aktif/ }),
  ).toBeVisible();
  const baseline = await (await page.request.get("/api/profil")).body();
  const invalid = await page.request.post("/api/profil", {
    headers: { Origin: origin },
    multipart: {
      action: "upload",
      file: {
        name: "rusak.docx",
        mimeType: "application/octet-stream",
        buffer: Buffer.from("invalid"),
      },
    },
  });
  expect(invalid.status()).toBe(400);
  expect(await (await page.request.get("/api/profil")).body()).toEqual(
    baseline,
  );
  const other = await browser.newContext({ baseURL: origin });
  expect((await other.request.get("/api/profil")).status()).toBe(401);
  await other.close();
  await page
    .getByRole("link", { name: "Kembali ke lowongan", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Buka formulir resmi (demo)" })
    .click();
  await expect(page).toHaveURL(/kanal-demo/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("F06 pengiriman ulang memperoleh tanda terima yang sama", async ({
  request,
}) => {
  const data = {
    headers: { Origin: origin },
    form: { key: randomUUID(), category: "Syarat keliru" },
    maxRedirects: 0,
  };
  const url = "/api/posisi/demo-01/laporan";
  const a = await request.post(url, data);
  const b = await request.post(url, data);
  expect(a.status()).toBe(303);
  expect(b.headers().location).toBe(a.headers().location);
  expect(a.headers().location).toContain("terima=");
});
test("detail tertutup, profil asal, admin privat dan tampilan 360/1280", async ({
  page,
}) => {
  await page.goto("/lowongan/demo-20");
  await expect(
    page.locator("#utama:visible").getByText("Posisi sudah ditutup.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Buka formulir/ })).toHaveCount(
    0,
  );
  await page.goto("/admin");
  await expect(page.getByLabel("Kata sandi")).toBeVisible();
  await expect(page.locator("#utama:visible").getByText("Antrean laporan")).toHaveCount(0);
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [
      "/",
      "/lowongan/demo-01",
      "/template-cv",
      "/profil",
      "/admin",
    ]) {
      await page.goto(path);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path,
      ).toBe(true);
    }
  }
});
