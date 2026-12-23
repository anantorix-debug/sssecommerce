'use client';

import clsx from 'clsx';
import { Check, Minus, Plus, Tag, Truck, X } from 'lucide-react';
import { useState } from 'react';
import { inr } from '@/lib/format';
import type { Cart, CartLine } from '@/lib/types';
import { useCart } from '../providers';
import { Button } from '../ui/Button';

/** How close the cart is to free delivery. */
export function FreeDelivery({ cart, className }: { cart: Cart; className?: string }) {
  const s = cart.summary;
  if (s.freeDeliveryAbove <= 0) return null;
  const spent = s.subtotal - s.discount;
  const left = Math.max(0, s.freeDeliveryAbove - spent);
  return (
    <div className={clsx('grid gap-2.5 rounded-2xl px-4 py-3.5', left ? 'bg-paper-2' : 'bg-success/[0.08] text-success', className)}>
      <p className="flex items-center gap-2.5 text-[0.88rem]">
        {left ? <Truck aria-hidden className="h-[18px] w-[18px] shrink-0" strokeWidth={1.6} /> : <Check aria-hidden className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />}
        <span>{left ? <>Add <b className="font-semibold tabular">{inr(left)}</b> more for free delivery</> : 'Your order gets free delivery'}</span>
      </p>
      <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-ink/10">
        <div className={clsx('h-full origin-left rounded-full transition-transform duration-700 ease-[var(--ease-out-soft)]', left ? 'bg-accent' : 'bg-success')} style={{ transform: `scaleX(${Math.min(1, spent / s.freeDeliveryAbove)})` }} />
      </div>
    </div>
  );
}

export function Quantity({ item }: { item: CartLine }) {
  const { update, busy } = useCart();
  const max = Math.max(1, item.maxQuantity);
  return (
    <div className="flex items-center rounded-full border border-line-strong">
      <button className="grid h-10 w-10 place-items-center rounded-full hover:bg-ink/[0.06] disabled:opacity-30" disabled={busy || item.quantity <= 1} onClick={() => update(item.id, item.quantity - 1)} aria-label={`Reduce quantity of ${item.name}`}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-6 text-center text-[0.9rem] tabular" aria-live="polite" aria-label={`Quantity ${item.quantity}`}>
        {item.quantity}
      </span>
      <button className="grid h-10 w-10 place-items-center rounded-full hover:bg-ink/[0.06] disabled:opacity-30" disabled={busy || item.quantity >= max} onClick={() => update(item.id, item.quantity + 1)} aria-label={`Increase quantity of ${item.name}`}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function stockNotice(item: CartLine) {
  if (!item.notices.length) return null;
  return item.notices.includes('OUT_OF_STOCK') || item.notices.includes('UNAVAILABLE') ? 'No longer available. Remove it to continue.' : `Only ${item.maxQuantity} available. Reduce the quantity to continue.`;
}

/** Folded away until someone has a code, so it doesn't send people off looking for one. */
export function CouponBox({ cart }: { cart: Cart }) {
  const { applyCoupon, removeCoupon } = useCart();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  if (cart.coupon?.valid) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-accent-soft py-1.5 pl-4 pr-1.5 text-[0.88rem] text-accent-strong">
        <span className="flex items-center gap-2">
          <Tag aria-hidden className="h-4 w-4 shrink-0" /> {cart.coupon.message}
        </span>
        <button type="button" onClick={removeCoupon} aria-label="Remove coupon" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-accent/10">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }
  const apply = async () => {
    if (!code.trim() || applying) return;
    setApplying(true);
    setError(await applyCoupon(code.trim()));
    setApplying(false);
  };
  return (
    <details className="group">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-[0.9rem] font-medium hover:text-accent [&::-webkit-details-marker]:hidden">
        <Tag aria-hidden className="h-4 w-4" strokeWidth={1.7} /> Have a coupon code?
        <Plus aria-hidden className="ml-auto h-4 w-4 transition-transform duration-300 group-open:rotate-45" strokeWidth={1.7} />
      </summary>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-2">
        <div className="flex gap-2">
          <input
            value={code}
            aria-label="Coupon code"
            aria-invalid={error ? true : undefined}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setError(null);
            }}
            // Not a form of its own: in checkout it sits beside the order form.
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void apply();
              }
            }}
            className="h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-paper px-3 uppercase tracking-wider"
          />
          <Button type="button" variant="secondary" size="sm" className="h-11" loading={applying} onClick={apply}>
            Apply
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-[0.82rem] text-danger">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}

/** Price, what is taken off, delivery and total: each line leads to the total by simple sums. */
export function Totals({ cart }: { cart: Cart }) {
  const s = cart.summary;
  const showMrp = s.savings > 0 && s.mrpTotal - s.savings === s.subtotal;
  const known = Boolean(cart.delivery?.serviceable);
  const saved = (showMrp ? s.savings : 0) + s.discount;
  return (
    <dl className="grid gap-2.5 text-[0.92rem]">
      <Row label={`${showMrp ? 'Price at MRP' : 'Subtotal'} (${cart.itemCount} ${cart.itemCount === 1 ? 'item' : 'items'})`} value={inr(showMrp ? s.mrpTotal : s.subtotal)} />
      {showMrp && <Row label="Discount on MRP" value={`−${inr(s.savings)}`} off />}
      {s.discount > 0 && <Row label={`Coupon ${cart.coupon?.code ?? ''}`} value={`−${inr(s.discount)}`} off />}
      <Row label="Delivery and installation" value={known ? (s.delivery === 0 ? 'Free' : inr(s.delivery)) : 'Add pincode'} />
      <div className="mt-1.5 flex items-baseline justify-between border-t border-line pt-4">
        <dt className="font-medium">{known ? 'Total' : 'Total before delivery'}</dt>
        <dd className="text-[1.35rem] font-medium tabular">{inr(s.total)}</dd>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[0.8rem]">
        <dt className="text-muted">Includes {inr(s.taxIncluded)} GST</dt>
        {saved > 0 && <dd className="font-medium text-success">You save {inr(saved)}</dd>}
      </div>
    </dl>
  );
}

function Row({ label, value, off }: { label: string; value: string; off?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-soft">{label}</dt>
      <dd className={clsx('shrink-0 tabular', off && 'text-success')}>{value}</dd>
    </div>
  );
}

/** Where the shopper is: cart, details, done. */
export function Progress({ step }: { step: 1 | 2 }) {
  return (
    <ol aria-label="Checkout progress" className="flex items-center gap-2 text-[0.82rem]">
      {['Cart', 'Details and payment', 'Done'].map((label, i) => {
        const n = i + 1;
        return (
          <li key={label} aria-current={n === step ? 'step' : undefined} className={clsx('flex items-center gap-2', n === step ? 'font-medium' : 'text-muted')}>
            {i > 0 && <span aria-hidden className={clsx('h-px w-5 sm:w-9', n <= step ? 'bg-accent' : 'bg-line-strong')} />}
            <span aria-hidden className={clsx('grid h-6 w-6 place-items-center rounded-full text-[0.72rem] font-semibold', n < step ? 'bg-accent text-white' : n === step ? 'bg-ink text-paper' : 'border border-line-strong')}>
              {n < step ? <Check className="h-3.5 w-3.5" strokeWidth={2.4} /> : n}
            </span>
            <span className={clsx(n !== step && 'max-sm:sr-only')}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
