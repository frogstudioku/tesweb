const express = require("express");
const { chromium } = require("playwright");
const path = require("path");

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/capture", async (req, res) => {
  const { url, width, height, fullPage } = req.body || {};
  let parsed;
  try { parsed = new URL(url); } catch { return res.status(400).json({ error: "URL tidak valid." }); }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    return res.status(400).json({ error: "Hanya URL HTTP/HTTPS yang didukung." });
  }

  const w = Math.max(320, Math.min(3840, Number(width) || 1440));
  const h = Math.max(320, Math.min(6000, Number(height) || 900));
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({
      viewport: { width: w, height: h },
      deviceScaleFactor: 1,
      isMobile: w <= 767,
      hasTouch: w <= 767
    });
    await page.goto(parsed.href, { waitUntil: "networkidle", timeout: 45000 }).catch(async () => {
      await page.goto(parsed.href, { waitUntil: "domcontentloaded", timeout: 30000 });
    });
    await page.screenshot({
      type: "jpeg",
      quality: 92,
      fullPage: Boolean(fullPage),
      animations: "disabled"
    }).then(buffer => {
      const host = parsed.hostname.replace(/[^a-z0-9.-]/gi, "_");
      res.setHeader("Content-Type", "image/jpeg");
      res.setHeader("Content-Disposition", `attachment; filename="webshot-${host}-${w}x${h}.jpg"`);
      res.send(buffer);
    });
  } catch (e) {
    if (!res.headersSent) res.status(500).json({ error: "Gagal mengambil screenshot. Website mungkin memblokir akses otomatis atau membutuhkan waktu lebih lama.", detail: e.message });
  } finally {
    if (browser) await browser.close();
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`WebShot Studio berjalan di http://localhost:${port}`));