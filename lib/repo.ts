import { getParticipant } from './data.ts';
import { decryptClaim, encryptClaim, maskAccount, type ClaimSecret } from './crypto.ts';
import { getStore, type StoreEntry } from './store.ts';

/**
 * Aturan bisnis — selalu divalidasi di server.
 */

export type ErrorCode =
  | 'NOT_OPEN'
  | 'CLOSED'
  | 'NOT_ELIGIBLE'
  | 'NOT_CHECKED_IN'
  | 'DIGITS'
  | 'SHORT'
  | 'INVALID'
  | 'SERVER';

export interface CheckInOk {
  ok: true;
  already: boolean;
  /** ISO UTC */
  checkedInAt: string;
  method: 'qr' | 'manual';
}
export type CheckInResult =
  | CheckInOk
  | { ok: false; error: 'NOT_OPEN' | 'CLOSED' | 'NOT_ELIGIBLE' | 'SERVER' };

export interface ClaimInput {
  bank: string;
  number: string;
  holder: string;
}

export interface ClaimOk {
  ok: true;
  masked: string;
  /** ISO UTC */
  savedAt: string;
}
export type ClaimResult =
  | ClaimOk
  | { ok: false; error: Exclude<ErrorCode, 'NOT_OPEN'> };

export interface AttendanceDoc {
  id: string;
  checkedInAt: string;
  method: 'qr' | 'manual';
  /** true = pembatalan kehadiran (ditulis admin) */
  cancelled?: boolean;
}

export interface ClaimDoc {
  id: string;
  savedAt: string;
  enc: string;
}

export interface ClaimStatus {
  masked: string;
  savedAt: string;
}

function parseEnvDate(name: string): Date | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`${name} tidak valid: "${raw}" (gunakan ISO dengan zona waktu, mis. 2026-12-01T08:00:00+08:00)`);
  }
  return d;
}

function eventOpen(): Date | undefined {
  return parseEnvDate('EVENT_OPEN_AT');
}

function eventClose(): Date | undefined {
  return parseEnvDate('EVENT_CLOSE_AT');
}

function attendancePrefix(id: string): string {
  return `attendance/${id}/`;
}

function attendanceKey(id: string, epochMs: number): string {
  return `attendance/${id}/${String(epochMs).padStart(13, '0')}.json`;
}

function claimPrefix(id: string): string {
  return `claims/${id}/`;
}

function claimKey(id: string, epochMs: number): string {
  return `claims/${id}/${String(epochMs).padStart(13, '0')}.json`;
}

export interface AttendanceStatus {
  /** dokumen aktif terbaru (belum dibatalkan), atau null */
  active: AttendanceDoc | null;
  /** true bila status terakhir adalah pembatalan */
  cancelled: boolean;
}

async function attendanceStatus(store: Awaited<ReturnType<typeof getStore>>, id: string): Promise<AttendanceStatus> {
  const entries = await store.list(attendancePrefix(id));
  if (entries.length === 0) return { active: null, cancelled: false };
  const latest = await store.read<AttendanceDoc>(entries[entries.length - 1]);
  if (latest.cancelled) return { active: null, cancelled: true };
  return { active: latest, cancelled: false };
}

// Kunci per-id di proses ini: membuat check-in serentak dari instance yang
// sama tetap menghasilkan tepat satu dokumen baru.
const inflight = new Map<string, Promise<unknown>>();

async function withLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
  const prev = inflight.get(id) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  inflight.set(id, run);
  try {
    return await run;
  } finally {
    if (inflight.get(id) === run) inflight.delete(id);
  }
}

/** Presensi. Idempoten: bila sudah hadir (aktif), tidak menulis dokumen baru. */
export async function checkIn(id: string, method: 'qr' | 'manual'): Promise<CheckInResult> {
  try {
    const participant = getParticipant(id);
    if (!participant) return { ok: false, error: 'NOT_ELIGIBLE' };

    if (method === 'qr') {
      const now = new Date();
      const open = eventOpen();
      const close = eventClose();
      if (open && now < open) return { ok: false, error: 'NOT_OPEN' };
      if (close && now > close) return { ok: false, error: 'CLOSED' };
    }

    return await withLock(id, async () => {
      const store = await getStore();
      const status = await attendanceStatus(store, id);
      if (status.active) {
        // Sudah presensi — kembalikan waktu asli, bukan error.
        return {
          ok: true as const,
          already: true,
          checkedInAt: status.active.checkedInAt,
          method: status.active.method,
        };
      }
      const checkedInAt = new Date().toISOString();
      const baseMs = Date.now();
      let created = false;
      for (let i = 0; i < 200 && !created; i++) {
        created = await store.create(attendanceKey(id, baseMs + i), { id, checkedInAt, method });
      }
      if (!created) return { ok: false as const, error: 'SERVER' as const };
      return { ok: true as const, already: false, checkedInAt, method };
    });
  } catch (err) {
    console.error('checkIn failed', err);
    return { ok: false, error: 'SERVER' };
  }
}

/** Pembatalan kehadiran oleh admin: menulis dokumen baru bertanda cancelled.
 *  Setelah dibatalkan, peserta bisa presensi ulang. */
