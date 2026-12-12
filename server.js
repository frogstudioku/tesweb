import express from "express";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import dns from "node:dns/promises";
import net from "node:net";
import { fileURLToPath } from "node:url";

const app = express();
app.use(express.json({ limit: "10kb" }));
app.use((req, res, next) => {
  res.set({ "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" });
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
const here = path.dirname(fileURLToPath(import.meta.url));
let busy = false;

app.get("/", (_q, r) => r.sendFile(path.join(here, "index.html")));
app.get("/api/health", (_q, r) => r.json({ ok: true }));

// Blokir alamat internal agar server tidak disalahgunakan
function isPrivate(ip) {
  if (net.isIPv6(ip)) return ip === "::" || /^(::1$|f[cd]|fe80|::ffff:(10|127|169\.254|172\.(1[6-9]|2\d|3[01])|192\.168)\.)/i.test(ip);
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}
async function assertSafe(u) {
  const x = new URL(u);
  if (!/^https?:$/.test(x.protocol)) throw new Error("Link harus diawali http atau https");
  const ips = await dns.lookup(x.hostname, { all: true });
  if (!ips.length || ips.some((i) => isPrivate(i.address))) throw new Error("Alamat ini tidak diizinkan");
}
const run = (cmd, args) => new Promise((ok, no) => {
  const p = spawn(cmd, args, { stdio: "ignore" });
  p.on("error", no);
  p.on("exit", (c) => (c === 0 ? ok() : no(new Error("Konversi ke MP4 gagal"))));
});

app.post("/api/record", async (req, res) => {
  if (busy) return res.status(429).json({ error: "Server sedang merekam, coba lagi sebentar" });
  busy = true;
  const { url, width, height, mode, seconds } = req.body || {};
  const W = Math.min(2560, Math.max(200, Math.round(+width) || 1280));
  const H = Math.min(1600, Math.max(200, Math.round(+height) || 720));
  const S = Math.min(30, Math.max(3, Math.round(+seconds) || 10));
  const tmp = await mkdtemp(path.join(tmpdir(), "rec-"));
  let browser;
  try {
    await assertSafe(url);
    browser = await chromium.launch({ args: ["--no-sandbox"] });
    const mobile = mode === "phone" || mode === "tablet";
    const ctx = await browser.newContext({
      viewport: { width: W, height: H }, deviceScaleFactor: 1,
      isMobile: mobile, hasTouch: mobile,
      recordVideo: { dir: tmp, size: { width: W, height: H } },
    });
    await ctx.route("**/*", async (route) => {
      const u = route.request().url();
      if (!/^https?:/.test(u)) return route.continue();
      try { await assertSafe(u); route.continue(); } catch { route.abort(); }
    });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: "load", timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1000);
    // Scroll otomatis dari atas ke bawah selama S detik
    await page.evaluate((s) => new Promise((done) => {
      const t0 = performance.now();
      const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      const step = (now) => {
        const p = Math.min(1, (now - t0) / (s * 1000));
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        scrollTo({ top: max * e, behavior: "instant" });
        p < 1 ? requestAnimationFrame(step) : done();
      };
      requestAnimationFrame(step);
    }), S);
    await page.waitForTimeout(800);
    await ctx.close();
    const webm = path.join(tmp, (await readdir(tmp)).find((f) => f.endsWith(".webm")));
    const mp4 = path.join(tmp, "out.mp4");
    await run("ffmpeg", ["-y", "-i", webm, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
      "-pix_fmt", "yuv420p", "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2", "-movflags", "+faststart", mp4]);
    res.type("video/mp4").send(await readFile(mp4));
  } catch (e) {
    res.status(400).json({ error: e.message || "Gagal merekam" });
  } finally {
    await browser?.close().catch(() => {});
    await rm(tmp, { recursive: true, force: true });
    busy = false;
  }
});

app.listen(process.env.PORT || 3000);
