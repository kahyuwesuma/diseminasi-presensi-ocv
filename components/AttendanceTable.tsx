'use client';

import { useMemo, useState } from 'react';
import { cancelCheckInAction } from '@/app/admin/actions';
import ConfirmButton from './ConfirmButton';

export interface AttendanceRow {
  id: string;
  no: number;
  name: string;
  affiliation: string;
  checkedIn: boolean;
  time: string;
  method: 'qr' | 'manual' | null;
}

type StatusFilter = 'all' | 'hadir' | 'belum';
type SortKey = 'no' | 'name';

export default function AttendanceTable({ rows }: { rows: AttendanceRow[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortKey>('no');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((row) => {
      const matchQuery =
        !q ||
        row.name.toLowerCase().includes(q) ||
        row.affiliation.toLowerCase().includes(q) ||
        String(row.no) === q;
      const matchStatus =
        status === 'all' || (status === 'hadir' ? row.checkedIn : !row.checkedIn);
      return matchQuery && matchStatus;
    });
    return sort === 'name'
      ? [...list].sort((a, b) => a.name.localeCompare(b.name, 'id'))
      : [...list].sort((a, b) => a.no - b.no);
  }, [rows, query, status, sort]);

  return (
    <div className="table-card">
      <div className="table-toolbar">
        <div className="table-toolbar-top">
          <h3>Daftar kehadiran</h3>
          <span className="result-count">
            {filtered.length} dari {rows.length} peserta
          </span>
        </div>
        <div className="table-controls">
          <div className="searchfield">
            <label htmlFor="cari-presensi" className="sr-only">
              Cari peserta berdasarkan nama atau afiliasi
            </label>
            <IconSearch />
            <input
              id="cari-presensi"
              type="search"
              placeholder="Cari nama atau afiliasi"
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="table-filters">
            <label htmlFor="status-presensi" className="sr-only">
              Filter status kehadiran
            </label>
            <select
              id="status-presensi"
              value={status}
              onChange={(event) => setStatus(event.target.value as StatusFilter)}
            >
              <option value="all">Semua status</option>
              <option value="hadir">Hadir</option>
              <option value="belum">Belum hadir</option>
            </select>
            <label htmlFor="urut-presensi" className="sr-only">
              Urutkan daftar kehadiran
            </label>
            <select
              id="urut-presensi"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
            >
              <option value="no">Nomor peserta</option>
              <option value="name">Nama A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="table-empty">
          <div className="empty-state" role="status">
            <IconSearch />
            <p>Tidak ada peserta yang cocok</p>
            <span>Ubah kata kunci atau filter status untuk melihat peserta lain.</span>
          </div>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">No</th>
                <th scope="col">Nama</th>
                <th scope="col">Afiliasi</th>
                <th scope="col">Status</th>
                <th scope="col">Waktu (WITA)</th>
                <th scope="col">Metode</th>
                <th scope="col">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td data-label="No" className="mono muted">
                    {row.no}
                  </td>
                  <td data-label="Nama" className="name-cell">
                    {row.name}
                  </td>
                  <td data-label="Afiliasi">{row.affiliation}</td>
                  <td data-label="Status">
                    <span className={`badge ${row.checkedIn ? 'badge-success' : 'badge-neutral'}`}>
                      {row.checkedIn ? 'Hadir' : 'Belum'}
                    </span>
                  </td>
                  <td data-label="Waktu (WITA)" className="mono">
                    {row.time}
                  </td>
                  <td data-label="Metode">
                    {row.method ? (
                      <span className={`badge ${row.method === 'qr' ? 'badge-qr' : 'badge-manual'}`}>
                        {row.method === 'qr' ? 'QR' : 'Manual'}
                      </span>
                    ) : (
                      <span className="muted">-</span>
                    )}
                  </td>
                  <td data-label="Aksi">
                    {row.checkedIn ? (
                      <form action={cancelCheckInAction} className="inline-form">
                        <input type="hidden" name="participant" value={row.id} />
                        <ConfirmButton
                          className="btn btn-secondary btn-small"
                          title="Batalkan kehadiran?"
                          confirmLabel="Ya, batalkan"
                          message={`Batalkan kehadiran ${row.name}? Status kembali menjadi "belum hadir", data rekening klaim transport ikut dihapus, dan peserta dapat melakukan presensi ulang.`}
                        >
                          Batalkan
                        </ConfirmButton>
                      </form>
                    ) : (
                      <span className="muted">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="table-footer">
        <span>
          Menampilkan {filtered.length} dari {rows.length} peserta
        </span>
        <span>{rows.filter((row) => row.checkedIn).length} sudah hadir</span>
      </div>
    </div>
  );
}

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

function IconSearch() {
  return (
    <svg {...iconProps} width={17} height={17}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
