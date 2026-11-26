# Presensi QR & Klaim Uang Transport

Aplikasi kecil untuk **Diseminasi Akhir Hasil Penelitian Hibah Global Conservation**
(FISIP Universitas Mulawarman, Selasa 1 Desember 2026, 08.00–13.00 WITA,
Ibis Samarinda Hotel): presensi 63 peserta tatap muka lewat QR, plus pengisian
data rekening (klaim uang transport) untuk 14 mitra.

- Next.js (App Router) + TypeScript strict, pnpm, Node 22, tanpa database.
- Semua teks antarmuka dalam bahasa Indonesia, tanpa login untuk peserta,
  tanpa instal aplikasi (cukup pindai QR dengan ponsel).

## Menjalankan

```sh
pnpm install
cp .env.example .env.local   # lalu isi nilainya (lihat di bawah)
pnpm dev                     # http://localhost:3000/p/<EVENT_TOKEN>
```

Variabel lingkungan (lihat `.env.example`):

| Variabel | Keterangan |
| --- | --- |
| `EVENT_TOKEN` | Token tautan QR — **wajib saat build**. QR mencetak `https://<domain>/p/<EVENT_TOKEN>`. Token lain otomatis 404. |
| `ADMIN_PIN` | PIN login `/admin`. |
| `SESSION_SECRET` | Kunci HMAC cookie sesi admin (acak panjang). |
| `ENCRYPTION_KEY` | Kunci AES-256-GCM data rekening: base64 dari 32 byte (`openssl rand -base64 32`). |
| `EVENT_OPEN_AT` / `EVENT_CLOSE_AT` | Jendela presensi QR, ISO dengan `+08:00`. Presensi manual admin mengabaikan jendela ini. Klaim dibuka s.d. `EVENT_CLOSE_AT` + 24 jam. |
| `BLOB_READ_WRITE_TOKEN` | Diisi otomatis Vercel saat Vercel Blob aktif. |
| `STORAGE_DRIVER` | Opsional: paksa `blob`/`file`. `file` ditolak di produksi. |

Uji dan build:

```sh
pnpm test     # uji unit aturan bisnis (driver berkas lokal) — Node >= 22.6
pnpm build    # tidak butuh token Blob
pnpm smoke    # uji HTTP setelah build (token benar 200, token salah 404, ekspor 401)
```

## Desain penyimpanan (tanpa database)

Seluruh data runtime adalah dokumen JSON di balik satu modul `lib/store.ts`
(dengan antarmuka `create` / `list` / `read` / `exists`, **create-only**,
tidak pernah menimpa/menghapus):

- **Produksi** — Vercel Blob (`@vercel/blob`), dipilih bila `BLOB_READ_WRITE_TOKEN`
  tersedia. `create()` memakai `put(..., { allowOverwrite: false, addRandomSuffix: false })`
  yang atomik di sisi server; bila gagal karena key sudah ada, `create()` mengembalikan
  `false` (diverifikasi ulang dengan `head()`).
- **Pengembangan** — berkas di bawah `.data/` (di-gitignore), hanya saat
  `NODE_ENV !== 'production'`; atomik lewat flag berkas `wx` (EEXIST → `false`).
  Gunakan `STORAGE_DRIVER=blob` di dev bila ingin mencoba driver Blob.
- **Produksi tanpa token** — `getStore()` melempar error jelas secara *lazy*
  (saat permintaan pertama, bukan saat import/build). Tidak pernah jatuh ke
  berkas lokal.

Kunci dokumen:

- `attendance/{participantId}/{epochMs 13 digit}.json` — append-only:
  `{id, checkedInAt, method: 'qr'|'manual', cancelled?}`. Dokumen terbaru
  per orang menang; jika bertanda `cancelled`, orang itu tidak tercatat hadir.
  **Pembatalan oleh admin** menulis dokumen baru `cancelled: true` (tidak ada
  yang dihapus); setelah dibatalkan peserta bisa presensi ulang (QR maupun
  manual). Presensi tetap idempoten: bila status terakhir aktif, permintaan
  ulang menampilkan waktu asli dan tidak menulis dokumen baru.
