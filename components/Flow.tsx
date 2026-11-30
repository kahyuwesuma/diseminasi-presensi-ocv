'use client';

import Image from 'next/image';
import { useState } from 'react';
import { checkInAction, checkInGuestAction, claimStatusAction, saveClaimAction } from '@/app/actions';
import { BANKS, BANK_LOGOS, ORG_LABELS, ORG_ORDER } from '@/data/banks';
import {
  EVENT_LINE,
  EVENT_SUBTITLE,
  EVENT_TITLE,
  participantsByGroup,
  participantsByOrg,
  type Group,
  type Participant,
} from '@/lib/data';

const GROUP_LABELS: Record<Group, string> = {
  mitra: 'Mitra GC',
  gc: 'Staf GC',
};

const EVENT_META = EVENT_LINE.split(' · ');

function affiliationOf(p: Participant): string {
  return p.group === 'mitra' && p.org ? ORG_LABELS[p.org] : GROUP_LABELS[p.group];
}

function initials(name: string): string {
  const parts = name
    .replace(/[^\p{L}\s]/gu, '')
    .trim()
    .split(/\s+/)
    .filter((part) => !/^(dr|drs|dra|prof|ir|h|hj|s\.|m\.|ph\.?d)$/i.test(part));
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[parts.length - 1][0]}`;
}

type ErrorCode =
  | 'NOT_ELIGIBLE'
  | 'NOT_CHECKED_IN'
  | 'DIGITS'
  | 'SHORT'
  | 'INVALID'
  | 'SERVER'
  | 'NETWORK';

const ERROR_TEXT: Record<ErrorCode, string> = {
  NOT_ELIGIBLE: 'Uang transport hanya untuk Mitra GC dan Staf GC. Silakan hubungi panitia.',
  NOT_CHECKED_IN: 'Silakan presensi terlebih dahulu.',
  DIGITS: 'Nomor rekening hanya boleh berisi angka.',
  SHORT: 'Nomor rekening terlalu pendek.',
  INVALID: 'Data belum lengkap. Silakan periksa kembali isian Bapak/Ibu.',
  SERVER: 'Terjadi kendala. Isian Bapak/Ibu tidak hilang. Coba lagi.',
  NETWORK: 'Sambungan internet terputus. Isian Bapak/Ibu tidak hilang. Coba lagi.',
};

interface ClaimForm {
  bank: string;
  number: string;
  holder: string;
}

type Screen =
  | { s: 'home' }
  | { s: 'group'; group: Group }
  | { s: 'org' }
  | { s: 'orgnames'; org: string }
  | { s: 'guest' }
  | { s: 'guestsaving' }
  | { s: 'guestsuccess'; name: string; checkedInAt: string }
  | { s: 'confirm'; p: Participant; from: Screen }
  | { s: 'saving' }
  | {
      s: 'success';
      p: Participant;
      checkedInAt: string;
      already: boolean;
    }
  | { s: 'claimend' }
  | { s: 'claimintro' }
  | { s: 'bank' }
  | { s: 'otherbank' }
  | { s: 'account' }
  | { s: 'review' }
  | { s: 'sending' }
  | { s: 'sent'; masked: string }
  | { s: 'error'; code: ErrorCode; retry: () => void; back: Screen };

function witaHHMM(iso: string): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${h}.${m}`;
}

