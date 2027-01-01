import clsx from 'clsx';
import { ArrowDown, CalendarCheck } from 'lucide-react';
import { type CSSProperties, Fragment } from 'react';
import type { Img as ImgData } from '@/lib/types';
import { ButtonLink } from '../ui/Button';
import { Img } from '../ui/Img';
import { ScrollScene } from '../motion/ScrollScene';
import { HeroDepth } from './HeroDepth';
import { HeroVideo } from './HeroVideo';

interface HeroData {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  image: ImgData | null;
  video?: { url: string; type: string } | null;
  ctaPrimary?: { label: string; href: string };
  ctaSecondary?: { label: string; href: string };
}

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

/** tone 'light' is for a bright photo with an empty wall on the left: dark words, no dark scrim. */
export function Hero({ data, tone = 'dark' }: { data: HeroData; tone?: 'dark' | 'light' }) {
  const light = tone === 'light';
  const words = data.title.split(/\s+/).filter(Boolean);
  // The rest of the hero follows once the last headline word is on its way.
  const after = 250 + words.length * 70 + 150;
  return (
    <ScrollScene pin="top" className={clsx('relative isolate flex min-h-[72svh] items-end overflow-hidden lg:min-h-[calc(100svh-2.25rem)]', light ? 'bg-[#eee6da] text-ink lg:items-center' : 'bg-ink text-white')} aria-label="Introduction">
      <HeroDepth />
      <div className={clsx('absolute -z-10', light ? 'inset-x-0 top-0 h-[52%] overflow-hidden lg:inset-y-0 lg:left-[40%] lg:right-0 lg:h-auto' : 'inset-0')}>
        <div data-hero-bg className="absolute inset-0 will-change-transform">
        <div data-parallax="14" className="absolute inset-x-0 -top-[4%] h-[112%]">
          <div className="hero-settle absolute inset-0">
            <Img image={data.image} priority fetchPriority="high" sizes="100vw" quality={85} className={clsx('object-cover', light && 'object-[70%_50%]')} />
          </div>
        </div>
        </div>
        {data.video && <HeroVideo src={data.video.url} type={data.video.type} poster={data.image?.url} />}
        {/* Scrim keeps text readable on any photograph without a glass layer behind type */}
        {light ? (
          <>
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(238_230_218/0)_60%,#eee6da_100%)] lg:bg-[linear-gradient(90deg,#eee6da_0%,rgb(238_230_218/0.5)_12%,rgb(238_230_218/0)_30%)]" />
          </>
        ) : (
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(10_9_8/0.4)_0%,rgb(10_9_8/0)_26%,rgb(10_9_8/0.12)_48%,rgb(10_9_8/0.72)_100%)]" />
        )}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden mix-blend-soft-light">
          <div data-hero-glow className="absolute left-1/2 top-1/2 h-[70vmax] w-[70vmax] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(255_226_180/0.55),transparent_60%)]" />
        </div>
        {!light && <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgb(10_9_8/0.5)_0%,rgb(10_9_8/0.28)_38%,rgb(10_9_8/0)_62%)] lg:block" />}
      </div>

      <div data-fade-out className="relative w-full"><div data-hero-fg className={clsx('container-x relative grid w-full gap-10 will-change-transform lg:grid-cols-12', light ? 'pb-12 pt-[calc(52svh-2rem)] sm:pt-[44svh] lg:items-center lg:py-24' : 'pb-12 pt-24 lg:items-end lg:pb-16 lg:pt-44')}>
        <div className={clsx('grid max-w-3xl gap-6', light ? 'lg:col-span-5' : 'lg:col-span-8')}>
          {data.eyebrow && (
            <p className={clsx('hero-rise text-[0.74rem] font-semibold uppercase tracking-[0.2em]', light ? 'text-accent' : 'text-white/80')} style={delay(150)}>
              {data.eyebrow}
            </p>
          )}
          <h1 className={clsx('display-xl', light && 'text-ink lg:text-[clamp(2.4rem,4.1vw,4.2rem)]')}>
            {words.map((w, i) => (
              <Fragment key={i}>
                {i > 0 && ' '}
                <span className="word-mask">
                  <span style={delay(250 + i * 70)}>{w}</span>
                </span>
              </Fragment>
            ))}
          </h1>
          {data.subtitle && (
            <p className={clsx('hero-rise max-w-xl text-[1.08rem] leading-relaxed', light ? 'text-ink/75' : 'text-white/85')} style={delay(after)}>
              {data.subtitle}
            </p>
          )}
          <div className="hero-rise mt-2 flex flex-wrap gap-3" style={delay(after + 120)}>
            {data.ctaPrimary && (
              <ButtonLink href={data.ctaPrimary.href} variant={light ? 'primary' : 'light'} size="lg">
                {data.ctaPrimary.label}
              </ButtonLink>
            )}
            {data.ctaSecondary && (
              <ButtonLink href={data.ctaSecondary.href} size="lg" className={light ? 'border border-ink/30 bg-transparent text-ink hover:bg-ink hover:text-white' : 'border border-white/50 bg-transparent text-white hover:bg-white hover:text-ink'}>
                {data.ctaSecondary.label}
              </ButtonLink>
            )}
          </div>
        </div>
        <div className={clsx('hero-rise hidden justify-self-end lg:col-span-4', light ? 'lg:hidden' : 'lg:block')} style={delay(after + 260)}>
          <div className="flex max-w-xs items-start gap-4 rounded-xl border border-white/20 bg-white/10 p-5 text-[0.88rem] leading-relaxed text-white/90 backdrop-blur-xl">
            <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.5} />
            <p>
              <span className="font-semibold text-white">Delivered on your date.</span> Choose a slot once your order is confirmed. Our team installs it and takes the packaging away.
            </p>
          </div>
        </div>
      </div></div>
      <a href="#after-hero" className={clsx('absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-[0.72rem] uppercase tracking-[0.2em] md:flex', light ? 'text-ink/60 hover:text-ink' : 'text-white/70 hover:text-white')} aria-label="Scroll to content">
        <ArrowDown className="h-4 w-4 animate-bounce" strokeWidth={1.5} />
      </a>
    </ScrollScene>
  );
}
