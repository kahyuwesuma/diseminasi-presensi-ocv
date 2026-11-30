import Image from 'next/image';
import AdminLogin from '@/components/AdminLogin';
import AdminShell from '@/components/AdminShell';
import AttendanceTable, { type AttendanceRow } from '@/components/AttendanceTable';
import ClaimsTable, { type ClaimRowView } from '@/components/ClaimsTable';
import ManualCheckInForm from '@/components/ManualCheckInForm';
import { logoutAction } from './actions';
import { isAdmin, isConfigured } from '@/lib/auth';
import { getStore } from '@/lib/store';
import { listAllAttendance, listLatestClaims, type ClaimRow } from '@/lib/repo';
import {
  EVENT_TITLE,
  TOTAL,
  TOTAL_CLAIM,
  participants,
  sortByNo,
} from '@/lib/data';
import { ORG_LABELS } from '@/data/banks';

export const dynamic = 'force-dynamic';

const GROUP_LABELS: Record<string, string> = {
  mitra: 'Mitra GC',
  gc: 'Staf GC',
  lainnya: 'Lain-lain',
};

function affiliation(p: { group: string; org?: string }): string {
  return p.group === 'mitra' && p.org ? ORG_LABELS[p.org] : GROUP_LABELS[p.group] ?? p.group;
}

