import { promises as fs } from 'node:fs';
import path from 'node:path';
import { head, list, put } from '@vercel/blob';

/**
 * Penyimpanan dokumen JSON, create-only.
 *
 * Produksi : Vercel Blob (dipilih saat BLOB_READ_WRITE_TOKEN tersedia).
 * Dev      : berkas di bawah .data/ (gitignored), hanya saat NODE_ENV !== 'production'.
 *
 * Tanpa token di produksi: getStore() melempar error jelas secara lazy
 * (tidak saat import/build). Tidak pernah jatuh kembali ke berkas lokal.
 *
 * create(key, value) -> true jika dokumen baru dibuat, false jika key sudah ada.
 * Dokumen tidak pernah ditimpa atau dihapus.
 */

export type StoreDriver = 'blob' | 'file';

export interface StoreEntry {
  /** Nama dokumen, mis. "attendance/p001.json" */
  key: string;
  /** ISO UTC waktu dokumen dibuat */
  at: string;
  /** URL publik (hanya driver blob) */
  url?: string;
}

export interface Store {
  driver: StoreDriver;
  create(key: string, value: unknown): Promise<boolean>;
  list(prefix: string): Promise<StoreEntry[]>;
  read<T>(entry: StoreEntry): Promise<T>;
  exists(key: string): Promise<boolean>;
}

let storePromise: Promise<Store> | null = null;

/** Hanya untuk pengujian. */
export function resetStoreForTests(): void {
  storePromise = null;
}

export function getStore(): Promise<Store> {
  if (!storePromise) {
    storePromise = createStore();
  }
  return storePromise;
}

async function createStore(): Promise<Store> {
  const forced = process.env.STORAGE_DRIVER;
  if (forced && forced !== 'blob' && forced !== 'file') {
    throw new Error(
      `STORAGE_DRIVER tidak dikenal: "${forced}" (gunakan "blob" atau "file")`
    );
  }
  const isProduction = process.env.NODE_ENV === 'production';

  if (forced === 'file') {
    if (isProduction) {
      throw new Error(
        'STORAGE_DRIVER=file tidak boleh dipakai di produksi. Hapus variabel ini dan set BLOB_READ_WRITE_TOKEN.'
      );
    }
    return createFileStore();
  }
  if (forced === 'blob') {
    requireBlobToken();
    return createBlobStore();
  }

  if (isProduction) {
    requireBlobToken();
    return createBlobStore();
  }
  return createFileStore();
}

function requireBlobToken(): void {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error(
      'BLOB_READ_WRITE_TOKEN belum diatur. Di Vercel, aktifkan Vercel Blob pada project ' +
        '(atau tambahkan token di Environment Variables). Aplikasi tidak bisa menyimpan data tanpa itu.'
    );
  }
}

// ---------------------------------------------------------------- blob driver

interface BlobClientOptions {
  token?: string;
}

function createBlobStore(): Store {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const opts: BlobClientOptions = token ? { token } : {};

  return {
    driver: 'blob',

    async create(key, value) {
      try {
        // put() bersifat atomik di sisi server: dokumen hanya dibuat bila
        // key belum ada (allowOverwrite=false, addRandomSuffix=false).
        await put(key, JSON.stringify(value), {
          access: 'public',
          allowOverwrite: false,
          addRandomSuffix: false,
          contentType: 'application/json',
          ...opts,
        });
        return true;
      } catch (err) {
        // put gagal - nilai kita tidak tersimpan. Cek apakah penyebabnya
        // key sudah ada (error bentuknya tidak didokumentasikan secara
        // stabil, jadi diverifikasi dengan head()).
        try {
          await head(key, opts);
          return false; // key sudah ada
        } catch {
          throw err; // kegagalan sesungguhnya
        }
      }
    },

    async list(prefix) {
      const entries: StoreEntry[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix, limit: 1000, cursor, ...opts });
        for (const b of page.blobs) {
          entries.push({
            key: b.pathname,
            at: new Date(b.uploadedAt).toISOString(),
            url: b.url,
          });
        }
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      entries.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
      return entries;
    },

    async read<T>(entry: StoreEntry): Promise<T> {
      const key = entry.key;
      // SDK v1 tidak lagi mengekspor get(); dokumen dibaca lewat URL publiknya.
      const url = entry.url ?? (await head(key, opts)).url;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Dokumen tidak dapat dibaca: ${key} (HTTP ${res.status})`);
      return (await res.json()) as T;
    },

    async exists(key) {
      try {
        await head(key, opts);
        return true;
      } catch {
        return false;
      }
    },
  };
}

// ---------------------------------------------------------------- file driver

function createFileStore(): Store {
  const baseDir = path.join(process.cwd(), '.data');

  const filePath = (key: string): string => {
    if (key.includes('..') || key.startsWith('/')) {
      throw new Error(`Key tidak valid: ${key}`);
    }
    return path.join(baseDir, key);
  };

  return {
    driver: 'file',

    async create(key, value) {
      const target = filePath(key);
      await fs.mkdir(path.dirname(target), { recursive: true });
      try {
        // flag 'wx': gagal bila berkas sudah ada - atomik di level berkas.
        await fs.writeFile(target, JSON.stringify(value), { flag: 'wx' });
        return true;
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'EEXIST') return false;
        throw err;
      }
    },

    async list(prefix) {
      const root = path.join(baseDir, prefix);
      const entries: StoreEntry[] = [];
      let dirNames: string[] = [];
      try {
        dirNames = await fs.readdir(root, { recursive: true });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
        throw err;
      }
      for (const name of dirNames) {
        const full = path.join(root, name);
        const stat = await fs.stat(full).catch(() => null);
        if (!stat || !stat.isFile()) continue;
        const key = `${prefix}${name.split(path.sep).join('/')}`;
        entries.push({ key, at: stat.mtime.toISOString() });
      }
      entries.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
      return entries;
    },

    async read<T>(entry: StoreEntry): Promise<T> {
      const text = await fs.readFile(filePath(entry.key), 'utf8');
      return JSON.parse(text) as T;
    },

    async exists(key) {
      try {
        await fs.access(filePath(key));
        return true;
      } catch {
        return false;
      }
    },
  };
}
