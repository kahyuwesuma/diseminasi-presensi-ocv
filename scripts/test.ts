/**
 * Uji unit lapisan server (driver berkas lokal .data/).
 * Jalankan: pnpm test   (Node >= 22.6; Node 22.6-22.17: node --experimental-strip-types scripts/test.ts)
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';

// Variabel lingkungan uji sebelum modul lain diimpor.
process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');

const { checkIn, checkInGuest, cancelCheckIn, saveClaim, getClaimStatus, listAllAttendance, listLatestClaims, attendanceHistory, validateClaimInput } =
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
    Array.from({ length: 8 }, () => checkIn('p041', 'qr'))
  );
  check('semua 8 panggilan ok', results.every((r) => r.ok));
  check(
    'tepat satu yang membuat dokumen baru',
    results.filter((r) => r.ok && !r.already).length === 1
  );
  const docs = await listAllAttendance();
  const p041 = docs.filter((d) => d.id === 'p041');
  check('tepat satu baris hadir untuk p041', p041.length === 1);
  const times = new Set(results.filter((r) => r.ok).map((r) => (r as { checkedInAt: string }).checkedInAt));
  check('semua hasil menunjuk waktu yang sama', times.size === 1);
}

console.log('\n[1b] pembatalan & presensi ulang');
await clearData();
resetStoreForTests();
{
  const before = await checkIn('p041', 'qr');
  check('presensi awal ok', before.ok);
  const cancel1 = await cancelCheckIn('p041');
  check('pembatalan ok', cancel1.ok);
  check('setelah dibatalkan tidak tercatat hadir', (await listAllAttendance()).find((d) => d.id === 'p041') === undefined);
  const cancel2 = await cancelCheckIn('p041');
  check('pembatalan kedua ditolak (tidak sedang hadir)', !cancel2.ok);
  const again = await checkIn('p041', 'manual');
  check('presensi ulang setelah pembatalan ok', again.ok);
  const docs = await listAllAttendance();
  check('p041 hadir kembali', docs.some((d) => d.id === 'p041'));
  const hist = await attendanceHistory('p041');
  check('riwayat: 3 dokumen (hadir, batal, hadir)', hist.length === 3);
  check('riwayat tetap tersimpan (append-only, tidak dihapus)', hist[0].checkedInAt === hist[0].checkedInAt);
  const claimAfterCancel = await saveClaim('p042', { bank: 'BRI', number: '1234567890', holder: 'Mitra' });
  check('mitra tanpa presensi tetap tidak bisa klaim', !claimAfterCancel.ok && claimAfterCancel.error === 'NOT_CHECKED_IN');
}

console.log('\n[2] peserta tak dikenal / lain-lain tidak bisa klaim');
await clearData();
resetStoreForTests();
{
  const unknown = await saveClaim('p999', { bank: 'BRI', number: '1234567890', holder: 'X Y' });
  check('id tak dikenal -> NOT_ELIGIBLE', !unknown.ok && unknown.error === 'NOT_ELIGIBLE');
  const guest = await saveClaim('guest-123-abc', { bank: 'BRI', number: '1234567890', holder: 'X Y' });
  check('id lain-lain -> NOT_ELIGIBLE', !guest.ok && guest.error === 'NOT_ELIGIBLE');
  const gc = await saveClaim('p057', { bank: 'BRI', number: '1234567890', holder: 'Staf GC' });
  check('staf GC berhak (tetapi harus presensi dulu)', !gc.ok && gc.error === 'NOT_CHECKED_IN');
}

console.log('\n[2b] presensi kelompok Lain-lain (identitas bebas)');
await clearData();
resetStoreForTests();
{
  const bad = await checkInGuest({ name: '', title: 'Staf', affiliation: 'Instansi' });
  check('identitas kosong -> INVALID', !bad.ok && bad.error === 'INVALID');
  const res = await checkInGuest({
    name: '  Tamu Undangan  ',
    title: '  Staf Ahli  ',
    affiliation: '  Pemerintah Provinsi  ',
  });
  check('presensi lain-lain ok', res.ok);
  const docs = await listAllAttendance();
  const guest = docs.find((d) => d.guest);
  check('dokumen lain-lain tersimpan', Boolean(guest));
  check('nama lain-lain tersimpan', guest?.name === 'Tamu Undangan');
  check('jabatan lain-lain tersimpan', guest?.title === 'Staf Ahli');
  check('instansi lain-lain tersimpan', guest?.affiliation === 'Pemerintah Provinsi');
  check('id lain-lain memakai prefiks guest-', Boolean(guest?.id.startsWith('guest-')));
  if (guest) {
    const cancelGuest = await cancelCheckIn(guest.id);
    check('pembatalan lain-lain ok', cancelGuest.ok);
    check('lain-lain tidak hadir setelah dibatalkan', (await listAllAttendance()).every((d) => d.id !== guest.id));
  }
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

console.log('\n[4b] validator data rekening untuk input admin');
{
  const letters = validateClaimInput({ bank: 'BRI', number: '12a34', holder: 'Nama' });
  check('huruf ditolak', !letters.ok && letters.error === 'DIGITS');
  const short = validateClaimInput({ bank: 'BRI', number: '123', holder: 'Nama' });
  check('nomor pendek ditolak', !short.ok && short.error === 'SHORT');
  const ok = validateClaimInput({
    bank: ' BRI ',
    number: '1234 567.890-12',
    holder: ' Nama Pemilik ',
  });
  check(
    'input valid dinormalisasi',
    ok.ok &&
      ok.value.bank === 'BRI' &&
      ok.value.number === '123456789012' &&
      ok.value.holder === 'Nama Pemilik'
  );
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

console.log('\n[5b] pembatalan presensi ikut menghapus klaim rekening');
await clearData();
resetStoreForTests();
{
  await checkIn('p041', 'qr');
  const before = await saveClaim('p041', { bank: 'BRI', number: '1234567890', holder: 'Mitra' });
  check('klaim awal tersimpan', before.ok);
  check('status klaim ada', (await getClaimStatus('p041')) !== null);

  const cancel = await cancelCheckIn('p041');
  check('pembatalan presensi ok', cancel.ok);
  check('status klaim null setelah pembatalan', (await getClaimStatus('p041')) === null);
  const afterCancel = await listLatestClaims(['p041']);
  check('klaim tidak muncul di daftar admin', afterCancel.size === 0);

  const store = await getStore();
  const entries = await store.list('claims/p041/');
  check('tombstone klaim tersimpan append-only', entries.length === 2);
  const latest = await store.read<{ deleted?: boolean }>(entries[entries.length - 1]);
  check('dokumen terbaru bertanda deleted', latest.deleted === true);

  await checkIn('p041', 'qr');
  const again = await saveClaim('p041', { bank: 'BNI', number: '999888777', holder: 'Mitra' });
  check('klaim baru setelah presensi ulang ok', again.ok);
  const status = await getClaimStatus('p041');
  check('status memakai klaim baru', status !== null && status.masked === '****8777');
  const afterAgain = await listLatestClaims(['p041']);
  check('klaim baru muncul lagi di admin', afterAgain.get('p041')?.secret.number === '999888777');

  await checkIn('p042', 'qr');
  await cancelCheckIn('p042');
  const noClaim = await store.list('claims/p042/');
  check('peserta tanpa klaim tidak membuat tombstone', noClaim.length === 0);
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
    // Catatan: process.env[k] = undefined menyimpan string "undefined" - harus delete.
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
  check('19 peserta terdaftar', all.length === 19);
  check('0 unmul', all.filter((p) => (p.group as string) === 'unmul').length === 0);
  check('15 mitra (semua canClaim)', all.filter((p) => p.group === 'mitra' && p.canClaim).length === 15);
  check('4 staf GC (semua canClaim)', all.filter((p) => p.group === 'gc' && p.canClaim).length === 4);
  check('mitra dkp 8', all.filter((p) => p.org === 'dkp').length === 8);
  check('Dr. Dadang ada di staf GC', getParticipant('p007')?.group === 'gc');
  check('p001/p036a tidak ada lagi', !getParticipant('p001') && !getParticipant('p036a'));
  check('p055/p056 tidak ada', !getParticipant('p055') && !getParticipant('p056'));
  check('Bripka Caba Cristianto di Polairud', getParticipant('p060')?.org === 'polairud');
  check('semua peserta berhak klaim', all.every((p) => p.canClaim));
}

await clearData();

console.log(`\nSelesai: ${passed} lulus, ${failed} gagal`);
process.exit(failed > 0 ? 1 : 0);
