'use client';

import { useEffect, useId, useRef, useState } from 'react';

/**
 * Tombol submit dengan dialog konfirmasi yang dapat diakses
 * (menggantikan window.confirm bawaan browser).
 */
export default function ConfirmButton({
  children,
  message,
  className,
  title = 'Konfirmasi tindakan',
  confirmLabel = 'Ya, lanjutkan',
}: {
  children: React.ReactNode;
  message: string;
  className?: string;
  title?: string;
  confirmLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function confirm() {
    const form = submitRef.current?.form;
    const button = submitRef.current;
    setOpen(false);
    if (form && button) form.requestSubmit(button);
  }

  return (
    <>
      <button
        ref={submitRef}
        type="submit"
        className={className}
        onClick={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        {children}
      </button>

      <dialog
        ref={dialogRef}
        className="modal"
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setOpen(false);
        }}
      >
        <div className="modal-card">
          <span className="modal-icon" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
              <path d="M12 9v4M12 17h.01" />
            </svg>
          </span>
          <h2 id={titleId}>{title}</h2>
          <p>{message}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>
              Batal
            </button>
            <button type="button" className="btn btn-danger" onClick={confirm}>
              {confirmLabel}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
