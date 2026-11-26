import Image from 'next/image';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="shell">
      <main
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          gap: 12,
          padding: '64px 24px',
        }}
      >
        <Image src="/gc.png" alt="Global Conservation" width={938} height={266} style={{ height: 36, width: 'auto' }} />
        <p className="eyebrow" style={{ marginTop: 12 }}>
          Tautan tidak ditemukan
        </p>
        <h1>Halaman ini tidak tersedia</h1>
        <p className="lead" style={{ maxWidth: 380 }}>
          Tautan presensi mungkin sudah tidak berlaku. Silakan pindai ulang kode QR panitia atau
          hubungi meja registrasi untuk dibantu.
        </p>
        <Link
          href="/"
          className="btn btn-primary"
          style={{ marginTop: 10, textDecoration: 'none' }}
        >
          Kembali ke awal
        </Link>
      </main>
    </div>
  );
}
