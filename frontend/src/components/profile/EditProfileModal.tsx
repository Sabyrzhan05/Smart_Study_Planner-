'use client';

import { FormEvent, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import type { Profile } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { useToast } from '@/store/toast';
import Modal from '../Modal';

export default function EditProfileModal({ profile, onClose, onSaved }: { profile: Profile; onClose: () => void; onSaved: (p: Profile) => void }) {
  const updateUser = useAuth((s) => s.updateUser);
  const toast = useToast((s) => s.push);
  const [form, setForm] = useState({
    name: profile.name,
    bio: profile.bio ?? '',
    university: profile.university ?? '',
    major: profile.major ?? '',
    studyYear: profile.studyYear ?? '',
    weeklyGoalHours: String(profile.weeklyGoalHours),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.patch<Profile>('/profile', { ...form, weeklyGoalHours: Number(form.weeklyGoalHours) });
      updateUser({ name: data.name });
      onSaved(data);
      toast('Profile saved');
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Edit profile"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" form="profile-form" className="btn-primary" disabled={busy}>Save profile</button>
        </>
      }
    >
      <form id="profile-form" onSubmit={submit} className="space-y-4">
        <div>
          <label className="field-label" htmlFor="p-name">Name</label>
          <input id="p-name" className="input" value={form.name} onChange={set('name')} required minLength={2} />
        </div>
        <div>
          <div className="flex justify-between">
            <label className="field-label" htmlFor="p-bio">About you</label>
            <span className="text-xs text-ink-faint">{form.bio.length}/280</span>
          </div>
          <textarea id="p-bio" className="input min-h-24" maxLength={280} value={form.bio} onChange={set('bio')} placeholder="What are you studying, and what keeps you going?" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="p-uni">University</label>
            <input id="p-uni" className="input" value={form.university} onChange={set('university')} />
          </div>
          <div>
            <label className="field-label" htmlFor="p-major">Major</label>
            <input id="p-major" className="input" value={form.major} onChange={set('major')} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="p-year">Year of study</label>
            <input id="p-year" className="input" value={form.studyYear} onChange={set('studyYear')} placeholder="e.g. 3rd year" />
          </div>
          <div>
            <label className="field-label" htmlFor="p-goal">Weekly study goal (hours)</label>
            <input id="p-goal" type="number" min={1} max={80} step={0.5} className="input" value={form.weeklyGoalHours} onChange={set('weeklyGoalHours')} required />
          </div>
        </div>
        {error && <p className="rounded-md bg-alert-soft px-3 py-2 text-sm text-alert">{error}</p>}
      </form>
    </Modal>
  );
}
