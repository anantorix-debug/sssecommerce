'use client';

import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { listJoin, warrantyLabel } from '@/lib/format';
import type { ProductDetail } from '@/lib/types';
import { useSettings } from '../providers';

type Variant = ProductDetail['variants'][number];
type Size = Variant['dimensions'];

const sizeKey = (d: Size) => `${d.length}×${d.width}×${d.height}`;

/** Everything about the piece, below the photos: story, specifications, a to-scale size drawing, then the fine print. */
export function ProductDetails({ product: p, variant }: { product: ProductDetail; variant: Variant | null }) {
  const settings = useSettings();
  const shopOnly = Boolean(p.badge && /salem shop/i.test(p.badge));
  const isMattress = p.category?.slug === 'mattresses';
  const d = variant?.dimensions;
  const warranty = warrantyLabel(p.warrantyMonths);

  // One row per different size, named by the choices that change it (a finish usually doesn't).
  const sizes = [...new Map(p.variants.filter((v) => v.dimensions.length && v.dimensions.width).map((v) => [sizeKey(v.dimensions), v])).values()];
  const sizeOptions = p.options.filter((o) => !o.values.some((v) => v.hex));
  const sizeName = (v: Variant) =>
    sizeOptions
      .map((o) => o.values.find((x) => v.optionValueIds.includes(x.id))?.value)
      .filter(Boolean)
      .join(', ') || v.title;

  const specs = [
    ...p.attributes.map((a) => ({ label: a.label, value: a.value })),
    ...(variant?.weightKg ? [{ label: 'Weight', value: `${variant.weightKg} kg` }] : []),
    ...(variant ? [{ label: 'Product code', value: variant.sku }] : []),
  ];

  return (
    <section aria-label="Product details" className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-12 border-t border-line pt-12 lg:mt-20 lg:grid-cols-12 lg:pt-16">
      <div className="grid content-start gap-10 lg:col-span-7">
        <div className="reveal grid gap-4">
          <h2 className="display-md">About this piece</h2>
          <p className="max-w-[62ch] whitespace-pre-line text-[1.02rem] leading-relaxed text-ink-soft">{p.description}</p>
        </div>

        {specs.length > 0 && (
          <div className="reveal grid gap-4">
            <h2 className="display-sm">Specifications</h2>
            <dl className="grid border-t border-line text-[0.92rem] sm:grid-cols-2 sm:gap-x-10">
              {specs.map((s) => (
                <div key={s.label} className="flex items-baseline justify-between gap-6 border-b border-line py-3">
                  <dt className="shrink-0 text-muted">{s.label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="divide-y divide-line border-y border-line">
          {(p.materials || p.careInfo) && (
            <Section title="Materials and care" open>
              {p.materials && <p>{p.materials}</p>}
              {p.careInfo && <p className="mt-3">{p.careInfo}</p>}
            </Section>
          )}
          <Section title={shopOnly ? 'Buying and delivery' : 'Delivery and installation'}>
            <p>
              {shopOnly ? 'This one is sold at our Salem shop. Call us or visit to choose your size, and ask us about delivery to your home.' : settings.deliversAllIndia ? 'We deliver across India.' : `We deliver${settings.deliveryCities.length > 0 ? ` in ${listJoin(settings.deliveryCities)}` : ''} with our own team.`} After your order is confirmed you choose a morning or afternoon slot. {shopOnly ? null : p.installationIncluded ? 'We assemble and place this piece, and take the packaging away.' : 'This piece arrives ready to use or with simple assembly.'}
            </p>
          </Section>
          <Section title={warranty ? 'Returns and warranty' : 'Returns'}>
            <p>
              {shopOnly
                ? 'Returns and exchanges are handled at our Salem shop.'
                : p.returnable
                  ? `If it isn’t right, request a return within ${p.returnWindowDays} days of delivery. We collect it, inspect it and refund you.`
                  : 'This item is not returnable.'}{' '}
              {warranty && `It is covered by a ${warranty} ${isMattress ? `${p.brand} ` : ''}warranty against manufacturing defects.`}
            </p>
          </Section>
        </div>
      </div>

      {d && (d.length || d.width || d.height) && (
        <div className="reveal content-start rounded-[1.5rem] border border-line bg-surface p-5 sm:p-7 lg:col-span-5 lg:self-start">
          <h2 className="display-sm">Size</h2>
          {d.length && d.width && d.height ? <SizeDrawing w={d.length} d={d.width} h={d.height} /> : null}
          <dl className="mt-5 grid grid-cols-3 gap-3 text-[0.88rem]">
            {(
              [
                ['Width', d.length],
                ['Depth', d.width],
                ['Height', d.height],
              ] as const
            ).map(
              ([label, v]) =>
                v && (
                  <div key={label} className="rounded-xl bg-paper px-2.5 py-3 sm:px-3.5">
                    <dt className="text-muted">{label}</dt>
                    <dd className="whitespace-nowrap text-[1rem] font-medium tabular sm:text-[1.1rem]">{v} cm</dd>
                    <dd className="text-[0.78rem] text-muted tabular">{inches(v)}</dd>
                  </div>
                ),
            )}
          </dl>
          {sizes.length > 1 && (
            <table className="mt-6 w-full text-left text-[0.88rem]">
              <caption className="pb-2 text-left font-medium">All sizes (width × depth × height, cm)</caption>
              <tbody>
                {sizes.map((v) => {
                  const on = sizeKey(v.dimensions) === sizeKey(d);
                  return (
                    <tr key={v.id} className={clsx('border-t border-line', on && 'font-medium text-accent')}>
                      <th scope="row" className="py-2.5 pr-3 font-[inherit]">
                        {sizeName(v)}
                        {on && <span className="font-normal text-muted"> (chosen)</span>}
                      </th>
                      <td className="py-2.5 text-right tabular">{[v.dimensions.length, v.dimensions.width, v.dimensions.height].filter(Boolean).join(' × ')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <p className="mt-5 text-[0.85rem] leading-relaxed text-ink-soft">Check that your door, lift and stairway are at least 10 cm wider than the depth. If you’re unsure, send us a photo and we’ll check for you.</p>
        </div>
      )}
    </section>
  );
}

function inches(cm: number) {
  const total = Math.round(cm / 2.54);
  return total < 24 ? `${total} in` : `${Math.floor(total / 12)} ft ${total % 12} in`;
}

function Section({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="group" open={open}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between py-4 font-medium hover:text-accent [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden className="h-4 w-4 transition-transform duration-300 group-open:rotate-180" strokeWidth={1.6} />
      </summary>
      <div className="max-w-[62ch] pb-5 text-[0.95rem] leading-relaxed text-ink-soft">{children}</div>
    </details>
  );
}

/** The piece as a box drawn to scale, beside a 170 cm person when the piece is big enough for that to help. */
function SizeDrawing({ w, d, h }: { w: number; d: number; h: number }) {
  const person = Math.max(w, h) >= 60;
  const depth = d * 0.38; // the receding side, foreshortened
  const top = Math.max(h + depth, person ? 170 : 0);
  const wide = w + depth + (person ? 75 : 0);
  const s = Math.min(270 / wide, 150 / top);
  const W = w * s;
  const H = h * s;
  const D = depth * s;
  const floor = 178;
  const x0 = (360 - 58 - wide * s) / 2 + /* 58: room for the height label */ (person ? 75 * s : 0);
  const y0 = floor - H;
  const ps = (170 * s) / 100;
  return (
    <svg viewBox="0 0 360 212" className="mt-4 w-full text-ink" role="img" aria-label={`Drawing to scale: ${w} cm wide, ${d} cm deep, ${h} cm high${person ? ', beside a person 170 cm tall' : ''}`}>
      <path d={`M10 ${floor} H350`} stroke="var(--color-line-strong)" strokeDasharray="3 4" />
      {person && (
        <g transform={`translate(${x0 - 48 * s} ${floor - 100 * ps}) scale(${ps})`} fill="var(--color-line-strong)">
          <circle cx="0" cy="7" r="6.5" />
          <path d="M-10 21 Q-10 16 -5 16 H5 Q10 16 10 21 V52 Q10 55 7.5 55 L6.5 98 Q6.4 100 4 100 H1.8 L0 62 L-1.8 100 H-4 Q-6.4 100 -6.5 98 L-7.5 55 Q-10 55 -10 52 Z" />
        </g>
      )}
      <g fill="var(--color-paper)" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
        <path d={`M${x0} ${y0} l${D} ${-D} h${W} l${-D} ${D} Z`} />
        <path d={`M${x0 + W} ${y0} l${D} ${-D} v${H} l${-D} ${D} Z`} />
        <path d={`M${x0} ${y0} h${W} v${H} h${-W} Z`} fill="var(--color-paper-2)" />
      </g>
      <g stroke="var(--color-accent)" fill="none">
        <path d={`M${x0} ${floor + 10} h${W} m0 -4 v8 M${x0} ${floor + 6} v8`} />
        <path d={`M${x0 + W + 7} ${floor + 3} l${D} ${-D}`} />
        <path d={`M${x0 + W + D + 9} ${y0 - D} v${H} m-4 0 h8 M${x0 + W + D + 5} ${y0 - D} h8`} />
      </g>
      <g fill="currentColor" fontSize="11.5" fontFamily="inherit">
        <text x={x0 + W / 2} y={floor + 27} textAnchor="middle">{w} cm</text>
        <text x={x0 + W + D / 2 + 13} y={floor - D / 2 + 13}>{d} cm</text>
        <text x={x0 + W + D + 16} y={y0 - D + H / 2 + 2}>{h} cm</text>
      </g>
      {person && (
        <text x={x0 - 48 * s} y={floor + 27} textAnchor="middle" fontSize="10.5" fill="var(--color-muted)">
          170 cm
        </text>
      )}
    </svg>
  );
}
