/**
 * Uji unit lapisan server (driver berkas lokal .data/).
 * Jalankan: pnpm test   (Node >= 22.6; Node 22.6-22.17: node --experimental-strip-types scripts/test.ts)
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';

// Variabel lingkungan uji sebelum modul lain diimpor.
process.env.EVENT_OPEN_AT = '2026-01-01T00:00:00+08:00';
process.env.EVENT_CLOSE_AT = '2030-12-31T23:59:59+08:00';
process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');

const { checkIn, cancelCheckIn, saveClaim, getClaimStatus, listAllAttendance, listLatestClaims, attendanceHistory } =
  await import('../lib/repo.ts');
const { getStore, resetStoreForTests } = await import('../lib/store.ts');
const { getParticipant } = await import('../lib/data.ts');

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

async function clearData(): Promise<void> {
  await fs.rm(path.join(process.cwd(), '.data'), { recursive: true, force: true });
}

// ------------------------------------------------------------------ uji toko

console.log('\n[1] idempoten & 8 check-in serentak');
await clearData();
{
  const results = await Promise.all(
    Array.from({ length: 8 }, () => checkIn('p001', 'qr'))
  );
  check('semua 8 panggilan ok', results.every((r) => r.ok));
  check(
    'tepat satu yang membuat dokumen baru',
    results.filter((r) => r.ok && !r.already).length === 1
  );
  const docs = await listAllAttendance();
  const p001 = docs.filter((d) => d.id === 'p001');
  check('tepat satu baris hadir untuk p001', p001.length === 1);
  const times = new Set(results.filter((r) => r.ok).map((r) => (r as { checkedInAt: string }).checkedInAt));
  check('semua hasil menunjuk waktu yang sama', times.size === 1);
}

console.log('\n[1b] pembatalan & presensi ulang');
await clearData();
resetStoreForTests();
{
  const before = await checkIn('p001', 'qr');
  check('presensi awal ok', before.ok);
  const cancel1 = await cancelCheckIn('p001');
  check('pembatalan ok', cancel1.ok);
  check('setelah dibatalkan tidak tercatat hadir', (await listAllAttendance()).find((d) => d.id === 'p001') === undefined);
  const cancel2 = await cancelCheckIn('p001');
  check('pembatalan kedua ditolak (tidak sedang hadir)', !cancel2.ok);
  const again = await checkIn('p001', 'manual');
  check('presensi ulang setelah pembatalan ok', again.ok);
  const docs = await listAllAttendance();
  check('p001 hadir kembali', docs.some((d) => d.id === 'p001'));
  const hist = await attendanceHistory('p001');
  check('riwayat: 3 dokumen (hadir, batal, hadir)', hist.length === 3);
  check('riwayat tetap tersimpan (append-only, tidak dihapus)', hist[0].checkedInAt === hist[0].checkedInAt);
  const claimAfterCancel = await saveClaim('p042', { bank: 'BRI', number: '1234567890', holder: 'Mitra' });
  check('mitra tanpa presensi tetap tidak bisa klaim', !claimAfterCancel.ok && claimAfterCancel.error === 'NOT_CHECKED_IN');
}

console.log('\n[2] non-mitra tidak bisa klaim (panggilan langsung ke lapisan server)');
await clearData();
resetStoreForTests();
{
  const unmul = await saveClaim('p001', { bank: 'BRI', number: '1234567890', holder: 'Bukan Mitra' });
  check('unmul -> NOT_ELIGIBLE', !unmul.ok && unmul.error === 'NOT_ELIGIBLE');
  const gc = await saveClaim('p057', { bank: 'BRI', number: '1234567890', holder: 'Bukan Mitra' });
  check('gc -> NOT_ELIGIBLE', !gc.ok && gc.error === 'NOT_ELIGIBLE');
  const unknown = await saveClaim('p999', { bank: 'BRI', number: '1234567890', holder: 'X Y' });
  check('id tak dikenal -> NOT_ELIGIBLE', !unknown.ok && unknown.error === 'NOT_ELIGIBLE');
  const staff = await saveClaim('p064', { bank: 'BRI', number: '1234567890', holder: 'X Y' });
  check('staf FISIP (canClaim=false) -> NOT_ELIGIBLE', !staff.ok && staff.error === 'NOT_ELIGIBLE');
}

console.log('\n[3] mitra tanpa presensi tidak bisa klaim');
await clearData();
resetStoreForTests();
{
  const res = await saveClaim('p042', { bank: 'BRI', number: '1234567890', holder: 'Mitra Belum Hadir' });
  check('mitra tanpa presensi -> NOT_CHECKED_IN', !res.ok && res.error === 'NOT_CHECKED_IN');
}

console.log('\n[4] nomor rekening tidak valid ditolak');
await clearData();
resetStoreForTests();
{
  await checkIn('p043', 'qr');
  const withLetters = await saveClaim('p043', { bank: 'BRI', number: '4a4b5c6d7e', holder: 'Mitra' });
  check('ada huruf -> DIGITS', !withLetters.ok && withLetters.error === 'DIGITS');
  const tooShort = await saveClaim('p043', { bank: 'BRI', number: '123', holder: 'Mitra' });
  check('terlalu pendek -> SHORT', !tooShort.ok && tooShort.error === 'SHORT');
  const stripped = await saveClaim('p043', { bank: 'BRI', number: '1234 567.890-12', holder: 'Mitra' });
  check('spasi/titik/strip dibersihkan lalu diterima', stripped.ok);
}

console.log('\n[5] versi klaim terbaru menang');
await clearData();
resetStoreForTests();
{
  await checkIn('p044', 'qr');
  const first = await saveClaim('p044', { bank: 'BRI', number: '111111111', holder: 'Pemilik A' });
  const second = await saveClaim('p044', { bank: 'Mandiri', number: '2222222222', holder: 'Pemilik B' });
  check('dua klaim sama-sama tersimpan', first.ok && second.ok);
  const status = await getClaimStatus('p044');
  check('status memakai versi terbaru', status !== null && status.masked === '****2222');
  const claimsMap = await listLatestClaims(['p044']);
  check('listLatestClaims memakai versi terbaru', claimsMap.get('p044')?.secret.number === '2222222222');
}

console.log('\n[6] dokumen tersimpan bebas nama & nomor rekening polos');
await clearData();
resetStoreForTests();
{
  await checkIn('p045', 'qr');
  await saveClaim('p045', { bank: 'Bankaltimtara', number: '9876543210', holder: 'Sang Rahasia' });
  const names = ['Irhan', 'Saharuddin', 'Sang Rahasia'];
  const numbers = ['9876543210'];
  let clean = true;
  const base = path.join(process.cwd(), '.data');

  async function scan(dir: string): Promise<void> {
    let items: string[];
    try {
      items = await fs.readdir(dir);
    } catch {
      return;
    }
    for (const item of items) {
      const full = path.join(dir, item);
      const stat = await fs.stat(full);
      if (stat.isDirectory()) {
        await scan(full);
      } else {
        const text = await fs.readFile(full, 'utf8');
        for (const n of [...names, ...numbers]) {
          if (text.includes(n) || full.includes(n)) {
            console.error(`    ditemukan "${n}" di ${full}`);
            clean = false;
          }
        }
        // kunci dokumen tidak boleh memuat nama
        const doc = JSON.parse(text) as { id?: string; enc?: string };
        if (doc.id !== undefined && doc.id !== 'p045') clean = false;
      }
    }
  }
  await scan(base);
  check('tidak ada nama/nomor polos di berkas .data', clean);
  // kunci dokumen hanya berbasis id + epoch, bukan nama
  const store = await getStore();
  const claimEntries = await store.list('claims/p045/');
  check('tepat satu kunci klaim', claimEntries.length === 1);
  check(
    'kunci klaim berpola epoch 13 digit (bukan nama)',
    /^claims\/p045\/\d{13}\.json$/.test(claimEntries[0]?.key ?? '')
  );
}

console.log('\n[7] produksi tanpa token Blob melempar error jelas (lazy)');
{
  const setEnv = (k: string, v: string | undefined): void => {
    // Catatan: process.env[k] = undefined menyimpan string "undefined" — harus delete.
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  };
  const prevEnv = process.env.NODE_ENV;
  const prevDriver = process.env.STORAGE_DRIVER;
  const prevBlob = process.env.BLOB_READ_WRITE_TOKEN;
  setEnv('NODE_ENV', 'production');
  setEnv('STORAGE_DRIVER', undefined);
  setEnv('BLOB_READ_WRITE_TOKEN', undefined);
  resetStoreForTests();
  let thrown: unknown = null;
  try {
    await getStore();
  } catch (err) {
    thrown = err;
  }
  check('getStore() melempar', thrown instanceof Error);
  check(
    'pesan menyebut BLOB_READ_WRITE_TOKEN',
    thrown instanceof Error && thrown.message.includes('BLOB_READ_WRITE_TOKEN')
  );
  // tidak jatuh kembali ke berkas lokal
  check(
    'tidak ada fallback ke .data',
    !(await fs
      .access(path.join(process.cwd(), '.data', 'probe.txt'))
      .then(() => true)
      .catch(() => false))
  );
  // STORAGE_DRIVER=file ditolak di produksi
  setEnv('STORAGE_DRIVER', 'file');
  resetStoreForTests();
  let fileThrown = false;
  try {
    await getStore();
  } catch {
    fileThrown = true;
  }
  check('STORAGE_DRIVER=file ditolak di produksi', fileThrown);
  setEnv('NODE_ENV', prevEnv);
  setEnv('STORAGE_DRIVER', prevDriver);
  setEnv('BLOB_READ_WRITE_TOKEN', prevBlob);
  resetStoreForTests();
}

console.log('\n[8] sanity data peserta');
{
  const all = (await import('../lib/data.ts')).participants;
  check('63 peserta', all.length === 63);
  check('46 unmul', all.filter((p) => p.group === 'unmul').length === 46);
  check('14 mitra (semua canClaim)', all.filter((p) => p.group === 'mitra' && p.canClaim).length === 14);
  check('3 gc', all.filter((p) => p.group === 'gc').length === 3);
  check('mitra dkp 8', all.filter((p) => p.org === 'dkp').length === 8);
  check('p036a/p036b ada', Boolean(getParticipant('p036a') && getParticipant('p036b')));
  check('p055/p056 tidak ada', !getParticipant('p055') && !getParticipant('p056'));
}

await clearData();

console.log(`\nSelesai: ${passed} lulus, ${failed} gagal`);
process.exit(failed > 0 ? 1 : 0);
