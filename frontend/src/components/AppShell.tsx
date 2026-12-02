'use client';

import { CalendarDays, CircleUser, Clock, LayoutDashboard, Library, ListTodo, LogOut, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/store/auth';
import Avatar from './Avatar';
import Logo from './Logo';
import ProposalBanner from './ProposalBanner';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/planner', label: 'Weekly planner', icon: CalendarDays },
  { href: '/tasks', label: 'Tasks', icon: ListTodo },
  { href: '/courses', label: 'Courses', icon: Library },
  { href: '/availability', label: 'Study hours', icon: Clock },
  { href: '/profile', label: 'Profile', icon: CircleUser },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { token, user, logout, updateUser } = useAuth();
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (useAuth.persist.hasHydrated()) setHydrated(true);
    return useAuth.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (hydrated && !token) router.replace('/login');
  }, [hydrated, token, router]);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (hydrated && token) {
      api.get('/auth/me').then(({ data }) => updateUser(data)).catch(() => undefined);
    }
  }, [hydrated, token, updateUser]);

  if (!hydrated || !token) return null;

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`relative flex items-center gap-3 rounded-md px-3 py-2 text-[15px] font-semibold transition-colors ${
              active ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            {active && <span className="absolute -left-5 top-1.5 bottom-1.5 w-1 rounded-r bg-marker" />}
            <Icon className={`h-[18px] w-[18px] ${active ? 'text-marker' : ''}`} />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t border-white/10 pt-4">
      <Link href="/profile" className="-mx-2 flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-white/5">
        <Avatar name={user?.name ?? '?'} src={user?.avatarUrl} size={36} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-white">{user?.name}</span>
          <span className="block truncate text-xs text-white/50">{user?.email}</span>
        </span>
      </Link>
      <button
        onClick={() => {
          logout();
          router.replace('/login');
        }}
        className="mt-3 flex items-center gap-2 text-sm font-semibold text-white/55 hover:text-white"
      >
        <LogOut className="h-4 w-4" /> Log out
      </button>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col justify-between bg-ink p-5 lg:flex">
        <div>
          <Link href="/dashboard" className="mb-8 flex items-center gap-2.5 font-display text-lg font-bold leading-tight text-white">
            <Logo />
            <span>
              Smart Study
              <br />
              Planner
            </span>
          </Link>
          {nav}
        </div>
        {footer}
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-ink px-4 py-3 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2 font-display font-bold text-white">
          <Logo size={26} /> Smart Study Planner
        </Link>
        <button onClick={() => setOpen(!open)} className="text-white" aria-label="Toggle menu">
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </header>
      {open && (
        <div className="fixed inset-x-0 top-[52px] z-30 space-y-4 bg-ink p-4 lg:hidden">
          {nav}
          {footer}
        </div>
      )}

      <main className="min-w-0 px-4 py-6 sm:px-8 lg:py-10">
        <ProposalBanner />
        {children}
      </main>
    </div>
  );
}
