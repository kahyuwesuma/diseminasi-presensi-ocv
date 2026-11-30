'use client';

import { useActionState, useEffect, useState } from 'react';
import { manualCheckInAction, type ManualCheckInState } from '@/app/admin/actions';
import { BANKS } from '@/data/banks';

export interface ManualParticipant {
  id: string;
  no: number;
  name: string;
  affiliation: string;
  canClaim: boolean;
}

export default function ManualCheckInForm({ participants }: { participants: ManualParticipant[] }) {
  const [state, action, pending] = useActionState<ManualCheckInState, FormData>(
    manualCheckInAction,
    {}
  );
  const [selectedId, setSelectedId] = useState(participants[0]?.id ?? '');
  const [withClaim, setWithClaim] = useState(false);
  const [bank, setBank] = useState('');
  const [number, setNumber] = useState('');
  const selected = participants.find((p) => p.id === selectedId) ?? participants[0];
  const [holder, setHolder] = useState(selected?.name ?? '');

  useEffect(() => {
    if (!participants.some((p) => p.id === selectedId)) {
      setSelectedId(participants[0]?.id ?? '');
    }
  }, [participants, selectedId]);

  useEffect(() => {
    setHolder(selected?.name ?? '');
    setBank('');
    setNumber('');
  }, [selected?.id, selected?.name]);

  useEffect(() => {
    if (!selected?.canClaim) setWithClaim(false);
  }, [selected?.canClaim]);

  useEffect(() => {
    if (state.ok) {
      setBank('');
      setNumber('');
    }
  }, [state]);

  if (!selected) return null;

  return (
    <form action={action} className="manual-form">
      <div className="field">
        <label htmlFor="participant">Pilih nama peserta</label>
        <select
          id="participant"
          name="participant"
          required
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          disabled={pending}
        >
          {participants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.no}. {p.name} · {p.affiliation}
            </option>
          ))}
        </select>
      </div>

      {selected.canClaim && (
        <label className="manual-check" htmlFor="withClaim">
          <input
            id="withClaim"
            name="withClaim"
            type="checkbox"
            checked={withClaim}
            onChange={(event) => setWithClaim(event.target.checked)}
            disabled={pending}
          />
          <span>Sekalian isi data rekening transport</span>
        </label>
      )}

      {withClaim && selected.canClaim && (
        <div className="manual-claim">
          <div className="field">
            <label htmlFor="manual-bank">Bank</label>
            <input
              id="manual-bank"
              name="bank"
              type="text"
              list="manual-banks"
              value={bank}
              onChange={(event) => setBank(event.target.value)}
              placeholder="BRI, BNI, Mandiri..."
              autoComplete="off"
              required
              disabled={pending}
            />
            <datalist id="manual-banks">
              {BANKS.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>
          <div className="field">
            <label htmlFor="manual-number">Nomor rekening</label>
            <input
              id="manual-number"
              name="number"
              type="text"
              inputMode="numeric"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              placeholder="Nomor rekening"
              autoComplete="off"
              required
              disabled={pending}
            />
          </div>
          <div className="field">
            <label htmlFor="manual-holder">Nama pemilik rekening</label>
            <input
              id="manual-holder"
              name="holder"
              type="text"
              value={holder}
              onChange={(event) => setHolder(event.target.value)}
              placeholder="Nama pemilik rekening"
              autoComplete="off"
              required
              disabled={pending}
            />
          </div>
        </div>
      )}

      <div className="manual-actions">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending
            ? 'Menyimpan...'
            : withClaim
              ? 'Catat hadir dan simpan rekening'
              : 'Catat hadir'}
        </button>
      </div>

      <p className="helper">{participants.length} peserta belum tercatat hadir.</p>

      {state.error && (
        <div className="warn-box" role="alert">
          {state.error}
        </div>
      )}
      {state.ok && state.message && (
        <div className="alert alert-success" role="status">
          {state.message}
        </div>
      )}
    </form>
  );
}
