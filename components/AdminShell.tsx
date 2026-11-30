'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { logoutAction } from '@/app/admin/actions';

const NAV_SECTIONS = [
  { id: 'ringkasan', label: 'Ringkasan' },
  { id: 'presensi', label: 'Presensi peserta' },
  { id: 'klaim', label: 'Klaim transport' },
] as const;

export default function AdminShell({
  children,
  eventTitle,
}: {
  children: React.ReactNode;
  eventTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>('ringkasan');
  const [desktop, setDesktop] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const sync = () => setDesktop(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      const timer = window.setTimeout(() => {
        const first = sidebarRef.current?.querySelector<HTMLElement>(
          'a[href], button:not([disabled])'
        );
        first?.focus({ preventScroll: true });
      }, 260);
      return () => window.clearTimeout(timer);
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    function onScroll() {
      let current = 'ringkasan';
      for (const section of NAV_SECTIONS) {
        const el = document.getElementById(section.id);
        if (el && el.getBoundingClientRect().top <= 140) current = section.id;
      }
      setActive(current);
    }
    function syncFromHash() {
      const hash = window.location.hash.replace('#', '');
      if (NAV_SECTIONS.some((section) => section.id === hash)) setActive(hash);
    }
    syncFromHash();
    onScroll();
    const frame = window.requestAnimationFrame(onScroll);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('hashchange', syncFromHash);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('hashchange', syncFromHash);
    };
  }, []);

  const sidebarHidden = !desktop && !open;

  return (
    <div className="admin-layout">
      <a className="skip-link" href="#admin-konten">
        Lewati ke konten
      </a>

      <aside
        id="admin-sidebar"
        ref={sidebarRef}
        className={`admin-sidebar${open ? ' is-open' : ''}`}
        inert={sidebarHidden}
        aria-hidden={sidebarHidden ? true : undefined}
      >
        <a
          className="admin-brand"
          href="#ringkasan"
          onClick={() => setOpen(false)}
          aria-label="Dasbor panitia, kembali ke ringkasan"
        >
          <Image src="/gc.png" alt="Global Conservation" width={938} height={266} priority />
          <span className="admin-brand-text">
            <strong>Presensi</strong>
            <span>Dasbor panitia</span>
          </span>
        </a>

        <nav className="admin-nav" aria-label="Navigasi dasbor">
          <p className="admin-nav-label">Dasbor</p>
          <a
            href="#ringkasan"
            className={active === 'ringkasan' ? 'is-active' : undefined}
            aria-current={active === 'ringkasan' ? 'true' : undefined}
            onClick={() => setOpen(false)}
          >
            <IconGrid />
            Ringkasan
          </a>
          <a
            href="#presensi"
            className={active === 'presensi' ? 'is-active' : undefined}
            aria-current={active === 'presensi' ? 'true' : undefined}
            onClick={() => setOpen(false)}
          >
            <IconUsers />
            Presensi peserta
          </a>
          <a
            href="#klaim"
            className={active === 'klaim' ? 'is-active' : undefined}
            aria-current={active === 'klaim' ? 'true' : undefined}
            onClick={() => setOpen(false)}
          >
            <IconWallet />
            Klaim transport
          </a>

          <p className="admin-nav-label">Ekspor data</p>
          <a href="/admin/export?type=attendance">
            <IconDownload />
            Presensi (CSV)
            <span className="ext" aria-hidden="true">
              <IconArrowUpRight />
            </span>
          </a>
          <a href="/admin/export?type=claims">
            <IconDownload />
            Klaim (CSV)
            <span className="ext" aria-hidden="true">
              <IconArrowUpRight />
            </span>
          </a>
        </nav>

        <div className="admin-sidebar-footer">
          <p className="admin-sidebar-event">{eventTitle}</p>
          <form action={logoutAction}>
            <button type="submit" className="btn btn-ghost">
              <IconLogout />
              Keluar dari dasbor
            </button>
          </form>
        </div>
      </aside>

      {open && (
        <button
          type="button"
          className="admin-scrim"
          aria-label="Tutup navigasi"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="admin-main" inert={!desktop && open}>
        <header className="admin-topbar">
          <button
            ref={triggerRef}
            type="button"
            className="iconbtn"
            aria-label={open ? 'Tutup navigasi' : 'Buka navigasi'}
            aria-expanded={open}
            aria-controls="admin-sidebar"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <IconClose /> : <IconMenu />}
          </button>
          <div className="crumbs">
            <span>Panitia</span>
            <span aria-hidden="true">/</span>
            <strong>Dasbor</strong>
          </div>
          <span className="admin-topbar-spacer" />
          <span className="topbar-date">
            <IconCalendar />
            Selasa, 1 Desember 2026
          </span>
        </header>

        <main className="admin-content" id="admin-konten">
          {children}
        </main>
      </div>
    </div>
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

function IconGrid() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg {...iconProps}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconWallet() {
  return (
    <svg {...iconProps}>
      <path d="M20 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7" />
      <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
    </svg>
  );
}

function IconDownload() {
  return (
    <svg {...iconProps}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5M12 15V3" />
    </svg>
  );
}

function IconArrowUpRight() {
  return (
    <svg {...iconProps} width={14} height={14}>
      <path d="M7 17 17 7M7 7h10v10" />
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

function IconMenu() {
  return (
    <svg {...iconProps} width={20} height={20}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg {...iconProps} width={20} height={20}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

function IconCalendar() {
  return (
    <svg {...iconProps} width={14} height={14}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </svg>
  );
}