- `claims/{participantId}/{epochMs 13 digit}.json` — append-only:
  `{id, savedAt, enc}`. Kunci terbesar (terbaru) menang; tabrakan milidetik
  yang sama diatasi dengan +1 ms.

URL Blob tidak rahasia, maka **nama dan data rekening tidak pernah** masuk
kunci maupun isi dokumen secara polos: isi rekening disimpan sebagai `enc` =
base64(IV 12 byte + tag 16 byte + ciphertext) AES-256-GCM atas
`{bank, number, holder}`, dengan kunci `ENCRYPTION_KEY`. Dekripsi hanya
dilakukan di sisi admin (tabel tersamarkan `****1234`, CSV penuh).

Aturan bisnis selalu divalidasi di server (`lib/repo.ts`): jendela waktu,
`canClaim`, kehadiran harus ada lebih dulu, nomor rekening hanya angka
(pemisah spasi/titik/strip dibuang) minimal 5 digit, bank 2–80 karakter,
pemilik 2–100 karakter. Klien tidak pernah dipercaya.

## Admin

`/admin` — login PIN (perbandingan timing-safe), cookie `httpOnly`
bertanda tangan HMAC, `sameSite=lax`, `secure` di produksi, berlaku 8 jam.
Dasbor: rekap hadir/klaim, indikator penyimpanan, presensi manual (mengabaikan
jendela waktu), tombol **Batalkan** per baris kehadiran (untuk koreksi salah
catat — dengan konfirmasi; peserta bisa presensi ulang), tabel klaim tersamarkan,
daftar kehadiran penuh. Pilihan nama di presensi manual dan tabel menampilkan
afiliasi otomatis (instansi mitra / Unmul / GC).
Ekspor CSV: `/admin/export?type=attendance|claims` (UTF-8 BOM, waktu WITA,
401 tanpa sesi; nomor rekening ditulis `="..."` agar Excel memperlakukannya
sebagai teks).

## Yang tidak dicakup

- **Deployment**: membuat project di Vercel, set Environment Variables, aktifkan
  Vercel Blob, dan `vercel deploy` — semua di luar lingkup ini (folder ini siap
  di-push; `vercel.json` sudah membatasi region ke `sin1`).
- **Driver Blob tidak pernah diuji lokal** — tidak ada token/store nyata di
  sandbox; pemetaan konflik `put()` → `create() = false` ditulis berdasar
  tipe/README `@vercel/blob` versi terpasang (2.9.0) dan diverifikasi ulang
  dengan `head()`.
- **Pencetakan QR** — bukan bagian aplikasi; cukup cetak QR untuk
  `https://<domain>/p/<EVENT_TOKEN>` (satu QR untuk semua peserta).
- Peserta Zoom tidak masuk sistem; nomor undangan 55–56 (Balai Pengelolaan
  Kelautan Pontianak/Balikpapan) memang tidak termasuk 63 peserta terdaftar —
  mereka diarahkan ke meja registrasi.
- Tanpa rate limiting login admin, tanpa analitik, tanpa pustaka komponen.

## Struktur

```
app/p/[token]/page.tsx    halaman peserta statis (token tunggal, lainnya 404)
app/actions.ts            server action: presensi, klaim, status klaim
app/admin/                dasbor, action admin, ekspor CSV
components/Flow.tsx       alur peserta (klien, satu mesin keadaan)
lib/store.ts              penyimpanan create-only (Blob / berkas lokal)
lib/repo.ts               aturan bisnis
lib/crypto.ts             AES-256-GCM data rekening
lib/auth.ts               sesi admin (PIN timing-safe, HMAC cookie)
lib/data.ts               data 63 peserta (data/participants.json)
data/participants.json    sumber kebenaran peserta (63: unmul 46, mitra 14, gc 3)
scripts/test.ts           uji unit; scripts/smoke.ts uji HTTP
```
