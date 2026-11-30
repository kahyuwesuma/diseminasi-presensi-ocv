'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cancelCheckIn, checkIn, saveClaim, validateClaimInput, type ClaimInput } from '@/lib/repo';
import {
  clearSessionCookie,
  isAdmin,
  isConfigured,
  setSessionCookie,
  verifyPin,
} from '@/lib/auth';
import { getParticipant } from '@/lib/data';

export interface LoginState {
  error?: string;
}

export interface ManualCheckInState {
  ok?: boolean;
  message?: string;
  error?: string;
}

const CLAIM_ERROR: Record<'DIGITS' | 'SHORT' | 'INVALID', string> = {
  DIGITS: 'Nomor rekening hanya boleh berisi angka.',
  SHORT: 'Nomor rekening terlalu pendek.',
  INVALID: 'Nama bank dan nama pemilik rekening belum lengkap.',
};

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isConfigured()) {
    return { error: 'Login admin belum dikonfigurasi. Hubungi pengelola aplikasi.' };
  }
  const pin = String(formData.get('pin') ?? '');
  if (!pin || !verifyPin(pin)) {
    return { error: 'PIN salah. Silakan coba lagi.' };
  }
  await setSessionCookie();
  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect('/admin');
}

/** Presensi manual oleh admin, dengan opsi langsung menyimpan data rekening. */
export async function manualCheckInAction(
  _prev: ManualCheckInState,
  formData: FormData
): Promise<ManualCheckInState> {
  if (!(await isAdmin())) redirect('/admin');
  const id = String(formData.get('participant') ?? '');
  const participant = getParticipant(id);
  if (!participant) return { error: 'Peserta tidak dikenal.' };

  const withClaim = formData.get('withClaim') === 'on';
  let claim: ClaimInput | null = null;
  if (withClaim) {
    if (!participant.canClaim) {
      return { error: 'Peserta ini tidak berhak klaim transport.' };
    }
    const validated = validateClaimInput({
      bank: String(formData.get('bank') ?? ''),
      number: String(formData.get('number') ?? ''),
      holder: String(formData.get('holder') ?? ''),
    });
    if (!validated.ok) return { error: CLAIM_ERROR[validated.error] };
    claim = validated.value;
  }

  const res = await checkIn(id, 'manual');
  if (!res.ok) {
    return {
      error:
        res.error === 'NOT_ELIGIBLE'
          ? 'Peserta tidak berhak presensi.'
          : 'Presensi gagal disimpan. Coba lagi.',
    };
  }

  if (claim) {
    const saved = await saveClaim(id, claim);
    if (!saved.ok) {
      console.warn('manualClaim gagal', id, saved.error);
      revalidatePath('/admin');
      return {
        ok: true,
        message: `Presensi ${participant.name} tercatat, tetapi data rekening gagal disimpan. Coba lagi dari alur peserta.`,
      };
    }
  }

  revalidatePath('/admin');
  if (res.already) {
    return {
      ok: true,
      message: claim
        ? `${participant.name} sudah tercatat. Data rekening tersimpan.`
        : `${participant.name} sudah tercatat.`,
    };
  }
  return {
    ok: true,
    message: claim
      ? `Presensi ${participant.name} dan data rekening tersimpan.`
      : `Presensi ${participant.name} tercatat.`,
  };
}

/** Batalkan kehadiran (mis. salah catat). Peserta bisa presensi ulang. */
export async function cancelCheckInAction(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect('/admin');
  const id = String(formData.get('participant') ?? '');
  const known = Boolean(getParticipant(id)) || id.startsWith('guest-');
  if (known) {
    const res = await cancelCheckIn(id);
    if (!res.ok) {
      console.warn('cancelCheckIn gagal', id, res.error);
    }
  }
  revalidatePath('/admin');
}
