'use client';

import { Eye, EyeOff, Loader2, Lock, Mail, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import Logo from './Logo';

const SLIDES = [
  {
    src: '/auth/auth-1.jpg',
    title: 'Plan the week around your real deadlines.',
    caption: 'Add courses, due dates and how long each task takes. The planner turns them into study blocks that fit your free hours.',
  },
  {
    src: '/auth/auth-2.jpg',
    title: 'Fell behind? Your plan reroutes with you.',
    caption: 'Miss a session or finish early and you get a recalculated plan. Nothing changes until you approve it.',
  },
  {
    src: '/auth/auth-3.jpg',
    title: 'See the whole semester at a glance.',
    caption: 'Daily and weekly views, progress on every task, and a warning when the workload stops fitting your time.',
  },
];

function strength(pw: string) {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  return score;
}

const STRENGTH_LABEL = ['Too short', 'Weak', 'Okay', 'Good', 'Strong'];
const STRENGTH_COLOR = ['var(--color-line)', 'var(--color-alert)', '#e67700', 'var(--color-marker)', 'var(--color-done)'];

function Field({
  id,
  label,
  icon: Icon,
  children,
}: {
  id: string;
  label: string;
  icon: typeof Mail;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-faint" />
        {children}
      </div>
    </div>
  );
}

function PhotoPanel() {
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState<number[]>([]);

  useEffect(() => {
    let active = true;
    SLIDES.forEach((s, i) => {
      const img = new Image();
      img.onload = () => active && setLoaded((prev) => (prev.includes(i) ? prev : [...prev, i].sort()));
      img.src = s.src;
    });
    return () => {
      active = false;
    };
  }, []);

  const order = loaded.length ? loaded : SLIDES.map((_, i) => i);

  useEffect(() => {
    if (order.length < 2) return;
    const t = setInterval(() => {
      setIndex((i) => order[(order.indexOf(i) + 1) % order.length] ?? order[0]);
    }, 7000);
    return () => clearInterval(t);
  }, [order.join()]);

  const current = order.includes(index) ? index : order[0];
  const available = loaded;

  const slide = SLIDES[current];

  return (
    <section className="relative hidden overflow-hidden bg-ink lg:block">
      {available.length === 0 && (
        <svg viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
          <defs>
            <pattern id="auth-grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M28 0H0V28" fill="none" stroke="rgba(255,255,255,0.06)" />
            </pattern>
          </defs>
          <rect width="600" height="800" fill="url(#auth-grid)" />
          <path d="M40 620 C 160 620, 170 360, 300 360 S 420 520, 520 470" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="3" strokeDasharray="10 10" />
          <path d="M300 360 C 380 360, 420 300, 480 280 S 560 250, 620 230" fill="none" stroke="#f6d743" strokeWidth="5" strokeLinecap="round" />
          <circle cx="40" cy="620" r="9" fill="#fff" />
          <circle cx="300" cy="360" r="9" fill="#f6d743" />
        </svg>
      )}
      {available.map((i) => (
        <img
          key={SLIDES[i].src}
          src={SLIDES[i].src}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1400ms] ${i === current ? 'opacity-100' : 'opacity-0'}`}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0f1530]/90 via-[#0f1530]/25 to-[#0f1530]/40" />

      <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
        <Link href="/" className="flex items-center gap-3 font-display text-lg font-bold text-white">
          <Logo size={36} /> Smart Study Planner
        </Link>
        <div className="max-w-lg">
          <h1 key={slide.title} className="text-4xl font-extrabold leading-[1.08] text-white xl:text-5xl">
            {slide.title}
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-white/75">{slide.caption}</p>
          <div className="mt-8 flex gap-2" role="tablist" aria-label="Highlights">
            {SLIDES.map((s, i) => (
              <button
                key={s.src}
                role="tab"
                aria-selected={i === current}
                aria-label={s.title}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all ${i === current ? 'w-10 bg-marker' : 'w-5 bg-white/35 hover:bg-white/60'}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const setAuth = useAuth((s) => s.setAuth);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isRegister = mode === 'register';
  const score = strength(password);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const body = isRegister ? { name, email, password } : { email, password };
      const { data } = await api.post(`/auth/${mode}`, body);
      setAuth(data.accessToken, data.user);
      router.replace(isRegister ? '/courses' : '/dashboard');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <PhotoPanel />

      <section className="flex flex-col px-6 py-8 sm:px-10">
        <div className="flex items-center gap-2.5 font-display text-lg font-bold lg:hidden">
          <Logo size={32} light /> Smart Study Planner
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <div className="grid grid-cols-2 rounded-lg border border-line bg-card p-1 text-sm font-semibold">
            <Link
              href="/login"
              replace
              className={`rounded-md py-2 text-center transition-colors ${!isRegister ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'}`}
            >
              Log in
            </Link>
            <Link
              href="/register"
              replace
              className={`rounded-md py-2 text-center transition-colors ${isRegister ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'}`}
            >
              Create account
            </Link>
          </div>

          <h2 className="mt-10 text-[34px] font-extrabold leading-tight">{isRegister ? 'Start planning smarter' : 'Welcome back'}</h2>
          <p className="mt-2 text-ink-soft">
            {isRegister
              ? 'Create an account, add your courses, and get your first study plan in a few minutes.'
              : 'Log in to see today’s study blocks and what changed in your plan.'}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4" noValidate={false}>
            {isRegister && (
              <Field id="name" label="Full name" icon={User}>
                <input id="name" className="input py-2.5 pl-10" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoComplete="name" placeholder="Iliyas Sabyrzhan" />
              </Field>
            )}
            <Field id="email" label="Email" icon={Mail}>
              <input id="email" type="email" className="input py-2.5 pl-10" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@university.edu" />
            </Field>
            <div>
              <Field id="password" label="Password" icon={Lock}>
                <input
                  id="password"
                  type={show ? 'text' : 'password'}
                  className="input py-2.5 pl-10 pr-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? 'At least 6 characters' : 'Your password'}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-faint hover:text-ink"
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                </button>
              </Field>
              {isRegister && password.length > 0 && (
                <div className="mt-2 flex items-center gap-3" aria-live="polite">
                  <div className="grid flex-1 grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((n) => (
                      <span key={n} className="h-1 rounded-full transition-colors" style={{ background: n <= score ? STRENGTH_COLOR[score] : 'var(--color-line)' }} />
                    ))}
                  </div>
                  <span className="w-16 text-right text-xs font-semibold text-ink-soft">{STRENGTH_LABEL[score]}</span>
                </div>
              )}
            </div>

            {error && <p className="rounded-md border border-alert/20 bg-alert-soft px-3 py-2.5 text-sm text-alert">{error}</p>}

            <button type="submit" className="btn-primary w-full py-3 text-[15px]" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? (isRegister ? 'Creating account' : 'Logging in') : isRegister ? 'Create account' : 'Log in'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-ink-soft">
            {isRegister ? 'Already have an account? ' : 'New to Smart Study Planner? '}
            <Link href={isRegister ? '/login' : '/register'} replace className="font-semibold text-ink underline decoration-marker decoration-2 underline-offset-4">
              {isRegister ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </div>

        <p className="text-center text-xs text-ink-faint">Smart Study Planner, capstone project 2026</p>
      </section>
    </main>
  );
}
