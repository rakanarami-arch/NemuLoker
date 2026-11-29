import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.EDGE_PATH || undefined,
});
const baseURL = process.env.BETTER_AUTH_URL || "http://127.0.0.1:3000";
try {
  console.log(
    "Chromium",
    browser.version(),
    "360x780 · 1.6 Mbps down / 750 Kbps up · RTT 150 ms · CPU x4",
  );
  for (const path of ["/lowongan", "/lowongan/demo-01"]) {
    const samples = [];
    for (let i = 0; i < 3; i++) {
      const ctx = await browser.newContext({
        baseURL,
        viewport: { width: 360, height: 780 },
        isMobile: true,
        deviceScaleFactor: 2,
      });
      try {
        const setup = await ctx.request.post("/api/profil", {
          headers: { Origin: baseURL },
          multipart: { action: "save", age: "17", education: "siswa" },
        });
        if (!setup.ok()) throw Error("Profil uji gagal");
        const page = await ctx.newPage(),
          cdp = await ctx.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
        await cdp.send("Network.emulateNetworkConditions", {
          offline: false,
          latency: 150,
          downloadThroughput: 1600000 / 8,
          uploadThroughput: 750000 / 8,
        });
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        await page.addInitScript(() => {
          new PerformanceObserver((list) => {
            window.lastLcp = list.getEntries().at(-1)?.startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
        });
        await page.goto(path, { waitUntil: "networkidle" });
        await page
          .getByRole("heading", {
            name:
              path === "/lowongan" ? "Cari lowongan" : "Asisten katalog buku",
            exact: true,
          })
          .first()
          .waitFor();
        await page.waitForTimeout(1500);
        const lcp = await page.evaluate(() => window.lastLcp);
        if (!lcp) throw Error("LCP belum tersedia");
        samples.push(Math.round(lcp));
      } finally {
        await ctx.close();
      }
    }
    const median = [...samples].sort((a, b) => a - b)[1];
    console.log(
      path,
      samples,
      "median",
      median,
      "ms",
      median <= 2500 ? "LULUS" : "DI ATAS TARGET",
    );
  }
} finally {
  await browser.close();
}
