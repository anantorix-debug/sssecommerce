import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { inr, longDate } from '@/lib/format';
import type { OrderStatus } from '@/lib/types';
import { MiniProgress, StatusBadge } from './OrderParts';

export interface OrderRow {
  orderNumber: string;
  status: OrderStatus;
  statusLabel: string;
  placedAt: string;
  total: number;
  paymentMethod: string;
  itemCount: number;
  items: { name: string; image: string | null; quantity: number }[];
}

/** One order: what was bought first, because nobody remembers an order number. */
export function OrderCard({ order }: { order: OrderRow }) {
  const more = order.itemCount - 1;
  return (
    <Link href={`/account/orders/${order.orderNumber}`} className="group grid grid-cols-[72px_minmax(0,1fr)] gap-4 rounded-[1.25rem] border border-line bg-surface p-3 transition-colors hover:border-ink sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:p-4">
      <span className="relative aspect-square self-start overflow-hidden rounded-xl bg-paper-2">
        {order.items[0]?.image && <Image src={order.items[0].image} alt="" fill sizes="88px" className="object-cover" />}
        {more > 0 && <span className="absolute bottom-1 right-1 rounded-full bg-ink/80 px-2 py-0.5 text-[0.7rem] font-semibold text-paper">+{more}</span>}
      </span>
      <span className="grid min-w-0 gap-1">
        <span className="font-medium leading-snug group-hover:text-accent">
          {order.items[0]?.name ?? order.orderNumber}
          {more > 0 && <span className="text-ink-soft"> and {more} more</span>}
        </span>
        <span className="text-[0.84rem] text-muted">
          {longDate(order.placedAt)} · <span className="tabular">{inr(order.total)}</span>
        </span>
        <span className="text-[0.78rem] text-muted">{order.orderNumber}</span>
        <MiniProgress status={order.status} />
      </span>
      <span className="col-span-2 flex items-center justify-between gap-3 border-t border-line pt-3 sm:col-span-1 sm:border-0 sm:pt-0">
        <StatusBadge status={order.status} label={order.statusLabel} />
        <ArrowRight aria-hidden className="h-4 w-4 text-muted transition-transform group-hover:translate-x-1 group-hover:text-ink" />
      </span>
    </Link>
  );
}
