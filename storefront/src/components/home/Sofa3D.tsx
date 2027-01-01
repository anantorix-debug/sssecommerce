'use client';

import clsx from 'clsx';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export interface Sofa3DData {
  name: string;
  slug: string;
  price: number;
  mrp: number | null;
  warrantyMonths: number;
}

const inr = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * A real 3D sofa (three.js, a model made from our own studio photo) pinned in a dark room.
 * Scrolling turns it round; labels with thin lines point at its parts one by one, then the price and a button.
 * The model loads only near the screen; if WebGL fails or motion is reduced, the studio photo shows instead.
 */
export function Sofa3D({ data }: { data: Sofa3DData }) {
  const section = useRef<HTMLElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState(0);
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);

  const years = Math.round(data.warrantyMonths / 12);
  const labels = [
    { title: 'Soft woven fabric', body: 'Essential, Luxe or Premium grade', pos: 'left-[6%] top-[26%]', line: 'right' },
    { title: 'Deep seat cushions', body: 'Pick a hard or soft feel', pos: 'right-[6%] top-[22%]', line: 'left' },
    { title: 'Solid wood frame', body: 'Built in our Salem workshop', pos: 'left-[8%] bottom-[24%]', line: 'right' },
    { title: `${years}-year warranty`, body: 'Frame and joints covered', pos: 'right-[8%] bottom-[28%]', line: 'left' },
  ] as const;

  useEffect(() => {
    const el = section.current;
    const host = mount.current;
    if (!el || !host) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFallback(true);
      setStage(labels.length + 1);
      return;
    }
    let disposed = false;
    let cleanup = () => {};
    const io = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        try {
          const THREE = await import('three');
          const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
          const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
          if (disposed) return;

          const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 0.82;
          renderer.shadowMap.enabled = true;
          renderer.shadowMap.type = THREE.PCFSoftShadowMap;
          host.appendChild(renderer.domElement);

          const scene = new THREE.Scene();
          const pmrem = new THREE.PMREMGenerator(renderer);
          scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

          const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
          camera.position.set(0, 1.1, 6.2);

          const key = new THREE.DirectionalLight(0xfff1de, 1.9);
          key.position.set(3, 5, 4);
          key.castShadow = true;
          key.shadow.mapSize.set(1024, 1024);
          key.shadow.radius = 6;
          scene.add(key);
          const rim = new THREE.DirectionalLight(0x8fb0ff, 1.2);
          rim.position.set(-4, 2.5, -3);
          scene.add(rim);

          const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.ShadowMaterial({ opacity: 0.35 }));
          floor.rotation.x = -Math.PI / 2;
          floor.receiveShadow = true;
          scene.add(floor);

          const loader = new GLTFLoader();
          const gltf = await loader.loadAsync('/models/sofa-v2.glb');
          if (disposed) return;
          const model = gltf.scene;
          model.traverse((o) => {
            const m = o as import('three').Mesh;
            if (m.isMesh) {
              m.castShadow = true;
              m.receiveShadow = true;
              // Fabric: less shine, slightly deeper colour, closer to the studio photo.
              const mat = m.material as import('three').MeshStandardMaterial;
              if (mat && 'envMapIntensity' in mat) {
                mat.envMapIntensity = 0.55;
                mat.color?.multiplyScalar(0.86);
              }
            }
          });
          // Centre it, sit it on the floor and size it to about 3.2 units wide.
          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const centre = box.getCenter(new THREE.Vector3());
          const s = 3.2 / Math.max(size.x, size.z);
          model.scale.setScalar(s);
          model.position.set(-centre.x * s, -box.min.y * s, -centre.z * s);
          const pivot = new THREE.Group();
          pivot.add(model);
          scene.add(pivot);
          camera.lookAt(0, (size.y * s) / 2.2, 0);
          setReady(true);

          const resize = () => {
            const w = host.clientWidth;
            const h = host.clientHeight;
            renderer.setSize(w, h, false);
            camera.aspect = w / h;
            camera.position.z = w < 700 ? 8.4 : 6.2;
            camera.updateProjectionMatrix();
          };
          resize();

          let target = 0;
          let shown = 0;
          let mx = 0;
          let running = true;
          let raf = 0;
          let lastStage = -1;
          const measure = () => {
            const r = el.getBoundingClientRect();
            const span = r.height - window.innerHeight;
            target = span > 0 ? clamp(-r.top / span) : 0;
            const st = Math.min(labels.length + 1, Math.floor(target * (labels.length + 1.6)));
            if (st !== lastStage) {
              lastStage = st;
              setStage(st);
            }
          };
          const onMove = (ev: PointerEvent) => {
            mx = (ev.clientX / window.innerWidth - 0.5) * 2;
          };
          const loop = () => {
            raf = 0;
            shown += (target - shown) * 0.08;
            // A full turn and a bit over the section, easing in and out, plus a small lean towards the mouse.
            pivot.rotation.y = -0.6 + ease(shown) * Math.PI * 2.15 + mx * 0.12;
            pivot.position.y = Math.sin(shown * Math.PI) * 0.08;
            camera.position.y = 1.1 + (1 - shown) * 0.5;
            renderer.render(scene, camera);
            if (running) raf = requestAnimationFrame(loop);
          };
          const vis = new IntersectionObserver(([v]) => {
            running = v.isIntersecting;
            if (running && !raf) raf = requestAnimationFrame(loop);
          });
          vis.observe(el);
          measure();
          window.addEventListener('scroll', measure, { passive: true });
          window.addEventListener('resize', resize);
          window.addEventListener('pointermove', onMove, { passive: true });
          raf = requestAnimationFrame(loop);

          cleanup = () => {
            running = false;
            cancelAnimationFrame(raf);
            vis.disconnect();
            window.removeEventListener('scroll', measure);
            window.removeEventListener('resize', resize);
            window.removeEventListener('pointermove', onMove);
            scene.traverse((o) => {
              const m = o as import('three').Mesh;
              if (m.isMesh) {
                m.geometry.dispose();
                const mats = Array.isArray(m.material) ? m.material : [m.material];
                mats.forEach((mt) => mt.dispose());
              }
            });
            pmrem.dispose();
            renderer.dispose();
            renderer.domElement.remove();
          };
        } catch {
          if (!disposed) setFallback(true);
        }
      },
      { rootMargin: '100% 0px' },
    );
    io.observe(el);
    return () => {
      disposed = true;
      io.disconnect();
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const off = data.mrp && data.mrp > data.price ? Math.round(((data.mrp - data.price) / data.mrp) * 100) : 0;
  const done = stage > labels.length;

  return (
    <section ref={section} aria-labelledby="sofa3d-title" className="relative h-[420svh] bg-[#0d1424] text-white">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_58%,#22314f_0%,#0d1424_70%)]" />
        <div className="absolute inset-x-0 top-0 z-10 flex justify-center pt-24 text-center lg:pt-28">
          <div>
            <p className="eyebrow text-[#e0bd7a]">Made to be seen from every side</p>
            <h2 id="sofa3d-title" className="display-lg mt-2 text-white">
              {data.name}
            </h2>
          </div>
        </div>

        <div ref={mount} className={clsx('absolute inset-0 transition-opacity duration-1000 [&>canvas]:h-full [&>canvas]:w-full', ready ? 'opacity-100' : 'opacity-0')} />
        {(fallback || !ready) && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src="/videos/sofa-build-end.jpg"
            alt={data.name}
            className={clsx('absolute left-1/2 top-1/2 w-[min(80vw,52rem)] -translate-x-1/2 -translate-y-[42%] rounded-3xl object-cover transition-opacity duration-700', fallback ? 'opacity-90' : 'opacity-0')}
          />
        )}

        {labels.map((l, i) => (
          <div
            key={l.title}
            className={clsx(
              'absolute z-10 hidden max-w-[15rem] transition-all duration-700 md:block',
              l.pos,
              stage > i && !done ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
            )}
          >
            <div className={clsx('flex items-center gap-3', l.line === 'left' && 'flex-row-reverse text-right')}>
              <div>
                <p className="font-display text-lg leading-tight">{l.title}</p>
                <p className="mt-1 text-[0.82rem] text-white/60">{l.body}</p>
              </div>
              <span className="relative h-px w-16 bg-white/40 lg:w-28">
                <span className={clsx('absolute top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-[#e0bd7a] shadow-[0_0_12px_#e0bd7a]', l.line === 'left' ? 'left-0' : 'right-0')} />
              </span>
            </div>
          </div>
        ))}
        {/* Phones: one label at a time under the sofa */}
        <div className="absolute inset-x-0 bottom-36 z-10 text-center md:hidden">
          {labels.map((l, i) => (
            <p key={l.title} className={clsx('absolute inset-x-0 transition-opacity duration-500', stage === i + 1 && !done ? 'opacity-100' : 'opacity-0')}>
              <span className="font-display text-lg">{l.title}</span>
              <span className="block text-[0.82rem] text-white/60">{l.body}</span>
            </p>
          ))}
        </div>

        <div
          className={clsx(
            'absolute inset-x-0 bottom-10 z-10 flex flex-col items-center gap-4 transition-all duration-700 lg:bottom-14',
            done ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0',
          )}
        >
          <p className="flex items-baseline gap-3">
            <span className="text-2xl font-semibold">{inr(data.price)}</span>
            {data.mrp && data.mrp > data.price && <span className="text-white/50 line-through">{inr(data.mrp)}</span>}
            {off > 0 && <span className="text-[#9be29b]">{off}% off</span>}
          </p>
          <Link
            href={`/products/${data.slug}`}
            tabIndex={done ? undefined : -1}
            className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-ink transition hover:bg-[#e0bd7a]"
          >
            Choose your fabric and colour <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <p className={clsx('absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-[0.72rem] uppercase tracking-[0.25em] text-white/40 transition-opacity', stage === 0 ? 'opacity-100' : 'opacity-0')}>
          Scroll to turn it round
        </p>
      </div>
    </section>
  );
}
