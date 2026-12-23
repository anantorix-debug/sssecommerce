import clsx from 'clsx';
import { Check, Download } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { dateTime, inr, longDate } from '@/lib/format';
import type { OrderDetail, OrderStatus } from '@/lib/types';

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'PROCESSING', label: 'Being prepared' },
  { key: 'SHIPPED', label: 'Out for delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
];
const RANK: Record<OrderStatus, number> = { PENDING_PAYMENT: 0, PENDING_CONFIRMATION: 0, CONFIRMED: 1, PROCESSING: 2, SHIPPED: 3, DELIVERED: 4, CANCELLED: -1, EXPIRED: -1 };

export function StatusBadge({ status, label }: { status: OrderStatus | string; label: string }) {
  const tone =
    status === 'DELIVERED' ? 'bg-success/10 text-success'
    : status === 'CANCELLED' || status === 'EXPIRED' ? 'bg-danger/10 text-danger'
    : status === 'PENDING_PAYMENT' || status === 'PENDING_CONFIRMATION' ? 'bg-warning/10 text-warning'
    : 'bg-accent-soft text-accent-strong';
  return <span className={clsx('inline-flex rounded-full px-3 py-1 text-[0.75rem] font-semibold', tone)}>{label}</span>;
}

/** Four thin bars for lists; nothing for orders that are finished or stopped. */
export function MiniProgress({ status }: { status: OrderStatus }) {
  const rank = RANK[status];
  if (rank < 0 || rank === 4) return null;
  return (
    <span aria-hidden className="mt-1.5 grid max-w-[15rem] grid-cols-4 gap-1">
      {STEPS.map((s, i) => (
        <span key={s.key} className={clsx('h-1 rounded-full', rank >= i + 1 ? 'bg-accent' : 'bg-line')} />
      ))}
    </span>
  );
}

