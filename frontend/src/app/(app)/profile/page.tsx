'use client';

import { format } from 'date-fns';
import { Camera, Flame, GraduationCap, ImagePlus, Loader2, Pencil, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from '@/components/Avatar';
import BadgeGrid from '@/components/profile/BadgeGrid';
import EditProfileModal from '@/components/profile/EditProfileModal';
import GoalRing from '@/components/profile/GoalRing';
import PasswordForm from '@/components/profile/PasswordForm';
import StudyMap from '@/components/profile/StudyMap';
import { api, errorMessage, mediaSrc } from '@/lib/api';
import { hours } from '@/lib/format';
import { prepareAvatar, prepareCover } from '@/lib/image';
import type { Profile } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { usePlanner } from '@/store/planner';
import { useToast } from '@/store/toast';

function DefaultCover() {
  return (
    <svg className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 1200 260" aria-hidden>
      <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="1200" height="260" fill="#1b2340" />
      <rect width="1200" height="260" fill="url(#grid)" />
      <path d="M-20 210 C 180 210, 230 90, 420 90 S 640 190, 780 150" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="3" strokeDasharray="10 10" />
      <path d="M420 90 C 560 90, 640 60, 800 58 S 1060 80, 1220 50" fill="none" stroke="#f6d743" strokeWidth="5" strokeLinecap="round" />
      <circle cx="420" cy="90" r="8" fill="#f6d743" />
      <circle cx="1100" cy="62" r="9" fill="#f6d743" />
    </svg>
  );
}

export default function ProfilePage() {
  const updateUser = useAuth((s) => s.updateUser);
  const version = usePlanner((s) => s.version);
  const toast = useToast((s) => s.push);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState<'avatar' | 'cover' | null>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Profile>('/profile');
      setProfile(data);
      updateUser({ name: data.name, avatarUrl: data.avatarUrl });
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [updateUser]);

  useEffect(() => {
    load();
  }, [load, version]);

  async function upload(kind: 'avatar' | 'cover', file?: File) {
    if (!file) return;
    setUploading(kind);
    try {
      const blob = kind === 'avatar' ? await prepareAvatar(file) : await prepareCover(file);
      const form = new FormData();
      form.append('file', blob, `${kind}.jpg`);
      const { data } = await api.post<Profile>(`/profile/${kind}`, form);
      setProfile(data);
      updateUser({ avatarUrl: data.avatarUrl });
      toast(kind === 'avatar' ? 'Profile photo updated' : 'Cover photo updated');
    } catch (err) {
      toast(err instanceof Error && !('isAxiosError' in err) ? err.message : errorMessage(err), 'error');
    } finally {
      setUploading(null);
      if (avatarInput.current) avatarInput.current.value = '';
      if (coverInput.current) coverInput.current.value = '';
    }
  }

  async function removeMedia(kind: 'avatar' | 'cover') {
    try {
      const { data } = await api.delete<Profile>(`/profile/${kind}`);
      setProfile(data);
      updateUser({ avatarUrl: data.avatarUrl });
      toast(kind === 'avatar' ? 'Profile photo removed' : 'Cover photo removed', 'info');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  if (error) return <p className="rounded-md bg-alert-soft px-4 py-3 text-alert">{error}</p>;
  if (!profile) {
    return (
      <div className="mx-auto max-w-5xl animate-pulse">
        <div className="h-56 rounded-xl bg-line/60" />
        <div className="-mt-12 ml-6 h-28 w-28 rounded-full border-4 border-paper bg-line" />
      </div>
    );
  }

  const { stats } = profile;
  const meta = [profile.university, profile.major, profile.studyYear].filter(Boolean).join(', ');
  const coverUrl = mediaSrc(profile.coverUrl);

  return (
    <div className="mx-auto max-w-5xl">
      <section className="relative h-48 overflow-hidden rounded-xl sm:h-60">
        {coverUrl ? <img src={coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <DefaultCover />}
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 to-transparent" />
        <div className="absolute right-3 top-3 flex gap-2">
          {coverUrl && (
            <button onClick={() => removeMedia('cover')} className="btn bg-black/40 px-2.5 text-white backdrop-blur hover:bg-black/55" aria-label="Remove cover photo">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button onClick={() => coverInput.current?.click()} className="btn bg-black/40 text-white backdrop-blur hover:bg-black/55" disabled={uploading === 'cover'}>
            {uploading === 'cover' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            {coverUrl ? 'Change cover' : 'Add cover photo'}
          </button>
        </div>
        <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => upload('cover', e.target.files?.[0])} />
      </section>

      <section className="relative px-2 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-5">
            <div className="group relative -mt-14 w-fit">
              <Avatar name={profile.name} src={profile.avatarUrl} size={120} className="border-4 border-paper text-4xl shadow-sm" />
              <button
                onClick={() => avatarInput.current?.click()}
                className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-paper bg-ink text-white hover:bg-ink-soft"
                aria-label="Change profile photo"
                disabled={uploading === 'avatar'}
              >
                {uploading === 'avatar' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              </button>
              <input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => upload('avatar', e.target.files?.[0])} />
            </div>
            <div className="pb-1">
              <h1 className="text-3xl font-extrabold">{profile.name}</h1>
              {meta && (
                <p className="mt-0.5 flex items-center gap-1.5 text-ink-soft">
                  <GraduationCap className="h-4 w-4" /> {meta}
                </p>
              )}
            </div>
          </div>
          <div className="flex gap-2 pb-1">
            {profile.avatarUrl && (
              <button className="btn-ghost" onClick={() => removeMedia('avatar')}>Remove photo</button>
            )}
            <button className="btn-primary" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit profile
            </button>
          </div>
        </div>

        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
          {profile.bio || <span className="text-ink-faint">Add a short line about yourself so your profile feels like yours.</span>}
        </p>
        <p className="mt-2 text-sm text-ink-faint">Planning with Smart Study Planner since {format(new Date(profile.createdAt), 'MMMM yyyy')}</p>
      </section>

      <section className="panel mt-8 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        {[
          { value: hours(stats.totalHours), label: 'Studied in total' },
          { value: stats.sessions, label: 'Completed sessions' },
          { value: `${stats.currentStreak} ${stats.currentStreak === 1 ? 'day' : 'days'}`, label: `Streak, best ${stats.longestStreak}`, streak: true },
          { value: stats.completionRate === null ? 'None yet' : `${stats.completionRate}%`, label: 'Blocks followed through' },
        ].map((s) => (
          <div key={s.label} className="px-5 py-4">
            <p className="flex items-center gap-1.5 font-display text-2xl font-bold">
              {s.streak && stats.currentStreak > 0 && <Flame className="h-5 w-5 text-[#e67700]" />}
              {s.value}
            </p>
            <p className="text-sm text-ink-soft">{s.label}</p>
          </div>
        ))}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="panel p-5">
          <h2 className="text-xl font-bold">Study map</h2>
          <p className="mb-4 mt-1 text-sm text-ink-soft">Every square is a day. The darker it is, the longer you studied.</p>
          <StudyMap days={stats.heatmap} />
        </section>
        <section className="panel p-5">
          <h2 className="text-xl font-bold">This week</h2>
          <p className="mb-4 mt-1 text-sm text-ink-soft">Completed study blocks against your weekly goal.</p>
          <GoalRing done={stats.thisWeekHours} goal={stats.weeklyGoalHours} />
        </section>
      </div>

      <section className="panel mt-6 p-5">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl font-bold">Achievements</h2>
          <p className="text-sm text-ink-soft">
            {stats.badges.filter((b) => b.earned).length} of {stats.badges.length} earned
          </p>
        </div>
        <BadgeGrid badges={stats.badges} />
      </section>

      <section className="panel mt-6 p-5">
        <h2 className="text-xl font-bold">Account</h2>
        <p className="mt-1 text-sm text-ink-soft">
          You log in with <span className="font-semibold text-ink">{profile.email}</span>
        </p>
        <div className="mt-5">
          <PasswordForm />
        </div>
      </section>

      {editing && <EditProfileModal profile={profile} onClose={() => setEditing(false)} onSaved={setProfile} />}
    </div>
  );
}
