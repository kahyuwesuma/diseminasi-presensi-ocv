# DESIGN.md

Arah desain Diseminasi Presensi. Dokumen ini adalah sumber keputusan visual, bukan instruksi untuk agen.

## Konteks

Aplikasi acara satu hari untuk peserta dan panitia Diseminasi Akhir Hasil Penelitian. Pengguna utama membuka tautan QR dari ponsel, memilih nama, lalu presensi. Panitia memakai dasbor untuk memantau kehadiran dan klaim transport.

Dial: `ENERGY 1 / RHYTHM 1 / MOTION 1`.

- ENERGY 1: tenang dan institusional, bukan promosi.
- RHYTHM 1: satu pola tata letak yang konsisten karena tugasnya singkat dan berurutan.
- MOTION 1: hanya transisi hover, fokus, dan status loading. Tidak ada animasi dekoratif.

## Palet

Hijau institusional diturunkan dari identitas Global Conservation dan FISIP Universitas Mulawarman.

| Token | Nilai | Peran |
| --- | --- | --- |
| `--green-900` | `#0a2e21` | Teks paling kuat di atas hijau muda |
| `--green-700` | `#0f5c41` | Aksi utama, tautan, fokus |
| `--green-600` | `#14724f` | Fokus dan aksen |
| `--green-50` | `#f0f7f3` | Latar kartu terpilih dan status sukses |
| `--ink` | `#171b18` | Teks utama |
| `--ink-2` | `#343b36` | Teks sekunder kuat |
| `--muted` | `#5a655e` | Teks penjelas, rasio 6.07:1 di atas putih |
| `--muted-2` | `#5f6b63` | Placeholder dan label kecil, rasio 5.57:1 di atas putih |
| `--bg` | `#f5f4f0` | Latar halaman |
| `--surface` | `#ffffff` | Permukaan utama |
| `--surface-2` | `#faf9f6` | Permukaan sekunder |
| `--surface-3` | `#f1efea` | Permukaan tenang |
| `--line` | `#e4e1da` | Garis rambut |
| `--red` | `#a92a22` | Kesalahan dan pembatalan |
| `--amber` | `#8a5a00` | Peringatan |
| `--blue` | `#17698f` | Informasi dan klaim |

Warna status hanya dipakai untuk status, bukan dekorasi. Tidak ada gradien biru-ungu, orb, glass, atau glow.

## Tipografi

- Geist untuk teks dan antarmuka, Geist Mono untuk waktu, ID, dan angka tabular.
- Alasan: neo-grotesk yang tenang dan presisi, tetap terbaca di ponsel, dan cocok untuk aplikasi institusional tanpa terasa seperti template.
- Bobot: 500 untuk judul, label, tombol, dan angka utama; 400 untuk teks isi. Tidak ada 600, 700, atau 800.
- Skala: H1 `clamp(1.65rem, 1.35rem + 1.1vw, 2.35rem)`, H2 `1.45rem`, H3 `1.08rem`, teks isi `1rem`, label `0.8125rem`.
- Tidak ada huruf kapital bertracking. Semua label memakai sentence case.
- Tidak ada heading monospace.

## Bentuk dan Ruang

- Radius: `4px` (kontrol kecil), `8px` (input dan tombol), `12px` (kartu), `20px` (panel dan dialog). Pill `999px` hanya untuk chip tanggal dan meta.
- Spasi mengikuti kelipatan 4px: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Permukaan datar. Garis rambut memisahkan kartu dan tabel. Bayangan hanya untuk dialog dan sheet sidebar, bukan untuk kartu atau tombol.
- Motion: kartu tertaut naik 2px saat hover, tombol naik 1px lalu turun saat ditekan, hero masuk sekali saat dimuat. Semua berhenti di bawah `prefers-reduced-motion`.

## Komponen

- Tombol: tinggi minimum 44px, teks 0.95rem, radius 8px. Aksi utama hijau, aksi sekunder putih bergaris.
- Input dan select: tinggi minimum 48px, label terlihat, cincin fokus `--focus-ring`.
- Kartu pilihan: ikon 42px, judul, satu baris keterangan, chevron sebagai penanda drill-down.
- Tabel: header tetap, baris zebra tipis, status memakai badge dengan teks, bukan warna saja.
- Dialog konfirmasi: elemen `<dialog>` native, judul unik per instance, tombol Batal dan aksi destruktif.
- Sidebar admin: lebar 264px di desktop, sheet di mobile dengan scrim, Escape untuk menutup, fokus kembali ke tombol pemicu.

## Ikon

Ikon inline 18 sampai 24px dengan stroke 1.8. Dipilih karena relevansi: kalender, jam, pin lokasi, gedung, daun, dompet, pengguna, unduh, keluar. Tidak ada sparkle, robot, atau orb. Logo bank memakai aset resmi di `public/banks/`, bukan gambar ulang.

## Aksesibilitas

- Kontras teks minimal 4.5:1. Teks besar minimal 3:1.
- Target sentuh minimal 44px.
- Fokus terlihat pada semua kontrol.
- `prefers-reduced-motion: reduce` mematikan animasi dan transisi.
- Navigasi tersembunyi memakai `inert` dan `visibility: hidden`, bukan hanya digeser keluar layar.

## Aturan Konten

- Bahasa Indonesia, kalimat pendek, tanpa buzzword.
- Tidak ada em dash di teks antarmuka.
- Angka hanya dari data nyata. Sel kosong ditulis apa adanya, bukan diisi data contoh.
- Tidak ada tautan navigasi ke halaman yang belum ada.

## Yang Tidak Boleh Bergeser

- Identitas hijau institusional dan logo Global Conservation.
- Satu tugas utama per layar: pilih kelompok, pilih nama, konfirmasi, selesai.
- Struktur data peserta: Mitra GC, Staf GC, dan Lain-lain.
- Klaim transport hanya untuk Mitra GC dan Staf GC.
