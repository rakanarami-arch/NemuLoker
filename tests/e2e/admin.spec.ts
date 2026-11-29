import { test, expect } from "@playwright/test";
import { randomUUID, randomBytes, createHmac } from "node:crypto";
import { loadEnvFile } from "node:process";
loadEnvFile(".env");
function totp(secret: string) {
  const bits = [...secret.toUpperCase()]
    .map((c) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(c)
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  const key = Buffer.from(
    (bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  return String(
    (mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000,
  ).padStart(6, "0");
}
test("kurator dengan TOTP menerbitkan draf lalu menutup posisi yang sedang dibaca", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const origin = process.env.NEMU_TEST_ORIGIN || "http://127.0.0.1:3000";
  test.skip(
    !!process.env.LOCAL_MYSQL2_PATH,
    "Better Auth dan Prisma diperlukan untuk uji login penuh",
  );
  const { prisma, disconnect } = await import("../../runtime/database.mjs");
  const { hashPassword } = await import("better-auth/crypto");
  const id = randomUUID(),
    email = id + "@example.test",
    password = randomBytes(24).toString("base64url"),
    title = "Asisten uji " + id.slice(0, 8);
  const candidate = await browser.newContext({
    baseURL: origin,
  });
  try {
    await prisma.user.create({
      data: {
        id,
        email,
        emailVerified: true,
        name: "Kurator rekaan",
        role: "curator",
        createdAt: new Date(),
        updatedAt: new Date(),
        accountRows: {
          create: {
            id: randomUUID(),
            accountId: id,
            providerId: "credential",
            password: await hashPassword(password),
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
      },
    });
    await page.goto("/admin");
    await page.getByLabel("Email admin").fill(email);
    await page.getByLabel("Kata sandi").fill(password);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await page.getByLabel("Kunci penyiapan").waitFor();
    expect(
      (
        await page.request.post("/api/admin", {
          headers: { Origin: origin },
          form: { action: "create" },
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await page.request.post("/api/auth/sign-up/email", {
          headers: { Origin: origin },
          data: {},
        })
      ).status(),
    ).toBe(404);
    const setupSecret = await page.getByLabel("Kunci penyiapan").inputValue();
    const recovery = (await page
      .getByLabel("Kode pemulihan", { exact: true })
      .textContent())!
      .trim()
      .split(/\s+/)[0];
    const code = totp(await page.getByLabel("Kunci penyiapan").inputValue());
    await page
      .getByLabel("Kode pemulihan sudah disimpan secara pribadi")
      .check();
    await page.getByLabel("Kode autentikator").fill(code);
    await page.getByRole("button", { name: "Periksa kode" }).click();
    await expect(
      page.getByRole("heading", { name: "Ruang kurasi", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await page.getByLabel("Email admin").fill(email);
    await page.getByLabel("Kata sandi").fill(password);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await page.getByRole("button", { name: "Gunakan kode pemulihan" }).click();
    await page.getByLabel("Kode pemulihan", { exact: true }).fill(recovery);
    await page.getByRole("button", { name: "Periksa kode" }).click();
    await expect(
      page.getByRole("heading", { name: "Ruang kurasi", exact: true }),
    ).toBeVisible();
    expect(await prisma.session.count({ where: { userId: id } })).toBe(1);
    expect(
      (
        await page.request.post("/api/auth/two-factor/verify-backup-code", {
          headers: { Origin: origin },
          data: { code: recovery, trustDevice: false },
        })
      ).ok(),
    ).toBe(false);
    await page.getByRole("button", { name: "Keluar", exact: true }).click();
    await page.getByLabel("Email admin").fill(email);
    await page.getByLabel("Kata sandi").fill(password);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await page
      .getByLabel("Kode autentikator", { exact: true })
      .fill(totp(setupSecret));
    await page.getByRole("button", { name: "Periksa kode" }).click();
    await expect(
      page.getByRole("heading", { name: "Ruang kurasi", exact: true }),
    ).toBeVisible();
    await page.locator("#utama:visible").getByText("Buat draf untuk Ruang Baca Reka").click();
    const draft = page
      .locator("#utama:visible details")
      .filter({ hasText: "Buat draf untuk" });
    await draft.getByLabel("Nama posisi").fill(title);
    await draft
      .getByLabel("Tugas sehari-hari")
      .fill("Merekap barang dan menyusun daftar.");
    await draft.getByLabel(/Alasan dan/).fill("Uji katalog rekaan.");
    await draft.getByRole("button", { name: "Simpan draf" }).click();
    const item = page
      .locator("#utama:visible details")
      .filter({ has: page.locator("summary", { hasText: title }) });
    await item.locator("summary").click();
    await item.getByLabel("Keputusan").selectOption("published");
    await item.getByLabel(/Identitas pemberi/).check();
    await item.getByLabel(/Kanal simulasi/).check();
    await item.getByLabel(/Alasan dan/).fill("Dua pemeriksaan demo selesai.");
    await item.getByRole("button", { name: "Simpan keputusan" }).click();
    const job = await prisma.job.findFirstOrThrow({ where: { title } });
    const tab = await candidate.newPage();
    await candidate.request.post("/api/profil", {
      headers: { Origin: origin },
      multipart: { action: "save", age: "18", education: "lulusan" },
    });
    await tab.goto("/lowongan/" + job.id);
    await expect(
      tab.getByRole("button", { name: /Buka formulir resmi/ }),
    ).toBeVisible();
    await item.locator("summary").click();
    await item.getByLabel("Keputusan").selectOption("closed");
    await item.getByLabel(/Alasan dan/).fill("Simulasi penutupan.");
    await item.getByRole("button", { name: "Simpan keputusan" }).click();
    await expect(item.locator("summary")).toContainText("closed");
    await tab.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    await expect(
      tab.locator("#utama:visible").getByText("Posisi sudah ditutup.", { exact: true }),
    ).toBeVisible();
    await expect(item.locator("summary")).toContainText("closed");
    await prisma.user.update({ where: { id }, data: { role: "disabled" } });
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await expect(page.getByLabel("Email admin")).toBeVisible();
    expect(
      (
        await page.request.post("/api/admin", {
          headers: { Origin: origin },
          form: { action: "create" },
        })
      ).status(),
    ).toBe(403);
  } finally {
    await candidate.close();
    await prisma.job.deleteMany({ where: { title } });
    await prisma.user.deleteMany({ where: { id } });
    await disconnect();
  }
});
