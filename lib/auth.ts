import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

/**
 * Sesi admin: PIN (perbandingan timing-safe) + cookie httpOnly bertanda
 * tangan HMAC, berlaku 8 jam.
 */

export const SESSION_COOKIE = 'admin_session';
const SESSION_HOURS = 8;

function sessionSecret(): Buffer {
  const raw = process.env.SESSION_SECRET;
  if (!raw || raw.length === 0) return Buffer.alloc(0);
  return Buffer.from(raw, 'utf8');
}

export function isConfigured(): boolean {
  return Boolean(process.env.ADMIN_PIN && process.env.SESSION_SECRET);
}

export function verifyPin(pin: string): boolean {
  const expected = process.env.ADMIN_PIN;
  const secret = process.env.SESSION_SECRET;
  if (!expected || !secret) return false;
  const a = createHash('sha256').update(pin, 'utf8').digest();
  const b = createHash('sha256').update(expected, 'utf8').digest();
  return timingSafeEqual(a, b);
}

function sign(payload: string): string {
  return createHmac('sha256', sessionSecret()).update(payload).digest('hex');
}

export function createSessionValue(now = Date.now()): string {
  const exp = now + SESSION_HOURS * 60 * 60 * 1000;
  const payload = String(exp);
  return `${payload}.${sign(payload)}`;
}

export function verifySessionValue(value: string | undefined | null, now = Date.now()): boolean {
  if (!value || !process.env.SESSION_SECRET) return false;
  const dot = value.indexOf('.');
  if (dot <= 0) return false;
  const payload = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  if (!/^\d+$/.test(payload) || !/^[0-9a-f]{64}$/.test(sig)) return false;
  const exp = Number(payload);
  if (!Number.isSafeInteger(exp) || exp <= now) return false;
  const expected = Buffer.from(sign(payload), 'hex');
  const actual = Buffer.from(sig, 'hex');
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  return verifySessionValue(jar.get(SESSION_COOKIE)?.value);
}

export async function setSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/admin',
    maxAge: SESSION_HOURS * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
