import raw from '../data/participants.json' with { type: 'json' };

/** Kelompok peserta terdaftar. Peserta "Lain-lain" mengisi data sendiri
 *  (lihat checkInGuest di lib/repo.ts) dan tidak termasuk daftar ini. */
export type Group = 'mitra' | 'gc';

export interface Participant {
  id: string;
  no: number;
  name: string;
  title: string;
  group: Group;
  org?: string;
  canClaim: boolean;
}

export const EVENT_TITLE = 'Diseminasi Akhir Hasil Penelitian';
export const EVENT_SUBTITLE =
  'Hibah kolaborasi antara Global Conservation/Yayasan Laut Biru Kepulauan Derawan dan Fakultas Ilmu Sosial dan Ilmu Politik Universitas Mulawarman';
export const EVENT_LINE =
  'Selasa, 1 Desember 2026 · 08.00–13.00 WITA · Ibis Samarinda Hotel';

export const participants: Participant[] = raw as Participant[];

// Validasi ringan agar kesalahan pada data terdeteksi sejak awal.
if (participants.length !== 18) {
  throw new Error(`data/participants.json: expected 18 entries, got ${participants.length}`);
}
{
  const ids = new Set(participants.map((p) => p.id));
  if (ids.size !== participants.length) {
    throw new Error('data/participants.json: duplicate ids');
  }
  const mitra = participants.filter((p) => p.group === 'mitra');
  if (mitra.length !== 14 || !mitra.every((p) => p.canClaim && p.org)) {
    throw new Error('data/participants.json: mitra must be 14 with org and canClaim=true');
  }
  const gc = participants.filter((p) => p.group === 'gc');
  if (gc.length !== 4 || !gc.every((p) => p.canClaim)) {
    throw new Error('data/participants.json: gc must be 4 with canClaim=true');
  }
  if (participants.some((p) => !p.canClaim)) {
    throw new Error('data/participants.json: all listed participants must have canClaim=true');
  }
}

const byIdMap = new Map<string, Participant>(participants.map((p) => [p.id, p]));

export function getParticipant(id: string): Participant | undefined {
  return byIdMap.get(id);
}

export function searchParticipants(query: string): Participant[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return participants.filter((p) => p.name.toLowerCase().includes(q));
}

export function participantsByGroup(group: Group): Participant[] {
  return sortByNo(participants.filter((p) => p.group === group));
}

export function participantsByOrg(org: string): Participant[] {
  return sortByNo(participants.filter((p) => p.group === 'mitra' && p.org === org));
}

export function sortByNo(list: Participant[]): Participant[] {
  return [...list].sort((a, b) => a.no - b.no || a.id.localeCompare(b.id));
}

export const TOTAL = participants.length;
export const TOTAL_MITRA = participants.filter((p) => p.group === 'mitra').length;
/** Peserta terdaftar yang berhak mengisi data rekening (mitra + staf GC). */
export const TOTAL_CLAIM = participants.filter((p) => p.canClaim).length;
