'use client';

import { useActionState } from 'react';
import { loginAction, type LoginState } from '@/app/admin/actions';

export default function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});

  return (
    <form className="adminform" action={action}>
      <h1>Masuk dasbor</h1>
      <p className="lead">Masukkan PIN panitia untuk membuka dasbor presensi.</p>
      <div className="field">
        <label htmlFor="pin">PIN panitia</label>
        <input
          id="pin"
          name="pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          required
          placeholder="Masukkan PIN"
          aria-invalid={Boolean(state.error)}
          aria-describedby={state.error ? 'pin-error' : undefined}
        />
      </div>
      {state.error && (
        <div className="warn-box" id="pin-error" role="alert">
          {state.error}
        </div>
      )}
      <div className="btn-row">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Memeriksa…' : 'Masuk'}
        </button>
      </div>
    </form>
  );
}