function witaFull(iso: string): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}.${get('minute')} WITA`;
}

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return (
      <main className="auth-shell">
        <div className="auth-card">
          <Image
            src="/gc.png"
            alt="Global Conservation"
            width={938}
            height={266}
            className="auth-logo"
            priority
          />
          <AdminLogin />
        </div>
        <p className="auth-foot">
          Diseminasi Akhir Hasil Penelitian · Global Conservation × FISIP Universitas Mulawarman
        </p>
      </main>
    );
  }

  let storageError: string | null = null;
  let storageLabel = '';
  let attendance: Awaited<ReturnType<typeof listAllAttendance>> = [];
  let claims = new Map<string, ClaimRow>();

  try {
    const store = await getStore();
    storageLabel = store.driver === 'blob' ? 'Vercel Blob' : 'Berkas lokal .data/ (mode pengembangan)';
    attendance = await listAllAttendance();
    const claimIds = participants.filter((p) => p.canClaim).map((p) => p.id);
    claims = await listLatestClaims(claimIds);
  } catch (err) {
    storageError = err instanceof Error ? err.message : 'Penyimpanan tidak dapat diakses.';
  }

  const guestAttendance = attendance.filter((a) => a.guest);
  const byAttendance = new Map(attendance.filter((a) => !a.guest).map((a) => [a.id, a]));
  const checkedInIds = new Set(
    participants.filter((p) => byAttendance.has(p.id)).map((p) => p.id)
  );
  const notCheckedIn = sortByNo(participants.filter((p) => !checkedInIds.has(p.id)));

  const hadir = checkedInIds.size;
  const belum = Math.max(TOTAL - hadir, 0);
  const hadirPct = TOTAL > 0 ? Math.round((hadir / TOTAL) * 100) : 0;
  const klaimPct = TOTAL_CLAIM > 0 ? Math.round((claims.size / TOTAL_CLAIM) * 100) : 0;

  const attendanceRows: AttendanceRow[] = sortByNo(participants)
    .map((p) => {
      const a = byAttendance.get(p.id);
      return {
        id: p.id,
        no: p.no,
        name: p.name,
        affiliation: affiliation(p),
        checkedIn: Boolean(a),
        time: a ? witaFull(a.checkedInAt) : 'Belum ada',
        method: a ? a.method : null,
      };
    })
    .concat(
      guestAttendance.map((a, i) => ({
        id: a.id,
        no: TOTAL + i + 1,
        name: a.name || 'Peserta Lain-lain',
        affiliation: a.affiliation || 'Lain-lain',
        checkedIn: true,
        time: witaFull(a.checkedInAt),
        method: a.method,
      }))
    );

  const claimRows: ClaimRowView[] = sortByNo(participants.filter((p) => p.canClaim)).map((p) => {
    const c = claims.get(p.id);
    return {
      id: p.id,
      no: p.no,
      name: p.name,
      org: p.org ? ORG_LABELS[p.org] : affiliation(p),
      masked: c ? `****${c.secret.number.slice(-4)}` : '',
      sentAt: c ? witaFull(c.savedAt) : '',
      hasClaim: Boolean(c),
    };
  });

  return (
    <AdminShell eventTitle={EVENT_TITLE}>
      <section className="admin-section" id="ringkasan">
        <div className="page-head">
          <div>
            <p className="eyebrow">Dasbor panitia</p>
            <h1>Ringkasan kegiatan</h1>
            <p className="page-sub">{EVENT_TITLE}</p>
          </div>
          <div className="page-actions">
            <a className="btn btn-secondary" href="/admin/export?type=attendance">
              <IconDownload />
              Unduh presensi
            </a>
            <a className="btn btn-secondary" href="/admin/export?type=claims">
              <IconDownload />
              Unduh klaim
            </a>
          </div>
        </div>

        <div className="statgrid">
          <article className="stat">
            <div className="stat-top">
              <span className="stat-icon" aria-hidden="true">
                <IconUsers />
              </span>
              <span className="stat-label">Peserta hadir</span>
            </div>
            <div className="num">
              {storageError ? '-' : hadir}
              <span className="of">dari {TOTAL}</span>
            </div>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${storageError ? 0 : hadirPct}%` }} />
            </div>
            <div className="stat-foot">
              {storageError
                ? 'Data belum tersedia'
                : `${hadirPct}% tingkat kehadiran${
                    guestAttendance.length > 0 ? ` · ${guestAttendance.length} lain-lain` : ''
                  }`}
            </div>
          </article>

          <article className="stat">
            <div className="stat-top">
              <span className="stat-icon is-amber" aria-hidden="true">
                <IconClock />
              </span>
              <span className="stat-label">Belum hadir</span>
            </div>
            <div className="num">
              {storageError ? '-' : belum}
              <span className="of">peserta</span>
            </div>
            <div className="progress is-amber" aria-hidden="true">
              <span
                style={{ width: `${storageError ? 0 : Math.round((belum / TOTAL) * 100)}%` }}
              />
            </div>
            <div className="stat-foot">
              {belum === 0 && !storageError ? 'Semua peserta sudah tercatat' : 'Menunggu presensi'}
            </div>
          </article>

          <article className="stat">
            <div className="stat-top">
              <span className="stat-icon is-blue" aria-hidden="true">
                <IconWallet />
              </span>
              <span className="stat-label">Klaim uang transport</span>
            </div>
            <div className="num">
              {storageError ? '-' : claims.size}
              <span className="of">dari {TOTAL_CLAIM} peserta</span>
            </div>
            <div className="progress is-blue" aria-hidden="true">
              <span style={{ width: `${storageError ? 0 : klaimPct}%` }} />
            </div>
            <div className="stat-foot">
              {storageError ? 'Data belum tersedia' : `${klaimPct}% data rekening terkirim`}
            </div>
          </article>
        </div>

        {storageError ? (
          <div className="alert alert-danger" role="alert">
            <IconAlert />
            <span>Penyimpanan belum dikonfigurasi: {storageError}</span>
          </div>
        ) : (
          <div className="alert alert-success">
            <IconCheckCircle />
            <span>
              Penyimpanan aktif: <strong>{storageLabel}</strong>
            </span>
          </div>
        )}

        {!isConfigured() && (
          <div className="alert alert-danger" role="alert">
            <IconAlert />
            <span>ADMIN_PIN / SESSION_SECRET belum diatur, login dinonaktifkan.</span>
          </div>
        )}
      </section>

      <section className="admin-section" id="presensi">
        <div className="section-head">
          <div>
            <h2>Presensi peserta</h2>
            <p className="page-sub">
              Catat kehadiran manual atau koreksi data presensi. Membatalkan kehadiran juga
              menghapus data rekening klaim transport.
            </p>
          </div>
          <span className="section-note">{attendanceRows.length} peserta</span>
        </div>

        <div className="panel" style={{ marginBottom: 16 }}>
          <div className="panel-head">
            <h3>Presensi manual</h3>
            <p className="hint">
              Untuk peserta yang tidak dapat memindai QR. Presensi manual dapat dilakukan kapan saja
              selama aplikasi dapat diakses.
            </p>
          </div>
          {notCheckedIn.length === 0 ? (
            <div className="empty-state" role="status">
              <IconCheckCircle />
              <p>Semua peserta sudah presensi</p>
              <span>Tidak ada peserta yang menunggu pencatatan kehadiran.</span>
            </div>
          ) : (
            <ManualCheckInForm
              participants={notCheckedIn.map((p) => ({
                id: p.id,
                no: p.no,
                name: p.name,
                affiliation: affiliation(p),
                canClaim: p.canClaim,
              }))}
            />
          )}
        </div>

        <AttendanceTable rows={attendanceRows} />
      </section>

      <section className="admin-section" id="klaim">
        <div className="section-head">
          <div>
            <h2>Klaim uang transport</h2>
            <p className="page-sub">
              Nomor rekening peserta ditampilkan tersamarkan. Ekspor CSV berisi nomor lengkap.
            </p>
          </div>
          <span className="section-note">{TOTAL_CLAIM} peserta</span>
        </div>

        <ClaimsTable rows={claimRows} />

        <div className="alert alert-info" style={{ marginTop: 16 }}>
          <IconInfo />
          <span>
            Data rekening hanya dapat diunduh melalui menu ekspor oleh panitia yang sudah masuk.
          </span>
        </div>
      </section>

      <div className="actions-row" style={{ marginTop: 8 }}>
        <form action={logoutAction}>
          <button type="submit" className="btn btn-secondary">
            <IconLogout />
            Keluar dari dasbor
          </button>
        </form>
      </div>
    </AdminShell>
  );
}

/* ---------- ikon ---------- */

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

function IconDownload() {
  return (
    <svg {...iconProps}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5M12 15V3" />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg {...iconProps} width={16} height={16}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg {...iconProps} width={16} height={16}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function IconWallet() {
  return (
    <svg {...iconProps} width={16} height={16}>
      <path d="M20 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7" />
      <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
    </svg>
  );
}

function IconAlert() {
  return (
    <svg {...iconProps} width={17} height={17}>
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  );
}

function IconCheckCircle() {
  return (
    <svg {...iconProps} width={17} height={17}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </svg>
  );
}

function IconInfo() {
  return (
    <svg {...iconProps} width={17} height={17}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4M12 8h.01" />
    </svg>
  );
}

function IconLogout() {
  return (
    <svg {...iconProps}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5M21 12H9" />
    </svg>
  );
}
