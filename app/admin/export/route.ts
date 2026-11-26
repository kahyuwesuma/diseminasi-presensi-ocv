import { isAdmin } from '@/lib/auth';
import { listAllAttendance, listLatestClaims } from '@/lib/repo';
import { sortByNo, participants } from '@/lib/data';
import { ORG_LABELS } from '@/data/banks';

export const dynamic = 'force-dynamic';

function witaFull(iso: string): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}.${get('minute')} WITA`;
}

/** Escaping CSV sederhana (pemisah titik koma, umum untuk Excel lokal). */
function csvField(value: string): string {
  if (/[";\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function toCsv(rows: string[][]): string {
  return rows.map((r) => r.map(csvField).join(';')).join('\r\n');
}

/** Angka rekening ditulis ="..." agar Excel memperlakukannya sebagai teks.
 *  Mengembalikan konten mentah; peng-escaping CSV dilakukan csvField. */
function excelText(value: string): string {
  return `="${value}"`;
}

export async function GET(request: Request): Promise<Response> {
  if (!(await isAdmin())) {
    return new Response('Unauthorized', { status: 401 });
  }

  const type = new URL(request.url).searchParams.get('type') ?? 'attendance';

  let csv: string;
  if (type === 'claims') {
    const mitra = sortByNo(participants.filter((p) => p.group === 'mitra'));
    const claims = await listLatestClaims(mitra.map((p) => p.id));
    const rows: string[][] = [
      ['No', 'Nama', 'Instansi', 'Bank', 'Nomor Rekening', 'Nama Pemilik Rekening', 'Terkirim (WITA)'],
    ];
    for (const p of mitra) {
      const c = claims.get(p.id);
      if (!c) continue;
      rows.push([
        String(p.no),
        p.name,
        p.org ? ORG_LABELS[p.org] : '',
        c.secret.bank,
        excelText(c.secret.number),
        c.secret.holder,
        witaFull(c.savedAt),
      ]);
    }
    csv = toCsv(rows);
  } else {
    const attendance = await listAllAttendance();
    const byId = new Map(attendance.map((a) => [a.id, a]));
    const rows: string[][] = [
      ['No', 'ID', 'Nama', 'Jabatan', 'Grup', 'Status', 'Waktu (WITA)', 'Metode'],
    ];
    for (const p of sortByNo(participants)) {
      const a = byId.get(p.id);
      rows.push([
        String(p.no),
        p.id,
        p.name,
        p.title,
        p.group,
        a ? 'Hadir' : 'Belum hadir',
        a ? witaFull(a.checkedInAt) : '',
        a ? a.method : '',
      ]);
    }
    csv = toCsv(rows);
  }

  const filename =
    type === 'claims' ? 'klaim-transport-diseminasi.csv' : 'presensi-diseminasi.csv';

  return new Response(`\uFEFF${csv}\r\n`, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'no-store',
    },
  });
}
