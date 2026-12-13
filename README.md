# WebShot Studio

Aplikasi web untuk mengambil screenshot website pada berbagai resolusi dan mengunduhnya sebagai JPG.

## Persyaratan
- Node.js 18 atau lebih baru
- Koneksi internet untuk membuka website yang akan dicapture

## Menjalankan secara lokal
1. Ekstrak ZIP ini.
2. Buka folder `webshot-studio` di Terminal.
3. Jalankan `npm install`.
4. Jalankan `npx playwright install chromium`.
5. Jalankan `npm start`.
6. Buka `http://localhost:3000`.

## Fitur
- Preset desktop, laptop, tablet landscape/portrait, smartphone dan smartphone XL.
- Lebar dan tinggi dapat diubah manual.
- Opsi full-page screenshot.
- Output JPG kualitas 92.
- Screenshot diproses di sisi server menggunakan Playwright.

## Catatan
Preview menggunakan iframe dan dapat diblokir oleh kebijakan website (X-Frame-Options/CSP). Capture dilakukan oleh Playwright di server, jadi tidak bergantung pada iframe. Sebagian website dengan login, CAPTCHA, proteksi bot, atau pembatasan akses dapat menolak proses capture.

Untuk dipublikasikan ke internet, deploy aplikasi Node.js ini ke layanan hosting yang mendukung Node.js dan Chromium/Playwright. Jangan membuka endpoint capture sebagai layanan publik tanpa rate limit, pembatasan domain, dan perlindungan SSRF.
