'use client';

import { useMemo, useState } from 'react';

export interface ClaimRowView {
  id: string;
  no: number;
  name: string;
  org: string;
  masked: string;
  sentAt: string;
  hasClaim: boolean;
}

type Filter = 'all' | 'sent' | 'pending';
type SortKey = 'no' | 'name';

export default function ClaimsTable({ rows }: { rows: ClaimRowView[] }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortKey>('no');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((row) => {
      const matchQuery =
        !q || row.name.toLowerCase().includes(q) || row.org.toLowerCase().includes(q);
      const matchFilter =
        filter === 'all' || (filter === 'sent' ? row.hasClaim : !row.hasClaim);
      return matchQuery && matchFilter;
    });
    return sort === 'name'
      ? [...list].sort((a, b) => a.name.localeCompare(b.name, 'id'))
      : [...list].sort((a, b) => a.no - b.no);
  }, [rows, query, filter, sort]);

  return (
    <div className="table-card">
      <div className="table-toolbar">
        <div className="table-toolbar-top">
          <h3>Daftar klaim uang transport</h3>
          <span className="result-count">
            {filtered.length} dari {rows.length} peserta
          </span>
        </div>
        <div className="table-controls">
          <div className="searchfield">
            <label htmlFor="cari-klaim" className="sr-only">
              Cari peserta berdasarkan nama atau instansi
            </label>
            <IconSearch />
            <input
              id="cari-klaim"
              type="search"
              placeholder="Cari nama atau instansi"
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="table-filters">
            <label htmlFor="filter-klaim" className="sr-only">
              Filter status klaim
            </label>
            <select
              id="filter-klaim"
              value={filter}
              onChange={(event) => setFilter(event.target.value as Filter)}
            >
              <option value="all">Semua status</option>
              <option value="sent">Sudah mengisi</option>
              <option value="pending">Belum mengisi</option>
            </select>
            <label htmlFor="urut-klaim" className="sr-only">
              Urutkan daftar klaim
            </label>
            <select
              id="urut-klaim"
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
                <th scope="col">Instansi</th>
                <th scope="col">Nomor rekening</th>
                <th scope="col">Terkirim</th>
                <th scope="col">Status</th>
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
                  <td data-label="Instansi">{row.org}</td>
                  <td data-label="Nomor rekening" className="mono">
                    {row.hasClaim ? row.masked : <span className="muted">Belum mengisi</span>}
                  </td>
                  <td data-label="Terkirim" className="mono">
                    {row.hasClaim ? row.sentAt : <span className="muted">-</span>}
                  </td>
                  <td data-label="Status">
                    <span className={`badge ${row.hasClaim ? 'badge-success' : 'badge-neutral'}`}>
                      {row.hasClaim ? 'Terkirim' : 'Belum'}
                    </span>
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
        <span>{rows.filter((row) => row.hasClaim).length} klaim terkirim</span>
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
