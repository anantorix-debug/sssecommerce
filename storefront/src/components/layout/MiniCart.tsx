'use client';

import { ShoppingBag, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { inr } from '@/lib/format';
import { FreeDelivery, Quantity, stockNotice } from '../cart/CartParts';
import { useCart } from '../providers';
import { ButtonLink } from '../ui/Button';
import { Img } from '../ui/Img';
import { Sheet } from '../ui/Sheet';

export function MiniCart() {
  const { cart, open, setOpen, remove } = useCart();
  const items = cart?.items ?? [];
  const s = cart?.summary;

  return (
    <Sheet
      open={open}
      onClose={() => setOpen(false)}
      title={items.length ? `Your cart (${cart!.itemCount})` : 'Your cart'}
      footer={
        items.length ? (
          <div className="grid gap-4">
            <div className="flex items-baseline justify-between">
              <span className="text-ink-soft">Subtotal</span>
              <span className="text-lg font-medium tabular">{inr(s!.subtotal - s!.discount)}</span>
            </div>
            <p className="-mt-2 text-[0.8rem] text-muted">Prices include GST. Delivery is calculated from your pincode at checkout.</p>
            <div className="grid grid-cols-2 gap-3">
              <ButtonLink href="/cart" variant="secondary" onClick={() => setOpen(false)}>
                View cart
              </ButtonLink>
              <ButtonLink href="/checkout" onClick={() => setOpen(false)}>
                Checkout
              </ButtonLink>
            </div>
          </div>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <div className="grid justify-items-center gap-4 px-6 py-16 text-center">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-paper-2">
            <ShoppingBag className="h-6 w-6" strokeWidth={1.4} />
          </div>
          <p className="display-sm">Your cart is empty</p>
          <p className="text-ink-soft">Have a look around, or ask us for something made to order.</p>
          <ButtonLink href="/shop" onClick={() => setOpen(false)}>
            Shop all furniture
          </ButtonLink>
        </div>
      ) : (
        <div className="grid gap-1 px-5 py-4">
          <FreeDelivery cart={cart!} className="mb-1" />
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li key={item.id} className="flex gap-4 py-4">
                <Link href={`/products/${item.slug}`} onClick={() => setOpen(false)} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-paper-2">
                  <Img image={item.image} sizes="96px" className="object-cover" />
                </Link>
                <div className="grid min-w-0 flex-1 content-start gap-1">
                  <Link href={`/products/${item.slug}`} onClick={() => setOpen(false)} className="truncate font-medium hover:text-accent">
                    {item.name}
                  </Link>
                  <p className="truncate text-[0.82rem] text-muted">{item.variantTitle}</p>
                  {stockNotice(item) && <p className="text-[0.8rem] text-danger">{stockNotice(item)}</p>}
                  <div className="mt-1 flex items-center justify-between">
                    <Quantity item={item} />
                    <span className="tabular">{inr(item.lineTotal)}</span>
                  </div>
                </div>
                <button onClick={() => remove(item.id)} className="-mr-2 grid h-10 w-10 shrink-0 place-items-center self-start rounded-full text-muted hover:bg-danger/[0.06] hover:text-danger" aria-label={`Remove ${item.name}`}>
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
