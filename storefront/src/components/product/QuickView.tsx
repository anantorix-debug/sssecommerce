'use client';

import clsx from 'clsx';
import { ArrowRight, GitCompareArrows, Heart, Phone, Truck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { call } from '@/lib/client';
import { deliveryBy, dims } from '@/lib/format';
import type { Delivery, ProductCard, ProductDetail } from '@/lib/types';
import { TransitionLink } from '../motion';
import { useCart, useSaved, useSettings } from '../providers';
import { Button } from '../ui/Button';
import { Img } from '../ui/Img';
import { Price, Stars } from '../ui/misc';
import { Sheet } from '../ui/Sheet';

interface Availability {
  available: number;
  inStock: boolean;
  lowStock: boolean;
  delivery: Delivery | null;
}

/** Photos, price, choices and live stock without leaving the list. Opens at once with what the card already knows. */
export function QuickView({ product: card, finish, onClose }: { product: ProductCard; finish: string | null; onClose: () => void }) {
  const { add, busy, setOpen } = useCart();
  const { wishlist, toggleWishlist, compare, toggleCompare, pincode } = useSaved();
  const settings = useSettings();
  const [p, setP] = useState<ProductDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [avail, setAvail] = useState<Availability | null>(null);
  const [shot, setShot] = useState(0);

  useEffect(() => {
    let live = true;
    call<ProductDetail>(`/store/products/${card.slug}`)
      .then((d) => {
        if (!live) return;
        const wanted = finish ? d.options.flatMap((o) => o.values).find((v) => v.value === finish) : null;
        const start =
          (wanted && d.variants.find((v) => v.optionValueIds.includes(wanted.id))) || d.variants.find((v) => v.isDefault) || d.variants[0];
        setSelection(Object.fromEntries(d.options.map((o) => [o.id, o.values.find((v) => start?.optionValueIds.includes(v.id))?.id ?? o.values[0]?.id ?? ''])));
        setP(d);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [card.slug, finish]);

  const variant = useMemo(() => p?.variants.find((v) => Object.values(selection).every((id) => v.optionValueIds.includes(id))) ?? null, [p, selection]);

  // Live stock and delivery, never cached
  useEffect(() => {
    if (!variant) return;
    let live = true;
    setAvail(null);
    call<Availability>(`/store/variants/${variant.id}/availability${pincode ? `?pincode=${pincode}` : ''}`)
      .then((a) => live && setAvail(a))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [variant, pincode]);

  const photos = useMemo(() => {
    if (!p) return card.image ? [card.image] : [];
    const chosen = new Set(Object.values(selection));
    const own = p.media.filter((m) => m.optionValueId && chosen.has(m.optionValueId));
    const all = [...own, ...p.media.filter((m) => !m.optionValueId)].filter((m, i, a) => a.findIndex((x) => x.url === m.url) === i).slice(0, 5);
    return all.length ? all : card.image ? [card.image] : [];
  }, [p, selection, card.image]);
  const photo = photos[Math.min(shot, photos.length - 1)] ?? null;

  const choose = (option: string, value: string) => {
    setShot(0);
    setSelection((s) => {
      const next = { ...s, [option]: value };
      const fits = (v: ProductDetail['variants'][number]) => Object.values(next).every((id) => v.optionValueIds.includes(id));
      if (p!.variants.some(fits)) return next;
      // Not made in this combination: keep the new choice and move the others to one that exists.
      const other = p!.variants.find((v) => v.optionValueIds.includes(value));
      return other ? Object.fromEntries(p!.options.map((o) => [o.id, o.values.find((v) => other.optionValueIds.includes(v.id))?.id ?? next[o.id]])) : s;
    });
  };

  const shopOnly = Boolean(card.badge && /salem shop/i.test(card.badge));
  const outOfStock = avail ? !avail.inStock : false;
  const saved = wishlist.has(card.id);
  const comparing = compare.includes(card.id);
  const size = variant && dims({ length: variant.dimensions.length, width: variant.dimensions.width, height: variant.dimensions.height });
  const href = `/products/${card.slug}${variant && p && !variant.isDefault ? `?variant=${variant.id}` : ''}`;

  const addToCart = async () => {
    if (!variant || !(await add(variant.id, 1, { silent: true }))) return;
    onClose();
    setOpen(true);
  };

  const actions = (
    <div className="flex items-center gap-2.5">
      {shopOnly ? (
        <a href={`tel:${settings.store.phone.replace(/[^\d+]/g, '')}`} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-ink px-6 text-[0.92rem] font-medium text-paper hover:bg-accent">
          <Phone className="h-4 w-4" strokeWidth={1.8} /> Call to buy
        </a>
      ) : (
        <Button className="h-12 flex-1" onClick={addToCart} loading={busy} disabled={!variant || outOfStock}>
          {outOfStock ? 'Out of stock' : 'Add to cart'}
        </Button>
      )}
      <button onClick={() => toggleWishlist(card.id, card.name)} aria-pressed={saved} aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'} className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-line-strong hover:border-ink">
        <Heart className={clsx('h-5 w-5', saved && 'fill-clay text-clay')} strokeWidth={1.5} />
      </button>
      <button onClick={() => toggleCompare(card.id, card.name)} aria-pressed={comparing} aria-label={comparing ? 'Remove from compare' : 'Add to compare'} className={clsx('grid h-12 w-12 shrink-0 place-items-center rounded-full border', comparing ? 'border-accent bg-accent text-white' : 'border-line-strong hover:border-ink')}>
        <GitCompareArrows className="h-[18px] w-[18px]" strokeWidth={1.5} />
      </button>
    </div>
  );

  return (
    // On phones the buttons stay pinned to the bottom of the sheet.
    <Sheet open onClose={onClose} title="Quick view" side="modal" footer={actions} footerClassName="sm:hidden">
      <div className="grid sm:grid-cols-2">
        <div className="grid content-start gap-3 p-4 sm:p-5 sm:pr-0">
          <div className="relative aspect-[5/4] overflow-hidden rounded-[1.1rem] bg-paper-2 sm:aspect-[4/5]">
            {photo && <Img key={photo.url} image={photo} alt={photo.alt || card.name} sizes="(min-width: 640px) 28rem, 100vw" className="object-cover animate-[fade-in_.35s_ease-out]" />}
          </div>
          {photos.length > 1 && (
            <div role="group" aria-label="Photos" className="flex gap-2">
              {photos.map((m, i) => (
                <button key={m.url} onClick={() => setShot(i)} aria-label={`Photo ${i + 1} of ${photos.length}`} aria-pressed={m === photo} className={clsx('relative h-14 w-14 overflow-hidden rounded-lg bg-paper-2 ring-offset-2 ring-offset-paper transition-shadow', m === photo ? 'ring-[1.5px] ring-ink' : 'hover:ring-1 hover:ring-line-strong')}>
                  <Img image={m} alt="" sizes="56px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid content-start gap-5 p-5 pt-1 sm:p-7">
          <div className="grid gap-2">
            <p className="text-[0.8rem] text-muted">{p?.brand ?? card.category.name}</p>
            <h3 className="display-md">{card.name}</h3>
            {card.ratingCount > 0 && (
              <p className="flex items-center gap-2 text-[0.84rem] text-muted">
                <Stars value={card.ratingAvg} /> {card.ratingAvg.toFixed(1)} ({card.ratingCount})
              </p>
            )}
            <Price price={variant?.price ?? card.price} mrp={variant ? variant.mrp : card.mrp} size="lg" className="mt-1" />
            <p className="text-[0.78rem] text-muted">Inclusive of all taxes</p>
          </div>

          {!p && !failed && (
            <div aria-label="Loading choices" role="status" className="grid gap-3">
              <span className="skeleton h-4 w-1/3 rounded" />
              <span className="skeleton h-11 w-3/4 rounded-full" />
              <span className="skeleton h-4 w-1/2 rounded" />
            </div>
          )}
          {failed && (
            <p role="alert" className="text-[0.9rem] text-ink-soft">
              We couldn’t load the choices. Open the full page to see them.
            </p>
          )}

          {p?.options.map((o) => (
            <div key={o.id} role="group" aria-label={o.name} className="grid gap-2.5">
              <p className="text-[0.86rem]">
                <span className="font-medium">{o.name}</span>
                <span className="text-ink-soft">: {o.values.find((v) => v.id === selection[o.id])?.value}</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {o.values.map((v) => {
                  const on = selection[o.id] === v.id;
                  return v.hex ? (
                    <button key={v.id} onClick={() => choose(o.id, v.id)} aria-label={v.value} title={v.value} aria-pressed={on} className={clsx('h-10 w-10 rounded-full p-[3px] ring-offset-2 ring-offset-paper transition-shadow', on ? 'ring-[1.5px] ring-ink' : 'hover:ring-1 hover:ring-line-strong')}>
                      <span className="block h-full w-full rounded-full border border-black/10" style={{ background: v.hex }} />
                    </button>
                  ) : (
                    <button key={v.id} onClick={() => choose(o.id, v.id)} aria-pressed={on} className={clsx('min-h-10 rounded-full border px-4 text-[0.86rem] transition-colors', on ? 'border-ink bg-ink text-paper' : 'border-line-strong hover:border-ink')}>
                      {v.value}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {p && (
            <div className="grid min-h-12 content-start gap-1.5 text-[0.86rem]" aria-live="polite">
              {size && <p className="text-ink-soft tabular">W × D × H: {size}</p>}
              {avail && !shopOnly && (
                <p className={clsx('flex items-center gap-2', outOfStock ? 'text-danger' : avail.lowStock ? 'text-warning' : 'text-success')}>
                  <span aria-hidden className="h-2 w-2 rounded-full bg-current" />
                  {outOfStock ? 'Out of stock in this choice' : avail.lowStock ? `Only ${avail.available} left` : 'In stock'}
                </p>
              )}
              {avail?.delivery?.serviceable && avail.delivery.estimate && !outOfStock && !shopOnly && (
                <p className="flex items-center gap-2 text-ink-soft">
                  <Truck aria-hidden className="h-4 w-4 text-accent" strokeWidth={1.6} /> Delivery to {pincode} by {deliveryBy(avail.delivery.estimate.to)}
                </p>
              )}
            </div>
          )}

          <div className="max-sm:hidden">{actions}</div>
          <TransitionLink href={href} onClick={onClose} className="group/link inline-flex min-h-10 items-center gap-2 justify-self-start text-[0.9rem] font-medium hover:text-accent">
            See full details <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover/link:translate-x-1" strokeWidth={1.7} />
          </TransitionLink>
        </div>
      </div>
    </Sheet>
  );
}
