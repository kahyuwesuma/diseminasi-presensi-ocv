import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * AES-256-GCM untuk data rekening.
 * enc = base64(IV 12 byte + auth tag 16 byte + ciphertext).
 * Kunci: ENCRYPTION_KEY = base64 dari 32 byte.
 */

export interface ClaimSecret {
  bank: string;
  number: string;
  holder: string;
}

function getKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) {
    throw new Error(
      'ENCRYPTION_KEY belum diatur (base64 dari 32 byte acak, mis. "openssl rand -base64 32").'
    );
  }
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) {
    throw new Error('ENCRYPTION_KEY harus base64 dari tepat 32 byte.');
  }
  return key;
}

export function encryptClaim(data: ClaimSecret): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString('base64');
}

export function decryptClaim(enc: string): ClaimSecret {
  const buf = Buffer.from(enc, 'base64');
  if (buf.length < 12 + 16) {
    throw new Error('Data terenkripsi tidak valid.');
  }
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const ciphertext = buf.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', getKey(), iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(plaintext.toString('utf8')) as ClaimSecret;
}

export function maskAccount(number: string): string {
  return `****${number.slice(-4)}`;
}
