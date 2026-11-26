import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Hanya berpengaruh di `next dev`: izinkan akses via 127.0.0.1/localhost
  // (mis. saat menguji dari mesin lain atau alamat IP lokal).
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
};

export default nextConfig;
