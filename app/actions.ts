'use server';

import {
  checkIn,
  getClaimStatus,
  saveClaim,
  type CheckInResult,
  type ClaimResult,
  type ClaimStatus,
} from '@/lib/repo';

function tokenValid(token: string): boolean {
  return typeof token === 'string' && token.length > 0 && token === process.env.EVENT_TOKEN;
}

export async function checkInAction(token: string, participantId: string): Promise<CheckInResult> {
  if (!tokenValid(token)) return { ok: false, error: 'NOT_ELIGIBLE' };
  return checkIn(participantId, 'qr');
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
