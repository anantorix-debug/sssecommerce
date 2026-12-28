import { ArrowRight, ArrowUpRight, CalendarDays, Clock, MapPin, Phone, RotateCcw, ShieldCheck, Wrench } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { Guide, Img as ImgData, Look, ProductCard as Card, PublicSettings, Room } from '@/lib/types';
import { NewsletterForm } from '../layout/NewsletterForm';
import { ScrollScene } from '../motion/ScrollScene';
import { ProductRail } from '../product/ProductRail';
import { LookScene } from '../product/LookScene';
import { ButtonLink } from '../ui/Button';
import { Img } from '../ui/Img';
import { SectionHeader, Stars } from '../ui/misc';

export function RoomsSection({ data }: { data: { eyebrow?: string; title: string; subtitle?: string; rooms: Room[] } }) {
  return (
    <ScrollScene id="after-hero" className="container-x py-14 lg:py-24">
      <SectionHeader eyebrow={data.eyebrow} title={data.title} subtitle={data.subtitle} className="reveal" action={<Link href="/rooms" className="link-underline text-[0.92rem] font-medium">All rooms</Link>} />
      <div className="no-scrollbar -mx-[clamp(1rem,4vw,3rem)] mt-8 flex snap-x snap-mandatory scroll-px-[clamp(1rem,4vw,3rem)] gap-3 overflow-x-auto px-[clamp(1rem,4vw,3rem)] lg:mx-0 lg:mt-12 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0">
        {data.rooms.map((r, i) => (
          <Link key={r.slug} href={`/rooms/${r.slug}`} data-clip className={`group relative block aspect-[3/4] w-[68vw] shrink-0 snap-start overflow-hidden rounded-[1.25rem] bg-paper-2 outline-offset-4 sm:w-[38vw] lg:w-auto ${i % 2 === 1 ? 'lg:mt-14' : ''}`}>
            {r.image && (
              <Image src={r.image} alt="" fill sizes="(min-width: 1024px) 24vw, (min-width: 640px) 38vw, 68vw" className="object-cover transition-[scale] duration-[1.2s] ease-[var(--ease-out-soft)] group-hover:scale-[1.05]" />
            )}
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_50%,rgb(10_9_8/0.68))]" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-white">
              <div>
                <h3 className="display-sm text-[1.5rem]">{r.name}</h3>
                {r.tagline && <p className="mt-1 text-[0.85rem] text-white/85">{r.tagline}</p>}
              </div>
              <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/40 transition-colors duration-300 group-hover:bg-white group-hover:text-ink">
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </ScrollScene>
  );
}

/** An editorial spread: one wide photo, with the story on a card that overlaps its edge. */
export function CollectionStory({ data }: { data: { eyebrow?: string; title: string; body: string; image: ImgData | null; secondaryImage: ImgData | null; collection: { name: string; slug: string } | null } }) {
  return (
    <section className="container-x py-14 lg:py-24">
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <div className="reveal relative aspect-[4/3] overflow-hidden rounded-[1.5rem] bg-paper-2 sm:aspect-[16/9] lg:col-span-12 lg:col-start-1 lg:row-start-1 lg:aspect-[2/1] lg:rounded-[2rem]">
          <div className="parallax-img absolute inset-0">
            <Img image={data.image} sizes="(min-width: 1440px) 1340px, 96vw" className="object-cover" />
          </div>
        </div>
        <div className="reveal relative z-10 mx-3 -mt-14 grid content-center gap-5 rounded-[1.5rem] bg-surface p-6 shadow-[0_30px_70px_-40px_rgb(25_23_20/0.45)] sm:mx-10 sm:p-9 lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:mx-0 lg:-mb-12 lg:mr-10 lg:mt-0 lg:self-end lg:p-10" style={{ '--reveal-delay': '160ms' } as React.CSSProperties}>
          {data.secondaryImage && (
            <div className="relative hidden aspect-[3/1] overflow-hidden rounded-xl bg-paper-2 lg:block">
              <Img image={data.secondaryImage} sizes="30vw" className="object-cover" />
            </div>
          )}
          {data.eyebrow && <p className="eyebrow">{data.eyebrow}</p>}
          <h2 className="display-md">{data.title}</h2>
          <p className="leading-relaxed text-ink-soft">{data.body}</p>
          {data.collection && (
            <ButtonLink href={`/collections/${data.collection.slug}`} variant="secondary" className="justify-self-start">
              Explore {data.collection.name}
            </ButtonLink>
          )}
        </div>
      </div>
    </section>
  );
}

export function LookSection({ data }: { data: { eyebrow?: string; title: string; subtitle?: string; look: Look } }) {
  return (
    <section className="container-x py-14 lg:py-24">
      <SectionHeader eyebrow={data.eyebrow} title={data.title} subtitle={data.subtitle} className="reveal" />
      <div className="reveal mt-8 lg:mt-10">
        <LookScene look={data.look} hideHeading />
      </div>
    </section>
  );
}

export function RailSection({ data }: { data: { eyebrow?: string; title: string; href?: string; products: Card[] } }) {
  return (
    <section className="py-12 lg:py-20">
      <div className="container-x">
        <SectionHeader eyebrow={data.eyebrow} title={data.title} className="reveal" action={data.href ? <Link href={data.href} className="link-underline text-[0.92rem] font-medium">Shop all</Link> : undefined} />
      </div>
      <ProductRail products={data.products} className="mt-7 lg:mt-10" />
    </section>
  );
}

/** What the furniture is made of: photo panels on larger screens, short rows on phones. */
export function MaterialsSection({ data }: { data: { eyebrow?: string; title: string; items: { title: string; body: string; image: ImgData | null }[] } }) {
  return (
    <ScrollScene className="bg-ink py-14 text-paper lg:py-24">
      <div className="container-x">
        <SectionHeader eyebrow={data.eyebrow} title={data.title} className="reveal [&_.eyebrow]:text-brass-soft" />
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-5 md:mt-12 md:grid-cols-3">
          {data.items.map((item) => (
            <article key={item.title} className="group relative grid grid-cols-[104px_minmax(0,1fr)] items-center gap-4 md:block">
              <div data-clip className="relative aspect-square overflow-hidden rounded-[1.25rem] bg-white/10 md:aspect-[4/5]">
                <Img image={item.image} alt="" sizes="(min-width: 768px) 30vw, 104px" className="object-cover transition-[scale] duration-[1.2s] ease-[var(--ease-out-soft)] group-hover:scale-[1.04]" />
                <div className="absolute inset-0 hidden bg-[linear-gradient(180deg,transparent_35%,rgb(10_9_8/0.85))] md:block" />
              </div>
              <div className="grid gap-1.5 md:absolute md:inset-x-0 md:bottom-0 md:p-6 lg:p-7">
                <h3 className="display-sm text-white">{item.title}</h3>
                <p className="text-[0.92rem] leading-relaxed text-white/80">{item.body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </ScrollScene>
  );
}

const ICONS = { calendar: CalendarDays, wrench: Wrench, rotate: RotateCcw, shield: ShieldCheck };

export function PromiseStrip({ data }: { data: { items: { title: string; body: string; icon: keyof typeof ICONS }[] } }) {
  if (!data.items?.length) return null;
  return (
    <section aria-label="Our promise" className="relative overflow-hidden py-12 lg:py-16">
      {/* soft warm wash behind the cards */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_15%_0%,rgb(214_170_110/0.16),transparent_60%),radial-gradient(60%_70%_at_90%_100%,rgb(140_30_30/0.08),transparent_60%)]" />
      <div className="container-x relative grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        {data.items.map((item, i) => {
          const Icon = ICONS[item.icon] ?? ShieldCheck;
          return (
            <div key={item.title} className="reveal grid" style={{ '--reveal-delay': `${i * 90}ms` } as React.CSSProperties}>
            <div
              data-tilt
              className="promise-card group relative isolate flex items-start gap-4 overflow-hidden rounded-[1.4rem] border border-line bg-surface/80 p-6 shadow-[0_1px_0_rgb(255_255_255/0.8)_inset,0_18px_40px_-28px_rgb(20_17_14/0.35)] backdrop-blur-sm transition-shadow duration-500 hover:shadow-[0_1px_0_rgb(255_255_255/0.8)_inset,0_30px_60px_-30px_rgb(20_17_14/0.45)] max-sm:p-5 sm:grid sm:content-start lg:p-7"
            >
              <span aria-hidden className="tilt-glare" />
              {/* big outlined number in the corner */}
              <span aria-hidden className="promise-num pointer-events-none absolute -right-1 -top-4 select-none font-display text-[4rem] font-semibold sm:text-[5.5rem] leading-none">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="relative grid h-11 w-11 shrink-0 place-items-center sm:h-12 sm:w-12 rounded-2xl bg-accent/10 text-accent ring-1 ring-accent/15 transition-[background-color,color,transform] duration-500 [transform:translateZ(30px)] group-hover:rotate-[-8deg] group-hover:bg-accent group-hover:text-paper">
                <Icon className="h-6 w-6" strokeWidth={1.5} />
              </span>
              <div className="relative grid gap-1.5 [transform:translateZ(20px)]">
                <h3 className="text-[1.08rem] font-semibold leading-snug">{item.title}</h3>
                <p className="text-[0.88rem] leading-relaxed text-ink-soft">{item.body}</p>
              </div>
              <span aria-hidden className="absolute inset-x-6 bottom-0 h-[3px] origin-left scale-x-0 rounded-full bg-[linear-gradient(90deg,var(--color-accent),rgb(214_170_110))] transition-transform duration-700 ease-[var(--ease-out-soft)] group-hover:scale-x-100 lg:inset-x-7" />
            </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function ReviewsSection({ data }: { data: { eyebrow?: string; title: string; reviews: { id: string; rating: number; title: string; body: string; author: string; product: { name: string; slug: string } }[] } }) {
  // The same words from the same person, once.
  const reviews = data.reviews.filter((r, i, all) => all.findIndex((x) => x.author === r.author && x.title === r.title && x.body === r.body) === i);
  if (!reviews.length) return null;
  return (
    <section className="py-14 lg:py-24">
      <div className="container-x">
        <SectionHeader eyebrow={data.eyebrow} title={data.title} className="reveal" />
      </div>
      <div className="no-scrollbar mx-auto mt-8 flex max-w-[90rem] snap-x scroll-px-[clamp(1rem,4vw,3rem)] gap-4 overflow-x-auto px-[clamp(1rem,4vw,3rem)] pb-2 lg:mt-10 lg:gap-5">
        {reviews.map((r) => (
          <figure key={r.id} className="reveal grid w-[82vw] shrink-0 snap-start content-between gap-6 rounded-[1.25rem] border border-line bg-surface p-6 sm:w-[420px] sm:p-7">
            <div className="grid gap-4">
              <Stars value={r.rating} size={15} />
              <blockquote className="grid gap-2">
                <p className="display-sm">“{r.title}”</p>
                <p className="text-ink-soft">{r.body}</p>
              </blockquote>
            </div>
            <figcaption className="flex items-center justify-between gap-4 border-t border-line pt-4 text-[0.85rem]">
              <span className="font-medium">{r.author}</span>
              <Link href={`/products/${r.product.slug}`} className="link-underline truncate text-muted hover:text-ink">
                {r.product.name}
              </Link>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function GuidesSection({ data }: { data: { eyebrow?: string; title: string; guides: Guide[] } }) {
  return (
    <section className="container-x py-14 lg:py-24">
      <SectionHeader eyebrow={data.eyebrow} title={data.title} className="reveal" action={<Link href="/guides" className="link-underline text-[0.92rem] font-medium">All guides</Link>} />
      <div className="mt-8 grid gap-5 md:grid-cols-3 md:gap-8 lg:mt-10">
        {data.guides.map((g, i) => <GuideCard key={g.slug} guide={g} delay={i * 100} compact />)}
      </div>
    </section>
  );
}

export function GuideCard({ guide: g, delay = 0, compact }: { guide: Guide; delay?: number; /** Small photo beside the text on phones. */ compact?: boolean }) {
  return (
    <Link href={`/guides/${g.slug}`} className={`reveal group grid content-start gap-4 ${compact ? 'max-md:grid-cols-[112px_minmax(0,1fr)] max-md:items-center' : ''}`} style={{ '--reveal-delay': `${delay}ms` } as React.CSSProperties}>
      <div className={`relative aspect-[16/10] overflow-hidden rounded-[1.25rem] bg-paper-2 ${compact ? 'max-md:aspect-square' : ''}`}>
        <Img image={g.cover} sizes="(min-width: 768px) 30vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
      </div>
      <div className="grid gap-2">
        <p className="text-[0.78rem] text-muted">{g.readMinutes} min read</p>
        <h3 className="display-sm group-hover:text-accent">{g.title}</h3>
        {g.excerpt && <p className={`text-[0.92rem] text-ink-soft ${compact ? 'max-md:hidden' : ''}`}>{g.excerpt}</p>}
        <span className="mt-1 flex items-center gap-1.5 text-[0.88rem] font-medium">
          Read the guide <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={1.6} />
        </span>
      </div>
    </Link>
  );
}

/** Where to see the furniture in person, from the shop's own settings. */
export function ShowroomSection({ store }: { store: PublicSettings['store'] }) {
  if (!store.address) return null;
  const tel = store.phone.replace(/[^\d+]/g, '');
  return (
    <section className="container-x py-12 lg:py-20" aria-labelledby="showroom">
      <div className="reveal grid grid-cols-[minmax(0,1fr)] gap-8 rounded-[1.5rem] border border-line bg-surface p-6 sm:p-9 lg:grid-cols-12 lg:items-center lg:rounded-[2rem] lg:p-12">
        <div className="grid gap-4 lg:col-span-6">
          <p className="eyebrow">Visit us</p>
          <h2 id="showroom" className="display-lg">Sit on it before you buy it</h2>
          <p className="max-w-lg leading-relaxed text-ink-soft">See the woods and fabrics in person, bring your room measurements, and ask us about custom sizes.</p>
          <div className="mt-1 flex flex-wrap gap-3">
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${store.name}, ${store.address}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[0.95rem] font-medium text-paper transition-colors hover:bg-accent">
              Get directions <ArrowUpRight aria-hidden className="h-4 w-4" strokeWidth={1.8} />
              <span className="sr-only">(opens Google Maps in a new tab)</span>
            </a>
            <a href={`tel:${tel}`} className="inline-flex h-12 items-center rounded-full border border-line-strong px-6 text-[0.95rem] font-medium transition-colors hover:border-ink">
              Call us
            </a>
          </div>
        </div>
        <dl className="grid gap-5 border-t border-line pt-7 lg:col-span-5 lg:col-start-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          {[
            { icon: MapPin, label: 'Showroom', value: store.address },
            { icon: Clock, label: 'Open', value: store.supportHours },
            { icon: Phone, label: 'Phone', value: store.phone },
          ].map((f) => (
            <div key={f.label} className="relative pl-9">
              <dt className="text-[0.8rem] text-muted">
                <f.icon aria-hidden className="absolute left-0 top-0.5 h-5 w-5 text-accent" strokeWidth={1.5} />
                {f.label}
              </dt>
              <dd className="mt-0.5 leading-relaxed">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function NewsletterSection({ data }: { data: { title: string; body: string } }) {
  return (
    <section id="home-newsletter" className="container-x pt-4">
      <div className="reveal grid grid-cols-[minmax(0,1fr)] items-center gap-7 border-t border-line pt-12 lg:grid-cols-2 lg:pt-16">
        <div className="grid gap-3">
          <h2 className="display-lg">{data.title}</h2>
          <p className="max-w-md text-ink-soft">{data.body}</p>
        </div>
        <div className="lg:justify-self-end lg:w-[440px]">
          <NewsletterForm />
        </div>
      </div>
    </section>
  );
}
