'use client';

import clsx from 'clsx';
import { AlertCircle, Heart, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CouponBox, FreeDelivery, Progress, Quantity, stockNotice, Totals } from '@/components/cart/CartParts';
import { ProductRail } from '@/components/product/ProductRail';
import { useCart, useSaved } from '@/components/providers';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Img } from '@/components/ui/Img';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { call } from '@/lib/client';
import { arrivalRange, inr } from '@/lib/format';
import type { Cart, ProductCard, ProductDetail } from '@/lib/types';

export function CartView() {
  const { cart, remove, busy } = useCart();
  const { wishlist, toggleWishlist } = useSaved();
  const summary = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  const hasItems = Boolean(cart?.items.length);

  // On phones the total and the button stay in reach until the summary itself is on screen.
  useEffect(() => {
    const el = summary.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top > 0));
    io.observe(el);
    return () => io.disconnect();
  }, [hasItems]);

  if (!cart) {
    return (
      <div className="container-x grid gap-6 py-12 lg:grid-cols-12">
        <div className="grid gap-4 lg:col-span-8">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-80 lg:col-span-4" />
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="container-x">
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.4} />}
          title="Your cart is empty"
          body="Find something you’ll love living with. Start with a room, or see what other people keep coming back for."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <ButtonLink href="/rooms">Shop by room</ButtonLink>
              <ButtonLink href="/shop" variant="secondary">
                Shop all
              </ButtonLink>
            </div>
          }
        />
      </div>
    );
  }

  const blocked = cart.issues.some((i) => i.code === 'STOCK');
  const checkout = (className?: string) => (
    <ButtonLink href="/checkout" size="lg" aria-disabled={blocked} tabIndex={blocked ? -1 : undefined} className={clsx(className, blocked && 'pointer-events-none opacity-45')}>
      Checkout
    </ButtonLink>
  );

  return (
    <>
      <div className="container-x py-8 lg:py-12">
        <Progress step={1} />
        <h1 className="display-lg mt-5">Your cart</h1>
        <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-8 lg:mt-9 lg:grid-cols-12 lg:gap-12">
          <section className="grid min-w-0 content-start gap-4 lg:col-span-8" aria-label="Items">
            <FreeDelivery cart={cart} />
            <ul className="grid gap-3">
              {cart.items.map((item) => {
                const notice = stockNotice(item);
                const mrp = item.mrp && item.mrp > item.unitPrice ? item.mrp * item.quantity : null;
                return (
                  <li key={item.id} className={clsx('grid grid-cols-[88px_minmax(0,1fr)] gap-4 rounded-[1.25rem] border bg-surface p-3 sm:grid-cols-[132px_minmax(0,1fr)] sm:gap-6 sm:p-4', notice ? 'border-danger/40' : 'border-line')}>
                    <Link href={`/products/${item.slug}?variant=${item.variantId}`} className="relative aspect-square self-start overflow-hidden rounded-xl bg-paper-2">
                      <Img image={item.image} sizes="140px" className="object-cover" />
                    </Link>
                    <div className="grid min-w-0 content-between gap-3">
                      <div className="grid gap-x-5 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_auto]">
                        <div className="min-w-0">
                          <Link href={`/products/${item.slug}?variant=${item.variantId}`} className="font-medium leading-snug hover:text-accent">
                            {item.name}
                          </Link>
                          <p className="text-[0.85rem] text-muted">{item.variantTitle}</p>
                          {item.installationIncluded && <p className="mt-1 text-[0.82rem] text-ink-soft">Installation included</p>}
                          {item.leadTimeDays > 0 && <p className="mt-1 text-[0.82rem] text-ink-soft">Made to order: allow {item.leadTimeDays} extra days</p>}
                        </div>
                        <div className="flex flex-wrap items-baseline gap-x-2 sm:block sm:text-right">
                          <p className="font-medium tabular">{inr(item.lineTotal)}</p>
                          {mrp && (
                            <p className="text-[0.82rem] text-muted line-through tabular">
                              <span className="sr-only">MRP </span>
                              {inr(mrp)}
                            </p>
                          )}
                          {item.quantity > 1 && <p className="text-[0.78rem] text-muted tabular">{inr(item.unitPrice)} each</p>}
                        </div>
                      </div>
                      {notice && (
                        <p className="flex items-center gap-2 text-[0.85rem] text-danger">
                          <AlertCircle className="h-4 w-4 shrink-0" /> {notice}
                        </p>
                      )}
                      <div className="flex items-center gap-1 sm:gap-2">
                        <Quantity item={item} />
                        <button
                          disabled={busy}
                          onClick={async () => {
                            if (!wishlist.has(item.productId)) toggleWishlist(item.productId, item.name);
                            await remove(item.id);
                          }}
                          aria-label={`Move ${item.name} to wishlist`}
                          className="ml-auto flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2 text-[0.85rem] text-ink-soft hover:bg-ink/[0.05] hover:text-ink sm:ml-0 sm:px-3"
                        >
                          <Heart className="h-4 w-4" strokeWidth={1.6} /> <span className="max-sm:hidden">Move to wishlist</span>
                        </button>
                        <button disabled={busy} onClick={() => remove(item.id)} aria-label={`Remove ${item.name}`} className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2 text-[0.85rem] text-ink-soft hover:bg-danger/[0.06] hover:text-danger sm:px-3">
                          <Trash2 className="h-4 w-4" strokeWidth={1.6} /> <span className="max-sm:hidden">Remove</span>
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <aside className="min-w-0 lg:col-span-4">
            <div ref={summary} className="grid grid-cols-[minmax(0,1fr)] gap-5 rounded-[1.5rem] border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-[calc(var(--header-end)+1rem)] lg:transition-[top] lg:duration-500">
              <h2 className="display-sm">Order summary</h2>
              <PincodeBox cart={cart} />
              <div className="border-t border-line pt-5">
                <Totals cart={cart} />
              </div>
              <div className="border-t border-line pt-2">
                <CouponBox cart={cart} />
              </div>
              {checkout('w-full')}
              {blocked && <p className="-mt-2 text-center text-[0.82rem] text-danger">Fix the items marked in red to continue.</p>}
              <p className="flex items-center justify-center gap-2 text-center text-[0.78rem] text-muted">
                <ShieldCheck className="h-4 w-4 shrink-0" /> Secure checkout: UPI, cards, net banking{cart.payment.cod.available ? ' or cash on delivery' : ''}
              </p>
            </div>
          </aside>
        </div>
      </div>

      <GoesWith cart={cart} />

      <div aria-hidden={!showBar} inert={!showBar} className={clsx('fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 backdrop-blur-xl transition-transform duration-500 ease-[var(--ease-out-soft)] lg:hidden', showBar ? 'translate-y-0' : 'translate-y-full')}>
        <div className="container-x flex items-center justify-between gap-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div>
            <p className="text-[0.76rem] text-muted">{cart.delivery?.serviceable ? 'Total' : 'Total before delivery'}</p>
            <p className="text-[1.15rem] font-medium tabular">{inr(cart.summary.total)}</p>
          </div>
          {checkout('h-12 px-9')}
        </div>
      </div>
    </>
  );
}

function PincodeBox({ cart }: { cart: Cart }) {
  const { pincode, setPincode } = useSaved();
  const [pin, setPin] = useState(pincode ?? '');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setPin(pincode ?? ''), [pincode]);
  const d = cart.delivery;
  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)] gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (/^[1-9]\d{5}$/.test(pin)) setPincode(pin);
        else setError('Enter a valid 6-digit pincode.');
      }}
    >
      <label htmlFor="cart-pin" className="text-[0.82rem] font-medium text-ink-soft">
        Delivery pincode
      </label>
      <div className="flex gap-2">
        <input
          id="cart-pin"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          value={pin}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, ''));
            setError(null);
          }}
          className="h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-paper px-3"
          placeholder="6-digit pincode"
        />
        <Button type="submit" variant="secondary" size="sm" className="h-11">
          Check
        </Button>
      </div>
      <div aria-live="polite" className="text-[0.84rem]">
        {error ? (
          <p className="text-danger">{error}</p>
        ) : d && !d.serviceable ? (
          <p className="text-danger">{d.reason === 'INVALID' ? `${d.pincode} isn’t a valid pincode.` : `We don’t deliver to ${d.pincode} yet.`}</p>
        ) : d?.estimate ? (
          <p className="text-success">
            Delivery to {d.city ?? d.pincode}: {arrivalRange(d.estimate.from, d.estimate.to)}
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** Pieces the shop has paired with what is in the cart. */
function GoesWith({ cart }: { cart: Cart }) {
  const [items, setItems] = useState<ProductCard[]>([]);
  const slug = cart.items[0]?.slug;
  useEffect(() => {
    if (!slug) return;
    let live = true;
    call<ProductDetail>(`/store/products/${slug}`)
      .then((p) => live && setItems(p.completeTheLook ?? []))
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [slug]);
  const inCart = new Set(cart.items.map((i) => i.productId));
  const show = items.filter((p) => !inCart.has(p.id));
  if (!show.length) return null;
  return (
    <section className="pb-14 pt-4 lg:pb-20" aria-label="Goes well with your cart">
      <h2 className="container-x display-md">Goes well with your cart</h2>
      <ProductRail products={show} className="mt-6" />
    </section>
  );
}
