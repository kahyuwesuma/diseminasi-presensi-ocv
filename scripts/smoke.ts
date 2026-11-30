/**
 * Uji asap HTTP setelah `pnpm build` (jalankan: pnpm smoke).
 * Memeriksa: token benar -> 200, token salah -> 404, ekspor tanpa sesi -> 401.
 */

import { spawn } from 'node:child_process';
import path from 'node:path';

const PORT = 3100;
const TOKEN = process.env.EVENT_TOKEN ?? 'token-uji-dev-2026';
const BASE = `http://127.0.0.1:${PORT}`;

function onceReady(): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const poll = (): void => {
      fetch(`${BASE}/admin`, { redirect: 'manual' })
        .then((r) => {
          if (r.status < 500) resolve();
          else retry();
        })
        .catch(retry);
    };
    const retry = (): void => {
      if (Date.now() - started > 30_000) {
        reject(new Error('Server tidak siap setelah 30 detik'));
        return;
      }
      setTimeout(poll, 300);
    };
    poll();
  });
}

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean): void {
  if (cond) {
    passed++;
    console.log(`  ok   ${name}`);
  } else {
    failed++;
    console.error(`  GAGAL ${name}`);
  }
}

const server = spawn(
  process.execPath,
  [path.join('node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(PORT)],
  {
    cwd: process.cwd(),
    stdio: 'ignore',
    env: { ...process.env },
  },
);

try {
  await onceReady();

  const good = await fetch(`${BASE}/p/${TOKEN}`);
  const goodHtml = await good.text();
  check(`/p/<token> -> 200`, good.status === 200);
  check('berisi pilihan kelompok tamu', goodHtml.includes('Pilih kelompok'));
  check('berisi kartu Mitra GC', goodHtml.includes('Mitra GC'));
  check('berisi kartu Lain-lain', goodHtml.includes('Lain-lain'));

  const bad = await fetch(`${BASE}/p/token-salah`);
  check('/p/token-salah -> 404', bad.status === 404);

  const exportNoSession = await fetch(`${BASE}/admin/export?type=attendance`, {
    redirect: 'manual',
  });
  check('/admin/export tanpa sesi -> 401', exportNoSession.status === 401);

  const adminLogin = await fetch(`${BASE}/admin`, { redirect: 'manual' });
  const adminHtml = await adminLogin.text();
  check('/admin (belum login) -> halaman PIN', adminHtml.includes('PIN'));
} finally {
  server.kill('SIGTERM');
  // Tunggu proses anak benar-benar berhenti sebelum keluar; di Windows,
  // process.exit saat handle anak masih menutup bisa memicu assertion libuv.
  await new Promise<void>((resolve) => {
    if (server.exitCode !== null) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, 3000);
    server.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

console.log(`\nSelesai: ${passed} lulus, ${failed} gagal`);
process.exit(failed > 0 ? 1 : 0);
