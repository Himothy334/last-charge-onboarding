'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const [email, setEmail] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!file) return setError('Choose a statement first.');
    setBusy(true);
    const form = new FormData();
    form.append('email', email);
    form.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: form });
    const data = await res.json();
    if (!res.ok) {
      setBusy(false);
      setError(data.error || 'Upload failed.');
      return;
    }
    router.push(`/report/${data.id}`);
  }

  return (
    <main>
      <div className="small">Free statement check</div>
      <h1>Find the subscriptions you forgot.</h1>
      <p>Upload one statement. We show recurring charges and next renewal dates. No bank login.</p>
      <form className="card" onSubmit={submit}>
        <label htmlFor="email">Email for your private report</label>
        <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        <label htmlFor="file">Statement PDF or photo</label>
        <input id="file" type="file" accept="application/pdf,image/*" required onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <p className="small">Black out account numbers if you want. Files are deleted after 30 days. By uploading, you confirm you are authorized to use this statement.</p>
        {error ? <div className="error">{error}</div> : null}
        <button disabled={busy}>{busy ? 'Reading statement...' : 'Check my statement - free'}</button>
      </form>
    </main>
  );
}
