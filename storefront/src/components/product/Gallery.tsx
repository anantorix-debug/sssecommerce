'use client';

import clsx from 'clsx';
import { Box, ChevronLeft, ChevronRight, Expand, X, ZoomIn, ZoomOut } from 'lucide-react';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ProductDetail } from '@/lib/types';
import { ModelViewer } from './ModelViewer';

type Media = ProductDetail['media'][number];

const ratioOf = (m: Media | undefined) => (m?.width && m.height ? m.width / m.height : null);

/**
 * One photo filling its frame. When the photo's shape differs from the frame it is shown whole
 * over a soft blur of itself, so the ends of a wide sofa are never cut off.
 */
function Shot({ image, name, frame, sizes, priority, zoom }: { image: Media; name: string; frame: number; sizes: string; priority?: boolean; zoom?: { x: number; y: number } | null }) {
  const r = ratioOf(image);
  const whole = r === null || Math.abs(Math.log(r / frame)) > 0.16;
  return (
    <>
      {whole && <Image src={image.url} alt="" aria-hidden fill sizes="64px" className="scale-110 object-cover opacity-60 blur-2xl" />}
      <Image
        src={image.url}
        alt={image.alt || name}
        fill
        priority={priority}
        fetchPriority={priority ? 'high' : undefined}
        sizes={sizes}
        quality={85}
        placeholder={image.placeholder && !whole ? 'blur' : 'empty'}
        blurDataURL={image.placeholder && !whole ? image.placeholder : undefined}
        className={clsx('transition-transform duration-300 ease-out', whole ? 'object-contain' : 'object-cover')}
        style={zoom ? { transform: 'scale(1.9)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
      />
    </>
  );
}

export function Gallery({ name, images, model, variantName }: { name: string; images: Media[]; model: ProductDetail['model3d']; variantName: string | null }) {
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const slides = images.length + (model ? 1 : 0);
  const showingModel = model !== null && index === images.length;
  const track = useRef<HTMLDivElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);

  // The frame takes the shape of the main photo, within limits that suit the page.
  const frame = Math.min(1.5, Math.max(0.8, ratioOf(images[0]) ?? 1));
  const tall = frame < 1;

  useEffect(() => setIndex(0), [images]);

  const go = useCallback((i: number) => setIndex((i + slides) % slides), [slides]);

  // Mobile: swipe through a scroll-snapped track
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(i);
  };
  const jump = (i: number) => {
    setIndex(i);
    const el = track.current;
    if (el?.clientWidth) el.scrollTo({ left: i * el.clientWidth, behavior: 'instant' });
  };
  useEffect(() => {
    if (index === 0) track.current?.scrollTo({ left: 0, behavior: 'instant' });
  }, [images, index]);

  // Keep the current thumbnail in view without moving the page.
  useEffect(() => {
    const box = thumbs.current;
    const el = box?.children[index] as HTMLElement | undefined;
    if (box && el) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: 'smooth' });
  }, [index]);

  const current = images[index];
  const closeLightbox = useCallback(() => setLightbox(false), []);

  return (
    <div className={clsx('grid grid-cols-[minmax(0,1fr)] gap-3', tall && slides > 1 && 'lg:grid-cols-[84px_minmax(0,1fr)] lg:gap-4')}>
      <div className={clsx('relative', tall && 'lg:order-2')}>
        {/* Desktop main stage */}
        <div className="relative hidden overflow-hidden rounded-[1.5rem] bg-paper-2 lg:block" style={{ aspectRatio: frame }}>
          {showingModel ? (
            <ModelViewer src={model!.url} poster={model!.poster} alt={`${name}, 3D model`} variant={variantName} bytes={model!.bytes} />
          ) : (
            current && (
              <div
                key={current.id}
                className={clsx('absolute inset-0 cursor-zoom-in', index > 0 && 'animate-[fade-in_.35s_ease-out]')}
                style={{ viewTransitionName: index === 0 ? 'product-hero' : undefined }}
                onMouseMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
                }}
                onMouseLeave={() => setZoom(null)}
                onClick={() => setLightbox(true)}
              >
                <Shot image={current} name={name} frame={frame} priority={index === 0} zoom={zoom} sizes={zoom ? '100vw' : '(min-width: 1024px) 55vw, 100vw'} />
              </div>
            )
          )}
          {!showingModel && current && (
            <button onClick={() => setLightbox(true)} className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-paper/90 backdrop-blur transition-colors hover:bg-ink hover:text-paper" aria-label="Open full screen gallery">
              <Expand className="h-4 w-4" strokeWidth={1.6} />
            </button>
          )}
          {slides > 1 && (
            <div className="absolute bottom-4 right-4 flex items-center gap-2">
              <span className="rounded-full bg-paper/90 px-3 py-1.5 text-[0.78rem] tabular backdrop-blur">
                {index + 1} / {slides}
              </span>
              <button onClick={() => go(index - 1)} className="grid h-11 w-11 place-items-center rounded-full bg-paper/90 backdrop-blur transition-colors hover:bg-ink hover:text-paper" aria-label="Previous image">
                <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
              </button>
              <button onClick={() => go(index + 1)} className="grid h-11 w-11 place-items-center rounded-full bg-paper/90 backdrop-blur transition-colors hover:bg-ink hover:text-paper" aria-label="Next image">
                <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>

        {/* Mobile swipe track */}
        <div className="relative -mx-[clamp(1rem,4vw,3rem)] lg:hidden">
          <div ref={track} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
            {images.map((m, i) => (
              <button
                key={m.id + i}
                onClick={() => setLightbox(true)}
                aria-label={`Open photo ${i + 1} of ${images.length} full screen`}
                className="relative w-full shrink-0 snap-center overflow-hidden bg-paper-2"
                style={{ aspectRatio: Math.min(frame, 1.25), viewTransitionName: i === 0 ? 'product-hero' : undefined }}
              >
                <Shot image={m} name={name} frame={Math.min(frame, 1.25)} priority={i === 0} sizes="100vw" />
              </button>
            ))}
            {model && (
              <div className="relative w-full shrink-0 snap-center" style={{ aspectRatio: Math.min(frame, 1.25) }}>
                <ModelViewer src={model.url} poster={model.poster} alt={`${name}, 3D model`} variant={variantName} bytes={model.bytes} />
              </div>
            )}
          </div>
          {slides > 1 && !showingModel && (
            <span aria-hidden className="pointer-events-none absolute bottom-3 right-4 rounded-full bg-paper/90 px-3 py-1 text-[0.76rem] tabular backdrop-blur">
              {index + 1} / {slides}
            </span>
          )}
        </div>
      </div>

      {slides > 1 && (
        <div ref={thumbs} role="group" aria-label="Photos" className={clsx('no-scrollbar relative flex gap-2.5 overflow-auto p-[3px]', tall && 'lg:order-1 lg:max-h-[calc(100svh-9rem)] lg:flex-col')}>
          {images.map((m, i) => (
            <button key={m.id + i} onClick={() => jump(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={i === index} className={clsx('relative aspect-square w-16 shrink-0 overflow-hidden rounded-xl bg-paper-2 transition-[opacity,box-shadow] duration-300 lg:w-[4.75rem]', i === index ? 'ring-[1.5px] ring-ink ring-offset-1 ring-offset-paper' : 'opacity-65 hover:opacity-100')}>
              <Image src={m.url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
          {model && (
            <button onClick={() => jump(images.length)} aria-label="View in 3D" aria-pressed={showingModel} className={clsx('grid aspect-square w-16 shrink-0 place-items-center rounded-xl bg-paper-2 text-[0.72rem] font-semibold lg:w-[4.75rem]', showingModel && 'ring-[1.5px] ring-ink ring-offset-1 ring-offset-paper')}>
              <span className="grid justify-items-center gap-0.5">
                <Box className="h-5 w-5" strokeWidth={1.5} /> 3D
              </span>
            </button>
          )}
        </div>
      )}

      {lightbox && images.length > 0 && <Lightbox images={images} start={Math.min(index, images.length - 1)} name={name} onClose={closeLightbox} />}
    </div>
  );
}

/** Full-screen photos. Swipe or arrow keys to move; tap a photo to enlarge it, then drag or scroll around it. */
function Lightbox({ images, start, name, onClose }: { images: Media[]; start: number; name: string; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [big, setBig] = useState(false);
  // Read before the close button takes focus.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const root = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const spot = useRef({ x: 0.5, y: 0.5 });
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const move = useCallback(
    (d: number) => {
      setBig(false);
      setI((x) => (x + d + images.length) % images.length);
    },
    [images.length],
  );

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'Tab') {
        const items = Array.from(root.current?.querySelectorAll<HTMLElement>('button') ?? []);
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', key);
      opener?.focus?.({ preventScroll: true });
    };
  }, [move, onClose, opener]);

  // Enlarge around the point that was tapped.
  useEffect(() => {
    const el = pane.current;
    if (el && big) el.scrollTo({ left: spot.current.x * el.scrollWidth - el.clientWidth / 2, top: spot.current.y * el.scrollHeight - el.clientHeight / 2 });
  }, [big]);

  const toggle = (x = 0.5, y = 0.5) => {
    spot.current = { x, y };
    setBig((b) => !b);
  };
  const round = 'grid h-12 w-12 place-items-center rounded-full bg-paper/90 shadow-[0_8px_24px_-10px_rgb(0_0_0/0.35)] backdrop-blur transition-colors hover:bg-ink hover:text-paper';

  return createPortal(
    <div ref={root} className="fixed inset-0 z-[90] bg-paper animate-[fade-in_.25s_ease-out]" role="dialog" aria-modal="true" aria-label={`${name} photos`}>
      <div
        ref={pane}
        className={clsx('no-scrollbar absolute inset-0 select-none', big ? 'cursor-grab overflow-auto active:cursor-grabbing' : 'cursor-zoom-in overflow-hidden')}
        onPointerDown={(e) => {
          const el = e.currentTarget;
          if (e.pointerType === 'mouse') drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !big) return;
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
          e.currentTarget.scrollTo(d.left - (e.clientX - d.x), d.top - (e.clientY - d.y));
        }}
        onPointerLeave={() => (drag.current = null)}
        onTouchStart={(e) => (touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null)}
        onTouchEnd={(e) => {
          const t = touch.current;
          touch.current = null;
          if (!t || big) return;
          const dx = e.changedTouches[0].clientX - t.x;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - t.y)) move(dx < 0 ? 1 : -1);
        }}
        onClick={(e) => {
          const moved = drag.current?.moved;
          drag.current = null;
          if (moved) return;
          const r = e.currentTarget.getBoundingClientRect();
          toggle((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        }}
      >
        <div className={clsx('relative', big ? 'h-[220%] w-[220%]' : 'h-full w-full')}>
          <div className={clsx('absolute', big ? 'inset-0' : 'inset-x-0 bottom-28 top-4 sm:inset-x-20 sm:top-8')}>
            <Image key={images[i].id} src={images[i].url} alt={images[i].alt || name} fill draggable={false} sizes={big ? '220vw' : '100vw'} quality={85} className="object-contain animate-[fade-in_.3s_ease-out]" />
          </div>
        </div>
      </div>

      <div className="absolute right-4 top-4 flex gap-2">
        <button onClick={() => toggle()} aria-pressed={big} className={round} aria-label={big ? 'Zoom out' : 'Zoom in'}>
          {big ? <ZoomOut className="h-5 w-5" strokeWidth={1.6} /> : <ZoomIn className="h-5 w-5" strokeWidth={1.6} />}
        </button>
        <button onClick={onClose} autoFocus className={round} aria-label="Close gallery">
          <X className="h-5 w-5" strokeWidth={1.6} />
        </button>
      </div>
      {images.length > 1 && (
        <>
          <button onClick={() => move(-1)} className={clsx(round, 'absolute left-4 top-1/2 -translate-y-1/2 max-sm:hidden')} aria-label="Previous image">
            <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
          </button>
          <button onClick={() => move(1)} className={clsx(round, 'absolute right-4 top-1/2 -translate-y-1/2 max-sm:hidden')} aria-label="Next image">
            <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
          </button>
          {!big && (
            <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <span aria-live="polite" className="text-[0.82rem] tabular text-muted">
                {i + 1} / {images.length}
              </span>
              <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto px-4 py-1">
                {images.map((m, n) => (
                  <button key={m.id + n} onClick={() => move(n - i)} aria-label={`Photo ${n + 1}`} aria-pressed={n === i} className={clsx('relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-paper-2', n === i ? 'ring-[1.5px] ring-ink ring-offset-2 ring-offset-paper' : 'opacity-60 hover:opacity-100')}>
                    <Image src={m.url} alt="" fill sizes="56px" className="object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>,
    document.body,
  );
}
