'use client';

import { FormEvent, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/store/toast';

export default function PasswordForm() {
  const toast = useToast((s) => s.push);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.patch('/profile/password', { currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      toast('Password changed');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div>
        <label className="field-label" htmlFor="pw-current">Current password</label>
        <input id="pw-current" type="password" className="input" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
      </div>
      <div>
        <label className="field-label" htmlFor="pw-new">New password</label>
        <input id="pw-new" type="password" className="input" value={next} onChange={(e) => setNext(e.target.value)} required minLength={6} autoComplete="new-password" />
      </div>
      <button className="btn-ghost" disabled={busy || !current || next.length < 6}>Change password</button>
      {error && <p className="rounded-md bg-alert-soft px-3 py-2 text-sm text-alert sm:col-span-3">{error}</p>}
    </form>
  );
}
