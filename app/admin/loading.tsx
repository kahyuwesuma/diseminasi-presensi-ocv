export default function AdminLoading() {
  return (
    <div className="admin-layout">
      <div className="admin-main">
        <main className="admin-content" id="admin-konten" aria-busy="true">
          <div
            className="loading"
            role="status"
            aria-live="polite"
            style={{ minHeight: '60vh' }}
          >
            <div className="spinner" aria-hidden="true" />
            <p>Memuat data presensi dan klaim...</p>
          </div>
        </main>
      </div>
    </div>
  );
}