/** Stages side by side on larger screens, top to bottom on phones. */
export function Stepper({ steps, label }: { steps: { key: string; label: string; at?: string; done: boolean }[]; label: string }) {
  const current = steps.filter((s) => s.done).length - 1;
  return (
    <ol aria-label={label} className="grid sm:auto-cols-fr sm:grid-flow-col">
      {steps.map((s, i) => (
        <li key={s.key} aria-current={i === current ? 'step' : undefined} className="relative flex gap-4 pb-5 last:pb-0 sm:grid sm:content-start sm:gap-3 sm:pb-0 sm:pr-3">
          {i < steps.length - 1 && <span aria-hidden className={clsx('absolute bottom-0 left-[13px] top-7 w-0.5 sm:bottom-auto sm:left-7 sm:right-0 sm:top-[13px] sm:h-0.5 sm:w-auto', steps[i + 1].done ? 'bg-accent' : 'bg-line')} />}
          <span className={clsx('relative grid h-7 w-7 shrink-0 place-items-center rounded-full', s.done ? 'bg-accent text-white' : 'border-2 border-line bg-surface')}>{s.done && <Check aria-hidden className="h-4 w-4" strokeWidth={2.4} />}</span>
          <span className="grid content-start pt-0.5 sm:pt-0">
            <span className={clsx('text-[0.88rem]', s.done ? 'font-medium' : 'text-muted')}>
              {s.label}
              <span className="sr-only">{s.done ? ', done' : ', not yet'}</span>
            </span>
            {s.at && <span className="text-[0.76rem] text-muted">{dateTime(s.at)}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function deliverySteps(status: string, timeline: { status: string; at: string }[]) {
  const rank = RANK[status as OrderStatus] ?? 0;
  return STEPS.map((s, i) => ({ ...s, done: rank >= i + 1, at: rank >= i + 1 ? timeline.find((t) => t.status === s.key)?.at : undefined }));
}

export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-[1.25rem] border border-danger/25 bg-danger/[0.04] p-5 text-[0.92rem]">
      <p>We couldn’t load {what}. Check your connection and try again.</p>
      <button onClick={onRetry} className="h-10 rounded-full border border-line-strong bg-surface px-5 text-[0.88rem] font-medium hover:border-ink">
        Try again
      </button>
    </div>
  );
}

/** Where the order is now, and what happens next. */
export function OrderProgress({ order }: { order: OrderDetail }) {
  const rank = RANK[order.status];
  if (rank < 0) {
    return (
      <div className="rounded-[1.25rem] border border-danger/20 bg-danger/[0.04] p-5 text-[0.92rem]">
        <p className="font-medium text-danger">{order.statusLabel}</p>
        {order.cancelReason && <p className="mt-1 text-ink-soft">Reason: {order.cancelReason}</p>}
        {order.refunds.length > 0 && <p className="mt-1 text-ink-soft">Refund of {inr(order.refunds[0].amount)}: {order.refunds[0].status.toLowerCase()}.</p>}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 rounded-[1.25rem] border border-line bg-surface p-5 sm:p-6">
      <Stepper label="Order progress" steps={deliverySteps(order.status, order.timeline)} />
      {order.status === 'PENDING_CONFIRMATION' && (
        <p className="rounded-xl bg-warning/[0.07] px-4 py-3 text-[0.88rem] text-warning">
          We’ll call {order.phone} within one working day to confirm this cash-on-delivery order.
        </p>
      )}
      {order.deliverySlot && (
        <p className="text-[0.9rem] text-ink-soft">
          {order.status === 'DELIVERED' ? 'Delivery slot: ' : 'Delivery booked for '}
          <span className="font-medium text-ink">{longDate(order.deliverySlot.date)}, {order.deliverySlot.window}</span>
          {order.installation ? ' · installation on the same visit' : ''}
        </p>
      )}
      {order.trackingNote && <p className="text-[0.9rem] text-ink-soft">{order.trackingNote}</p>}
    </div>
  );
}

export function OrderItems({ order, actions }: { order: OrderDetail; actions?: (item: OrderDetail['items'][number]) => React.ReactNode }) {
  return (
    <ul className="divide-y divide-line">
      {order.items.map((i) => (
        <li key={i.id} className="flex gap-4 py-4">
          <Link href={`/products/${i.productSlug}`} tabIndex={-1} aria-hidden="true" className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-paper-2">
            {i.image && <Image src={i.image} alt="" fill sizes="80px" className="object-cover" />}
          </Link>
          <div className="grid min-w-0 flex-1 content-start gap-1 text-[0.9rem]">
            <Link href={`/products/${i.productSlug}`} className="font-medium hover:text-accent">
              {i.productName}
            </Link>
            <p className="text-muted">
              {i.variantTitle} · Qty {i.quantity}
            </p>
            {i.installationIncluded && <p className="text-[0.82rem] text-ink-soft">Installation included</p>}
            {actions && <div className="mt-1 flex flex-wrap gap-3">{actions(i)}</div>}
          </div>
          <p className="tabular">{inr(i.lineTotal)}</p>
        </li>
      ))}
    </ul>
  );
}

export function OrderTotals({ order }: { order: OrderDetail }) {
  const t = order.totals;
  return (
    <div className="grid gap-2 text-[0.9rem]">
    <dl className="grid gap-2">
      <div className="flex justify-between"><dt className="text-ink-soft">Subtotal</dt><dd className="tabular">{inr(t.subtotal)}</dd></div>
      {t.discount > 0 && <div className="flex justify-between text-success"><dt>Coupon {t.couponCode}</dt><dd className="tabular">−{inr(t.discount)}</dd></div>}
      <div className="flex justify-between"><dt className="text-ink-soft">Delivery</dt><dd className="tabular">{t.delivery ? inr(t.delivery) : 'Free'}</dd></div>
      <div className="flex justify-between border-t border-line pt-3 font-medium"><dt>Total</dt><dd className="tabular">{inr(t.total)}</dd></div>
    </dl>
      <p className="text-[0.78rem] text-muted">Includes {inr(t.taxIncluded)} GST · {order.paymentMethod === 'COD' ? 'Cash on delivery' : order.payment?.status === 'CAPTURED' ? 'Paid online' : 'Online payment'}</p>
    </div>
  );
}

export function OrderAddress({ order }: { order: OrderDetail }) {
  const a = order.shippingAddress;
  return (
    <address className="not-italic text-[0.9rem] leading-relaxed text-ink-soft">
      <span className="font-medium text-ink">{a.name}</span>
      <br />
      {a.line1}
      {a.line2 ? `, ${a.line2}` : ''}
      {a.landmark ? `, near ${a.landmark}` : ''}
      <br />
      {a.city}, {a.state} {a.pincode}
      <br />
      {a.phone}
    </address>
  );
}

export function InvoiceLink({ order, token }: { order: OrderDetail; token?: string }) {
  if (!order.invoice) return null;
  return (
    <a href={`/api/store/orders/${order.orderNumber}/invoice${token ? `?t=${token}` : ''}`} className="inline-flex items-center gap-2 text-[0.88rem] font-medium text-accent hover:underline">
      <Download className="h-4 w-4" /> GST invoice {order.invoice.number}
    </a>
  );
}
