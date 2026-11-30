'use server';

import {
  checkIn,
  checkInGuest,
  getClaimStatus,
  saveClaim,
  type CheckInResult,
  type ClaimResult,
  type ClaimStatus,
  type GuestInput,
} from '@/lib/repo';

function tokenValid(token: string): boolean {
  return typeof token === 'string' && token.length > 0 && token === process.env.EVENT_TOKEN;
}

export async function checkInAction(token: string, participantId: string): Promise<CheckInResult> {
  if (!tokenValid(token)) return { ok: false, error: 'NOT_ELIGIBLE' };
  return checkIn(participantId, 'qr');
}

/** Presensi kelompok Lain-lain: identitas diisi sendiri oleh peserta. */
export async function checkInGuestAction(token: string, input: GuestInput): Promise<CheckInResult> {
  if (!tokenValid(token)) return { ok: false, error: 'NOT_ELIGIBLE' };
  return checkInGuest(input);
}

export async function saveClaimAction(
  token: string,
  participantId: string,
  input: { bank: string; number: string; holder: string }
): Promise<ClaimResult> {
  if (!tokenValid(token)) return { ok: false, error: 'NOT_ELIGIBLE' };
  return saveClaim(participantId, input);
}

export async function claimStatusAction(
  token: string,
  participantId: string
): Promise<ClaimStatus | null> {
  if (!tokenValid(token)) return null;
  return getClaimStatus(participantId);
}
