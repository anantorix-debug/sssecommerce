'use client';

import { ArrowRight, Heart, MapPin, Package } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { OrderCard, type OrderRow } from '@/components/order/OrderCard';
import { LoadError } from '@/components/order/OrderParts';
import { useSaved, useSession, useSettings } from '@/components/providers';
import { ButtonLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/misc';
import { call } from '@/lib/client';

export default function AccountOverview() {
  const { user } = useSession();
  const { wishlist } = useSaved();
  const settings = useSettings();
  const [me, setMe] = useState<{ counts: { orders: number; wishlist: number; addresses: number } } | null>(null);
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    call<{ counts: { orders: number; wishlist: number; addresses: number } }>('/me').then(setMe).catch(() => undefined);
    call<OrderRow[]>('/me/orders').then(setOrders).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const first = user?.name?.split(' ')[0];
  const active = orders?.filter((o) => !['DELIVERED', 'CANCELLED', 'EXPIRED'].includes(o.status)).slice(0, 3) ?? [];
  const recent = orders?.filter((o) => !active.includes(o)).slice(0, active.length ? 2 : 3) ?? [];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-9">
      <h1 className="display-lg">{first ? `Hello, ${first}` : 'Hello'}</h1>
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Stat href="/account/orders" icon={<Package className="h-5 w-5" strokeWidth={1.6} />} label="Orders" value={me?.counts.orders} />
        <Stat href="/wishlist" icon={<Heart className="h-5 w-5" strokeWidth={1.6} />} label="Wishlist" value={me ? wishlist.size : undefined} />
        <Stat href="/account/addresses" icon={<MapPin className="h-5 w-5" strokeWidth={1.6} />} label="Addresses" value={me?.counts.addresses} />
      </div>
      {failed && <LoadError what="your orders" onRetry={load} />}
      {!orders && !failed && <Skeleton className="h-36 rounded-[1.25rem]" />}
      {orders?.length === 0 && (
        <div className="grid justify-items-start gap-4 rounded-[1.25rem] border border-line bg-surface p-6">
          <p className="text-ink-soft">You haven’t ordered anything yet.</p>
          <ButtonLink href="/rooms">Start with a room</ButtonLink>
        </div>
      )}
      {active.length > 0 && <Orders title="On the way" rows={active} />}
      {recent.length > 0 && (
        <Orders
          title="Recent orders"
          rows={recent}
          action={
            <Link href="/account/orders" className="link-underline text-[0.9rem] font-medium">
              All orders
            </Link>
          }
        />
      )}
      <p className="text-[0.9rem] text-ink-soft">
        Need a hand with an order? Call{' '}
        <a href={`tel:${settings.store.phone.replace(/[^\d+]/g, '')}`} className="font-medium text-accent hover:underline">
          {settings.store.phone}
        </a>{' '}
        or{' '}
        <Link href="/contact" className="font-medium text-accent hover:underline">
          send us a message
        </Link>
        .
      </p>
    </div>
  );
}

function Orders({ title, rows, action }: { title: string; rows: OrderRow[]; action?: React.ReactNode }) {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="display-sm">{title}</h2>
        {action}
      </div>
      {rows.map((o) => (
        <OrderCard key={o.orderNumber} order={o} />
      ))}
    </section>
  );
}

function Stat({ href, icon, label, value }: { href: string; icon: React.ReactNode; label: string; value?: number }) {
  return (
    <Link href={href} className="group grid min-w-0 gap-2 rounded-[1.25rem] border border-line bg-surface p-3.5 transition-colors hover:border-ink sm:gap-3 sm:p-5">
      <span className="flex items-center justify-between text-accent">
        {icon}
        <ArrowRight aria-hidden className="hidden h-4 w-4 text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink sm:block" />
      </span>
      <span>
        <span className="block font-[family-name:var(--font-display)] text-[1.7rem] leading-tight tabular sm:text-3xl">{value ?? '–'}</span>
        <span className="block truncate text-[0.82rem] text-ink-soft sm:text-[0.88rem]">{label}</span>
      </span>
    </Link>
  );
}