export async function cancelCheckIn(id: string): Promise<{ ok: boolean; error?: string }> {
  const participant = getParticipant(id);
  if (!participant) return { ok: false, error: 'Peserta tidak dikenal.' };
  try {
    return await withLock(id, async () => {
      const store = await getStore();
      const status = await attendanceStatus(store, id);
      if (!status.active) {
        return { ok: false, error: 'Peserta ini sedang tidak tercatat hadir.' };
      }
      const baseMs = Date.now();
      let created = false;
      for (let i = 0; i < 200 && !created; i++) {
        created = await store.create(attendanceKey(id, baseMs + i), {
          id,
          checkedInAt: new Date().toISOString(),
          method: 'manual',
          cancelled: true,
        });
      }
      return created ? { ok: true } : { ok: false, error: 'Gagal menyimpan pembatalan. Coba lagi.' };
    });
  } catch (err) {
    console.error('cancelCheckIn failed', err);
    return { ok: false, error: 'Gagal menyimpan pembatalan. Coba lagi.' };
  }
}

/** Klaim uang transport: hanya mitra, harus sudah presensi, jendela s.d. tutup + 24 jam. */
export async function saveClaim(id: string, input: ClaimInput): Promise<ClaimResult> {
  try {
    const participant = getParticipant(id);
    if (!participant || !participant.canClaim) return { ok: false, error: 'NOT_ELIGIBLE' };

    const store = await getStore();
    const status = await attendanceStatus(store, id);
    if (!status.active) {
      return { ok: false, error: 'NOT_CHECKED_IN' };
    }

    const close = eventClose();
    if (close && Date.now() > close.getTime() + 24 * 60 * 60 * 1000) {
      return { ok: false, error: 'CLOSED' };
    }

    const number = input.number.replace(/[\s.\-]/g, '');
    if (number.length === 0 || /\D/.test(number)) return { ok: false, error: 'DIGITS' };
    if (number.length < 5) return { ok: false, error: 'SHORT' };

    const bank = input.bank.trim();
    const holder = input.holder.trim();
    if (bank.length < 2 || bank.length > 80 || holder.length < 2 || holder.length > 100) {
      return { ok: false, error: 'INVALID' };
    }

    const enc = encryptClaim({ bank, number, holder });
    const savedAt = new Date().toISOString();

    // Kunci append-only; versi terbaru (kunci terbesar) menang.
    const baseMs = Date.now();
    let created = false;
    for (let i = 0; i < 200 && !created; i++) {
      created = await store.create(claimKey(id, baseMs + i), { id, savedAt, enc });
    }
    if (!created) {
      return { ok: false, error: 'SERVER' };
    }
    return { ok: true, masked: maskAccount(number), savedAt };
  } catch (err) {
    console.error('saveClaim failed', err);
    return { ok: false, error: 'SERVER' };
  }
}

/** Status klaim (hanya nomor tersamarkan) — untuk mitra yang memindai ulang. */
export async function getClaimStatus(id: string): Promise<ClaimStatus | null> {
  const participant = getParticipant(id);
  if (!participant || !participant.canClaim) return null;
  try {
    const store = await getStore();
    const entries = await store.list(claimPrefix(id));
    if (entries.length === 0) return null;
    const latest = entries[entries.length - 1];
    const doc = await store.read<ClaimDoc>(latest);
    const secret = decryptClaim(doc.enc);
    return { masked: maskAccount(secret.number), savedAt: doc.savedAt };
  } catch (err) {
    console.error('getClaimStatus failed', err);
    return null;
  }
}

// ------------------------------------------------------------ data untuk admin

export interface AttendanceRow extends AttendanceDoc {}

/** Status kehadiran akhir per peserta: dokumen terbaru per id menang,
 *  yang dibatalkan tidak dihitung hadir. */
export async function listAllAttendance(): Promise<AttendanceRow[]> {
  const store = await getStore();
  const ids = new Set<string>();
  for (const e of await store.list('attendance/')) {
    const m = e.key.match(/^attendance\/([^/]+)\//);
    if (m) ids.add(m[1]);
  }
  const rows: AttendanceRow[] = [];
  for (const id of ids) {
    const status = await attendanceStatus(store, id);
    if (status.active) rows.push(status.active);
  }
  return rows.sort((a, b) => a.checkedInAt.localeCompare(b.checkedInAt));
}

/** Riwayat lengkap satu peserta (untuk audit). */
export async function attendanceHistory(id: string): Promise<AttendanceDoc[]> {
  const store = await getStore();
  const entries = await store.list(attendancePrefix(id));
  return Promise.all(entries.map((e) => store.read<AttendanceDoc>(e)));
}

export interface ClaimRow {
  id: string;
  secret: ClaimSecret;
  savedAt: string;
}

/** Klaim terbaru per mitra. */
export async function listLatestClaims(mitraIds: string[]): Promise<Map<string, ClaimRow>> {
  const store = await getStore();
  const result = new Map<string, ClaimRow>();
  await Promise.all(
    mitraIds.map(async (id) => {
      const entries = await store.list(claimPrefix(id));
      if (entries.length === 0) return;
      const latest = entries[entries.length - 1];
      const doc = await store.read<ClaimDoc>(latest);
      result.set(id, { id, secret: decryptClaim(doc.enc), savedAt: doc.savedAt });
    })
  );
  return result;
}
