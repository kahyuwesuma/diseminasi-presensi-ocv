import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  subsets: ['latin'],
  variable: '--font-geist-sans',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Presensi · Diseminasi Akhir Hasil Penelitian',
  description:
    'Presensi peserta Diseminasi Akhir Hasil Penelitian, Hibah kolaborasi Global Conservation/Yayasan Laut Biru Kepulauan Derawan dan FISIP Universitas Mulawarman, 1 Desember 2026.',
  robots: { index: false, follow: false },
  icons: { icon: '/gc.png' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f5c41',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