function groupDigits(number: string): string {
  return number.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function compareName(a: Participant, b: Participant): number {
  return a.name.localeCompare(b.name, 'id');
}

export default function Flow({ token }: { token: string }) {
  const [screen, setScreen] = useState<Screen>({ s: 'home' });
  const [selected, setSelected] = useState<Participant | null>(null);
  const [query, setQuery] = useState('');
  const [checkInTime, setCheckInTime] = useState<{ at: string; already: boolean } | null>(null);
  const [claim, setClaim] = useState<ClaimForm>({ bank: '', number: '', holder: '' });
  const [claimError, setClaimError] = useState<string | null>(null);
  const [sentMasked, setSentMasked] = useState('');
  const [guest, setGuest] = useState({ name: '', title: '', affiliation: '' });

  const canClaim = Boolean(selected?.canClaim);

  function goBack(current: Screen): Screen | null {
    switch (current.s) {
      case 'home':
        return null;
      case 'group':
        return { s: 'home' };
      case 'org':
        return { s: 'home' };
      case 'orgnames':
        return { s: 'org' };
      case 'guest':
        return { s: 'home' };
      case 'guestsaving':
        return { s: 'guest' };
      case 'guestsuccess':
        return { s: 'home' };
      case 'confirm':
        return current.from;
      case 'saving':
        return selected ? { s: 'confirm', p: selected, from: { s: 'home' } } : { s: 'home' };
      case 'success':
        return { s: 'home' };
      case 'claimend':
        return { s: 'home' };
      case 'claimintro':
        return { s: 'success', p: selected!, checkedInAt: checkInTime!.at, already: checkInTime!.already };
      case 'bank':
        return { s: 'success', p: selected!, checkedInAt: checkInTime!.at, already: checkInTime!.already };
      case 'otherbank':
        return { s: 'bank' };
      case 'account':
        return claim.bank === 'Bank lain' ? { s: 'otherbank' } : { s: 'bank' };
      case 'review':
        return { s: 'account' };
      case 'sending':
        return { s: 'review' };
      case 'sent':
        return { s: 'success', p: selected!, checkedInAt: checkInTime!.at, already: checkInTime!.already };
      case 'error':
        return current.back;
    }
  }

  function navigate(next: Screen) {
    setClaimError(null);
    setScreen(next);
  }

  function pick(p: Participant, from: Screen) {
    setSelected(p);
    setClaim({ bank: '', number: '', holder: p.name });
    setQuery('');
    navigate({ s: 'confirm', p, from });
  }
  async function doCheckIn() {
    if (!selected) return;
    setScreen({ s: 'saving' });
    try {
      const res = await checkInAction(token, selected.id);
      if (res.ok) {
        setCheckInTime({ at: res.checkedInAt, already: res.already });
        setScreen({
          s: 'success',
          p: selected,
          checkedInAt: res.checkedInAt,
          already: res.already,
        });
      } else {
        setScreen({ s: 'error', code: res.error, retry: doCheckIn, back: { s: 'home' } });
      }
    } catch {
      setScreen({
        s: 'error',
        code: 'NETWORK',
        retry: doCheckIn,
        back: { s: 'confirm', p: selected, from: { s: 'home' } },
      });
    }
  }

  async function doGuestCheckIn() {
    setScreen({ s: 'guestsaving' });
    try {
      const res = await checkInGuestAction(token, guest);
      if (res.ok) {
        setScreen({ s: 'guestsuccess', name: guest.name.trim(), checkedInAt: res.checkedInAt });
      } else {
        setScreen({
          s: 'error',
          code: res.error,
          retry: doGuestCheckIn,
          back: { s: 'guest' },
        });
      }
    } catch {
      setScreen({ s: 'error', code: 'NETWORK', retry: doGuestCheckIn, back: { s: 'guest' } });
    }
  }

  // Masuk alur klaim: cek status dulu (peserta yang sudah mengisi langsung
  // melihat "Data terkirim").
  async function enterClaim() {
    navigate({ s: 'claimintro' });
    if (!selected) return;
    try {
      const status = await claimStatusAction(token, selected.id);
      if (status) {
        setSentMasked(status.masked);
        setScreen({ s: 'sent', masked: status.masked });
      } else {
        setScreen({ s: 'bank' });
      }
    } catch {
      setScreen({ s: 'bank' });
    }
  }

  async function submitClaim() {
    if (!selected) return;
    setScreen({ s: 'sending' });
    try {
      const res = await saveClaimAction(token, selected.id, claim);
      if (res.ok) {
        setSentMasked(res.masked);
        setScreen({ s: 'sent', masked: res.masked });
      } else {
        setClaimError(ERROR_TEXT[res.error]);
        setScreen({
          s: 'error',
          code: res.error,
          retry: submitClaim,
          back: { s: 'review' },
        });
      }
    } catch {
      setScreen({ s: 'error', code: 'NETWORK', retry: submitClaim, back: { s: 'review' } });
    }
  }

  const back = goBack(screen);
  const showTopbar =
    back || screen.s === 'saving' || screen.s === 'sending' || screen.s === 'claimintro';

  return (
    <div className="shell">
      <a className="skip-link" href="#konten">
        Lewati ke konten
      </a>

      {showTopbar && (
        <div className="topbar">
          {back && screen.s !== 'saving' && screen.s !== 'sending' && screen.s !== 'guestsaving' && screen.s !== 'claimintro' && (
            <button type="button" className="backbtn" onClick={() => navigate(back)}>
              <IconChevronLeft />
              Kembali
            </button>
          )}
          {(screen.s === 'saving' ||
            screen.s === 'sending' ||
            screen.s === 'guestsaving' ||
            screen.s === 'claimintro') && (
            <span className="backbtn" aria-hidden="true">
              <IconChevronLeft />
            </span>
          )}
          {(screen.s === 'bank' || screen.s === 'otherbank' || screen.s === 'account' || screen.s === 'review') && (
            <span className="stepchip">Uang transport</span>
          )}
        </div>
      )}

      <main id="konten">
        {screen.s === 'home' && (
          <>
            <section className="hero">
              <Image
                src="/gc.png"
                alt="Global Conservation"
                width={938}
                height={266}
                className="hero-logo"
                priority
              />
              <p className="eyebrow">Presensi peserta</p>
              <h1>{EVENT_TITLE}</h1>
              <p className="lead">{EVENT_SUBTITLE}</p>
              <ul className="meta-list">
                <li className="meta">
                  <IconCalendar />
                  {EVENT_META[0]}
                </li>
                <li className="meta">
                  <IconClock />
                  {EVENT_META[1]}
                </li>
                <li className="meta">
                  <IconPin />
                  {EVENT_META.slice(2).join(' · ')}
                </li>
              </ul>
            </section>

            <div className="section-head">
              <h2>Pilih kelompok Bapak/Ibu</h2>
              <span className="section-note">3 kelompok</span>
            </div>

            <div className="cards">
              <button type="button" className="card" onClick={() => navigate({ s: 'org' })}>
                <span className="card-icon" aria-hidden="true">
                  <IconBuilding />
                </span>
                <span className="card-body">
                  <span className="t">Mitra GC</span>
                  <span className="c">Dinas, kepolisian, Bank Indonesia, kampung, KORMI</span>
                </span>
                <span className="card-arrow" aria-hidden="true">
                  <IconChevronRight />
                </span>
              </button>
              <button
                type="button"
                className="card"
                onClick={() => navigate({ s: 'group', group: 'gc' })}
              >
                <span className="card-icon" aria-hidden="true">
                  <IconLeaf />
                </span>
                <span className="card-body">
                  <span className="t">Staf GC</span>
                  <span className="c">Global Conservation dan YLBKD</span>
                </span>
                <span className="card-arrow" aria-hidden="true">
                  <IconChevronRight />
                </span>
              </button>
              <button type="button" className="card" onClick={() => navigate({ s: 'guest' })}>
                <span className="card-icon" aria-hidden="true">
                  <IconUserPlus />
                </span>
                <span className="card-body">
                  <span className="t">Lain-lain</span>
                  <span className="c">Isi nama, jabatan, dan instansi sendiri</span>
                </span>
                <span className="card-arrow" aria-hidden="true">
                  <IconChevronRight />
                </span>
              </button>
            </div>

            <p className="note">
              <IconInfo />
              <span>
                Nama tidak ada di daftar Mitra GC atau Staf GC? Pilih <strong>Lain-lain</strong>,
                lalu isi identitas Bapak/Ibu.
              </span>
            </p>
          </>
        )}

        {screen.s === 'group' && (
          <>
            <h1>{GROUP_LABELS[screen.group]}</h1>
            <p className="lead" style={{ marginTop: 6 }}>
              Cari atau pilih nama Bapak/Ibu.
            </p>
            <NameSearch placeholder="Cari nama di daftar ini" query={query} onQuery={setQuery} />
            <div className="people">
              {[...participantsByGroup(screen.group)]
                .filter((p) => matches(p, query))
                .sort(compareName)
                .map((p) => (
                  <PersonRow key={p.id} p={p} onPick={() => pick(p, screen)} />
                ))}
            </div>
            {countMatches(participantsByGroup(screen.group), query) === 0 && (
              <EmptySearch query={query} />
            )}
          </>
        )}

        {screen.s === 'org' && (
          <>
            <h1>Mitra dan Instansi</h1>
            <p className="lead" style={{ marginTop: 6 }}>
              Dari instansi mana?
            </p>
            <div className="cards" style={{ marginTop: 18 }}>
              {ORG_ORDER.map((org) => (
                <button
                  key={org}
                  type="button"
                  className="card"
                  onClick={() => navigate({ s: 'orgnames', org })}
                >
                  <span className="card-icon" aria-hidden="true">
                    <IconBuilding />
                  </span>
                  <span className="card-body">
                    <span className="t">{ORG_LABELS[org]}</span>
                    <span className="c">{participantsByOrg(org).length} nama</span>
                  </span>
                  <span className="card-arrow" aria-hidden="true">
                    <IconChevronRight />
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {screen.s === 'orgnames' && (
          <>
            <h1>{ORG_LABELS[screen.org]}</h1>
            <p className="lead" style={{ marginTop: 6 }}>
              Cari atau pilih nama Bapak/Ibu.
            </p>
            <NameSearch placeholder="Cari nama di daftar ini" query={query} onQuery={setQuery} />
            <div className="people">
              {[...participantsByOrg(screen.org)]
                .filter((p) => matches(p, query))
                .sort(compareName)
                .map((p) => (
                  <PersonRow key={p.id} p={p} onPick={() => pick(p, screen)} />
                ))}
            </div>
            {countMatches(participantsByOrg(screen.org), query) === 0 && (
              <EmptySearch query={query} />
            )}
          </>
        )}

        {screen.s === 'guest' && (
          <>
            <h1>Isi identitas Bapak/Ibu</h1>
            <p className="lead" style={{ marginTop: 6 }}>
              Kehadiran akan dicatat pada kelompok Lain-lain.
            </p>
            <div className="field" style={{ marginTop: 18 }}>
              <label htmlFor="guest-nama">Nama lengkap</label>
              <input
                id="guest-nama"
                type="text"
                value={guest.name}
                onChange={(e) => setGuest((g) => ({ ...g, name: e.target.value }))}
                placeholder="Nama lengkap"
                autoComplete="name"
              />
            </div>
            <div className="field">
              <label htmlFor="guest-jabatan">Jabatan</label>
              <input
                id="guest-jabatan"
                type="text"
                value={guest.title}
                onChange={(e) => setGuest((g) => ({ ...g, title: e.target.value }))}
                placeholder="Jabatan"
                autoComplete="organization-title"
              />
            </div>
            <div className="field">
              <label htmlFor="guest-instansi">Instansi / afiliasi</label>
              <input
                id="guest-instansi"
                type="text"
                value={guest.affiliation}
                onChange={(e) => setGuest((g) => ({ ...g, affiliation: e.target.value }))}
                placeholder="Instansi atau afiliasi"
                autoComplete="organization"
              />
            </div>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!guestValid(guest)}
                onClick={doGuestCheckIn}
              >
                Ya, saya hadir
              </button>
            </div>
          </>
        )}

        {screen.s === 'guestsaving' && (
          <div className="loading" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <p>Menyimpan kehadiran…</p>
          </div>
        )}

        {screen.s === 'guestsuccess' && (
          <>
            <div className="ok-box">
              <span className="success-icon" aria-hidden="true">
                <IconCheck />
              </span>
              <p className="big">Presensi berhasil</p>
              <p>
                Terima kasih, {screen.name}. Kehadiran Bapak/Ibu tercatat pukul{' '}
                <strong>{witaHHMM(screen.checkedInAt)} WITA</strong>.
              </p>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-secondary" onClick={() => navigate({ s: 'home' })}>
                Selesai
              </button>
            </div>
          </>
        )}

        {screen.s === 'confirm' && (
          <>
            <p className="success-eyebrow">Konfirmasi kehadiran</p>
            <h1>Apakah Bapak/Ibu {screen.p.name}?</h1>
            <div className="affil-card">
              <div className="row">
                <span className="k">Jabatan</span>
                <span className="v">{screen.p.title}</span>
              </div>
              <div className="row">
                <span className="k">Afiliasi</span>
                <span className="v">{affiliationOf(screen.p)}</span>
              </div>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={doCheckIn}>
                Ya, saya hadir
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate(screen.from)}>
                Bukan saya
              </button>
            </div>
          </>
        )}

        {screen.s === 'saving' && (
          <div className="loading" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <p>Menyimpan kehadiran…</p>
          </div>
        )}

        {screen.s === 'success' && selected && (
          <>
            <div className="ok-box">
              <span className="success-icon" aria-hidden="true">
                <IconCheck />
              </span>
              {screen.already ? (
                <>
                  <p className="big">Bapak/Ibu sudah presensi</p>
                  <p>
                    Terima kasih, {screen.p.name}. Kehadiran Bapak/Ibu tercatat pukul{' '}
                    <strong>{witaHHMM(screen.checkedInAt)} WITA</strong>.
                  </p>
                </>
              ) : (
                <>
                  <p className="big">Presensi berhasil</p>
                  <p>
                    Terima kasih, {screen.p.name}. Kehadiran Bapak/Ibu tercatat pukul{' '}
                    <strong>{witaHHMM(screen.checkedInAt)} WITA</strong>.
                  </p>
                </>
              )}
            </div>
            {canClaim && (
              <div className="cards" style={{ marginTop: 18 }}>
                <div className="note" style={{ marginTop: 0 }}>
                  <IconInfo />
                  <span>Ada uang transport untuk Bapak/Ibu. Isi data rekening sekarang?</span>
                </div>
                <div className="btn-row" style={{ marginTop: 0 }}>
                  <button type="button" className="btn btn-primary" onClick={enterClaim}>
                    Isi data uang transport
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => navigate({ s: 'claimend' })}
                  >
                    Nanti saja
                  </button>
                </div>
              </div>
            )}
            {!canClaim && (
              <div className="btn-row">
                <button type="button" className="btn btn-secondary" onClick={() => navigate({ s: 'home' })}>
                  Selesai
                </button>
              </div>
            )}
          </>
        )}

        {screen.s === 'claimend' && (
          <>
            <div className="ok-box">
              <span className="success-icon" aria-hidden="true">
                <IconCheck />
              </span>
              <p className="big">Terima kasih</p>
              <p>
                Jika Bapak/Ibu ingin mengisi data rekening nanti, silakan pindai ulang kode QR
                panitia atau hubungi panitia di meja registrasi.
              </p>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-secondary" onClick={() => navigate({ s: 'home' })}>
                Kembali ke awal
              </button>
            </div>
          </>
        )}

        {screen.s === 'claimintro' && (
          <div className="loading" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <p>Memeriksa data…</p>
          </div>
        )}

        {(screen.s === 'bank' || screen.s === 'otherbank') && (
          <>
            <ClaimSteps step={1} />
            <h1>Pilih bank Bapak/Ibu</h1>
            {screen.s === 'bank' && (
              <>
                <p className="lead" style={{ marginTop: 6 }}>
                  Rekening penerima uang transport.
                </p>
                <div className="bank-grid">
                  {BANKS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      className="card bank-card"
                      onClick={() => {
                        setClaim((c) => ({ ...c, bank: b }));
                        navigate({ s: 'account' });
                      }}
                    >
                      <span className="bank-logo">
                        <img src={BANK_LOGOS[b]} alt="" width={120} height={32} />
                      </span>
                      <span className="bank-name">{b}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    className="card bank-card bank-card--other"
                    onClick={() => navigate({ s: 'otherbank' })}
                  >
                    <span className="bank-other-icon" aria-hidden="true">
                      <IconBuilding />
                    </span>
                    <span className="bank-name">Bank lain</span>
                  </button>
                </div>
              </>
            )}
            {screen.s === 'otherbank' && (
              <>
                <p className="lead" style={{ marginTop: 6 }}>
                  Tuliskan nama bank Bapak/Ibu.
                </p>
                <div className="field">
                  <label htmlFor="banklain">Nama bank</label>
                  <input
                    id="banklain"
                    type="text"
                    value={claim.bank === 'Bank lain' ? '' : claim.bank}
                    onChange={(e) => setClaim((c) => ({ ...c, bank: e.target.value }))}
                    placeholder="Nama bank"
                    autoComplete="off"
                  />
                </div>
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={claim.bank.trim().length < 2}
                    onClick={() => navigate({ s: 'account' })}
                  >
                    Lanjut
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {screen.s === 'account' && (
          <>
            <ClaimSteps step={2} />
            <h1>Data rekening</h1>
            <p className="lead" style={{ marginTop: 6 }}>
              Pastikan data sesuai dengan buku rekening.
            </p>
            {claimError && (
              <div className="warn-box" role="alert">
                {claimError}
              </div>
            )}
            <div className="field" style={{ marginTop: 18 }}>
              <label htmlFor="norek">Nomor rekening</label>
              <input
                id="norek"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={claim.number}
                onChange={(e) => setClaim((c) => ({ ...c, number: e.target.value }))}
                placeholder="Nomor rekening"
                aria-describedby="norek-hint"
                aria-invalid={Boolean(accountWarning(claim.number))}
              />
              <p className="helper" id="norek-hint">
                {accountWarning(claim.number) ?? 'Hanya angka, tanpa spasi atau tanda baca.'}
              </p>
            </div>
            <div className="field">
              <label htmlFor="pemilik">Nama pemilik rekening</label>
              <input
                id="pemilik"
                type="text"
                value={claim.holder}
                onChange={(e) => setClaim((c) => ({ ...c, holder: e.target.value }))}
                placeholder="Nama pemilik rekening"
                autoComplete="off"
              />
            </div>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!accountValid(claim.number) || claim.holder.trim().length < 2}
                onClick={() => {
                  setClaimError(null);
                  navigate({ s: 'review' });
                }}
              >
                Lanjut
              </button>
            </div>
          </>
        )}

        {screen.s === 'review' && (
          <>
            <ClaimSteps step={3} />
            <h1>Periksa data</h1>
            <p className="lead" style={{ marginTop: 6 }}>
              Pastikan data di bawah ini sudah benar.
            </p>
            <div className="review-plain">
              <div className="row">
                <span className="k">Bank</span>
                <span className="v">{claim.bank.trim()}</span>
              </div>
              <div className="row">
                <span className="k">Nomor rekening</span>
                <span className="v">{groupDigits(claim.number.replace(/[\s.\-]/g, ''))}</span>
              </div>
              <div className="row">
                <span className="k">Nama pemilik rekening</span>
                <span className="v">{claim.holder.trim()}</span>
              </div>
            </div>
            <p className="helper">
              Data ini hanya dipakai untuk mentransfer uang transport kegiatan ini.
            </p>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={submitClaim}>
                Kirim
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate({ s: 'account' })}>
                Ubah
              </button>
            </div>
          </>
        )}

        {screen.s === 'sending' && (
          <div className="loading" role="status" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <p>Mengirim data…</p>
          </div>
        )}

        {screen.s === 'sent' && (
          <>
            <div className="ok-box">
              <span className="success-icon" aria-hidden="true">
                <IconCheck />
              </span>
              <p className="big">Data terkirim</p>
              <p>
                Nomor rekening Bapak/Ibu: <strong>{screen.masked}</strong>
              </p>
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={() => navigate({ s: 'bank' })}>
                Ubah data
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  selected &&
                  checkInTime &&
                  navigate({
                    s: 'success',
                    p: selected,
                    checkedInAt: checkInTime.at,
                    already: checkInTime.already,
                  })
                }
              >
                Selesai
              </button>
            </div>
          </>
        )}

        {screen.s === 'error' && (
          <>
            <div className="warn-box" style={{ marginTop: 24 }} role="alert" aria-live="assertive">
              {ERROR_TEXT[screen.code]}
            </div>
            <div className="btn-row">
              <button type="button" className="btn btn-primary" onClick={screen.retry}>
                Coba lagi
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate(screen.back)}>
                Kembali
              </button>
            </div>
          </>
        )}
      </main>

      {screen.s === 'home' && (
        <footer className="site-footer">
          <Image src="/gc.png" alt="" width={938} height={266} aria-hidden="true" />
          <span>
            <strong>FISIP Universitas Mulawarman</strong> · Didukung Global Conservation
          </span>
        </footer>
      )}
    </div>
  );
}

function PersonRow({ p, onPick }: { p: Participant; onPick: () => void }) {
  return (
    <button type="button" className="person" onClick={onPick}>
      <span className="avatar" aria-hidden="true">
        {initials(p.name)}
      </span>
      <span className="person-body">
        <span className="n">{p.name}</span>
        <span className="j">{p.title}</span>
      </span>
      <span className="card-arrow" aria-hidden="true">
        <IconChevronRight />
      </span>
    </button>
  );
}

function ClaimSteps({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol className="stepper" aria-label={`Langkah ${step} dari 3 pengisian data uang transport`}>
      {[1, 2, 3].map((n) => (
        <li
          key={n}
          className={n < step ? 'is-done' : n === step ? 'is-current' : undefined}
          aria-current={n === step ? 'step' : undefined}
        />
      ))}
    </ol>
  );
}

function EmptySearch({ query }: { query: string }) {
  return (
    <div className="empty-state" role="status">
      <IconSearch />
      <p>Nama tidak ditemukan</p>
      <span>
        {query.trim() ? `Tidak ada hasil untuk “${query.trim()}”.` : 'Daftar nama belum tersedia.'}{' '}
        Coba kata kunci lain atau tanyakan ke meja registrasi.
      </span>
    </div>
  );
}

function countMatches(list: Participant[], query: string): number {
  return list.filter((p) => matches(p, query)).length;
}

function matches(p: Participant, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return p.name.toLowerCase().includes(q) || p.title.toLowerCase().includes(q);
}

function NameSearch({
  placeholder,
  query,
  onQuery,
}: {
  placeholder: string;
  query: string;
  onQuery: (q: string) => void;
}) {
  return (
    <div className="searchrow">
      <label htmlFor="cari" className="sr-only">
        Cari nama
      </label>
      <div className="searchfield">
        <IconSearch />
        <input
          id="cari"
          type="search"
          placeholder={placeholder}
          autoComplete="off"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
        />
      </div>
    </div>
  );
}

function guestValid(guest: { name: string; title: string; affiliation: string }): boolean {
  const valid = (value: string): boolean => value.trim().length >= 2;
  return valid(guest.name) && valid(guest.title) && valid(guest.affiliation);
}

function digitsOnly(number: string): string {
  return number.replace(/[\s.\-]/g, '');
}

function accountValid(number: string): boolean {
  const d = digitsOnly(number);
  return d.length >= 5 && /^\d+$/.test(d);
}

function accountWarning(number: string): string | null {
  const d = digitsOnly(number);
  if (d.length === 0) return null;
  if (/\D/.test(d)) return 'Nomor rekening hanya boleh berisi angka.';
  if (d.length < 8 || d.length > 16) return 'Periksa kembali nomor rekening Bapak/Ibu.';
  return null;
}

/* ---------- ikon (inline, tanpa dependensi) ---------- */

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

function IconChevronLeft() {
  return (
    <svg {...iconProps} width={20} height={20}>
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function IconChevronRight() {
  return (
    <svg {...iconProps} width={18} height={18}>
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function IconCalendar() {
  return (
    <svg {...iconProps} width={15} height={15}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg {...iconProps} width={15} height={15}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function IconPin() {
  return (
    <svg {...iconProps} width={15} height={15}>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function IconBuilding() {
  return (
    <svg {...iconProps} width={20} height={20}>
      <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
      <path d="M16 8h2a2 2 0 0 1 2 2v11M2 21h20M8 7h4M8 11h4M8 15h4" />
    </svg>
  );
}

function IconUserPlus() {
  return (
    <svg {...iconProps} width={20} height={20}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M19 8v6M22 11h-6" />
    </svg>
  );
}

function IconLeaf() {
  return (
    <svg {...iconProps} width={20} height={20}>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 14 14 12" />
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

function IconCheck() {
  return (
    <svg {...iconProps} width={24} height={24} strokeWidth={2.2}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg {...iconProps} width={17} height={17}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
