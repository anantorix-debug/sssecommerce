'use client';

import clsx from 'clsx';
import { Package } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { OrderCard, type OrderRow } from '@/components/order/OrderCard';
import { LoadError } from '@/components/order/OrderParts';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { call } from '@/lib/client';

const FILTERS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'active', label: 'In progress', match: (s: string) => !['DELIVERED', 'CANCELLED', 'EXPIRED'].includes(s) },
  { key: 'delivered', label: 'Delivered', match: (s: string) => s === 'DELIVERED' },
  { key: 'cancelled', label: 'Cancelled', match: (s: string) => s === 'CANCELLED' || s === 'EXPIRED' },
];
const PAGE = 10;

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('all');
  const [shown, setShown] = useState(PAGE);
  const load = useCallback(() => {
    setFailed(false);
    call<OrderRow[]>('/me/orders').then(setOrders).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const list = orders?.filter((o) => FILTERS.find((f) => f.key === filter)!.match(o.status)) ?? [];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <h1 className="display-lg">Orders</h1>
      {failed && <LoadError what="your orders" onRetry={load} />}
      {!orders && !failed && (
        <div className="grid gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 rounded-[1.25rem]" />
          ))}
        </div>
      )}
      {orders?.length === 0 && <EmptyState icon={<Package className="h-6 w-6" strokeWidth={1.4} />} title="No orders yet" body="When you place an order it will appear here, with its delivery slot and invoice." action={<ButtonLink href="/shop">Shop all furniture</ButtonLink>} />}
      {orders && orders.length > 0 && (
        <>
          <div role="group" aria-label="Show orders" className="no-scrollbar flex gap-2 overflow-x-auto">
            {FILTERS.map((f) => {
              const n = orders.filter((o) => f.match(o.status)).length;
              if (!n && f.key !== 'all') return null;
              return (
                <button
                  key={f.key}
                  aria-pressed={filter === f.key}
                  onClick={() => {
                    setFilter(f.key);
                    setShown(PAGE);
                  }}
                  className={clsx('h-10 shrink-0 rounded-full border px-4 text-[0.88rem] transition-colors', filter === f.key ? 'border-ink bg-ink text-paper' : 'border-line-strong hover:border-ink')}
                >
                  {f.label} <span className="tabular opacity-70">{n}</span>
                </button>
              );
            })}
          </div>
          <div className="grid gap-3">
            {list.slice(0, shown).map((o) => (
              <OrderCard key={o.orderNumber} order={o} />
            ))}
          </div>
          {list.length > shown && (
            <Button variant="secondary" className="justify-self-center" onClick={() => setShown(shown + PAGE)}>
              Show older orders
            </Button>
          )}
        </>
      )}
    </div>
  );
}
