'use client';

import clsx from 'clsx';
import { LayoutGrid, LogOut, MapPin, Package, RotateCcw, UserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useSession } from '@/components/providers';
import { Skeleton } from '@/components/ui/misc';

const NAV = [
  { href: '/account', label: 'Overview', icon: LayoutGrid, exact: true },
  { href: '/account/orders', label: 'Orders', icon: Package },
  { href: '/account/returns', label: 'Returns', icon: RotateCcw },
  { href: '/account/addresses', label: 'Addresses', icon: MapPin },
  { href: '/account/profile', label: 'Profile and security', icon: UserRound },
];

export function AccountShell({ children }: { children: React.ReactNode }) {
  const { user, ready, logout } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [ready, user, router, pathname]);

  // On phones the menu is a strip: bring the current page's button into view.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = nav.current;
    const on = el?.querySelector<HTMLElement>('[aria-current=page]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [pathname, ready, user]);

  if (!ready || !user) {
    return (
      <div className="container-x grid gap-6 py-12">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="container-x grid grid-cols-[minmax(0,1fr)] gap-7 py-7 lg:grid-cols-12 lg:gap-10 lg:py-12">
      <aside className="min-w-0 lg:sticky lg:top-[calc(var(--header-end)+1.5rem)] lg:col-span-3 lg:self-start lg:transition-[top] lg:duration-500">
        <div className="flex items-center gap-3.5">
          <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent font-[family-name:var(--font-display)] text-xl text-white">{Array.from(user.name?.trim() || user.email)[0].toUpperCase()}</span>
          <div className="min-w-0">
            <p className="truncate font-medium">{user.name ?? 'Your account'}</p>
            <p className="truncate text-[0.82rem] text-muted">{user.email}</p>
          </div>
        </div>
        <nav ref={nav} aria-label="Account" className="no-scrollbar -mx-[clamp(1rem,4vw,3rem)] mt-5 flex gap-2 overflow-x-auto px-[clamp(1rem,4vw,3rem)] lg:mx-0 lg:grid lg:gap-1 lg:px-0">
          {NAV.map((n) => {
            const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? 'page' : undefined}
                className={clsx('flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-[0.9rem] transition-colors lg:rounded-xl', active ? 'bg-ink text-paper' : 'text-ink-soft hover:bg-ink/[0.05] hover:text-ink')}
              >
                <n.icon className="h-4 w-4" strokeWidth={1.6} /> {n.label}
              </Link>
            );
          })}
          <button
            onClick={async () => {
              await logout();
              router.replace('/');
            }}
            className="flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-left text-[0.9rem] text-ink-soft hover:bg-ink/[0.05] hover:text-ink lg:rounded-xl"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.6} /> Sign out
          </button>
        </nav>
      </aside>
      <div className="min-w-0 lg:col-span-9">{children}</div>
    </div>
  );
}
