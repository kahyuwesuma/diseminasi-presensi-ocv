import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Presensi — Diseminasi Akhir Hasil Penelitian Hibah Global Conservation',
  description:
    'Presensi peserta Diseminasi Akhir Hasil Penelitian Hibah Global Conservation, FISIP Universitas Mulawarman, 1 Desember 2026.',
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
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
