'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { cancelCheckIn, checkIn } from '@/lib/repo';
import {
  clearSessionCookie,
  isConfigured,
  setSessionCookie,
  verifyPin,
} from '@/lib/auth';
import { getParticipant } from '@/lib/data';

export interface LoginState {
  error?: string;
}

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

/** Presensi manual oleh admin: mengabaikan jendela waktu. */
export async function manualCheckInAction(formData: FormData): Promise<void> {
  const id = String(formData.get('participant') ?? '');
  const participant = getParticipant(id);
  if (participant) {
    await checkIn(id, 'manual');
  }
  revalidatePath('/admin');
}

/** Batalkan kehadiran (mis. salah catat). Peserta bisa presensi ulang. */
export async function cancelCheckInAction(formData: FormData): Promise<void> {
  const id = String(formData.get('participant') ?? '');
  const participant = getParticipant(id);
  if (participant) {
    const res = await cancelCheckIn(id);
    if (!res.ok) {
      console.warn('cancelCheckIn gagal', id, res.error);
    }
  }
  revalidatePath('/admin');
}
