'use client';

import { useState } from 'react';

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    if (!file) return setError('Choose a PDF statement first.');
    if (file.size > 4_000_000) return setError('Choose a PDF smaller than 4 MB.');
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/upload', { method: 'POST', body: form });
      if (response.status === 413) throw new Error('Choose a smaller PDF and try again.');
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.id !== 'string') throw new Error(data?.error || 'Upload failed. Try again.');
      window.location.assign(`/report/${encodeURIComponent(data.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Try again.');
      setBusy(false);
    }
  }

  return (
    <main>
      <div className="small">Last Charge beta</div>
      <h1>Find the subscriptions you forgot.</h1>
      <p>Check a PDF for likely recurring charges. No bank login, email, or payment card required.</p>
      <form className="card" onSubmit={submit}>
        <label htmlFor="file">Statement PDF (up to 4 MB)</label>
        <input id="file" type="file" accept="application/pdf" required onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <p className="small">For this beta, use a synthetic statement. The server reads the PDF without saving the original file. Detected charges are saved for the report, which you can open in this browser for up to 24 hours.</p>
        {error ? <div className="error" role="alert">{error}</div> : null}
        <button disabled={busy}>{busy ? 'Reading statement...' : 'Check my statement for free'}</button>
      </form>
    </main>
  );
}
