'use client';

import { useEffect, useRef } from 'react';

/**
 * Cinematic 3D backdrop (About "people behind it", sign-in and sign-up): teak pillars rise in
 * rings around the centre like an amphitheatre, each crowned with a glowing gold cap when it
 * finishes growing, gold sparks drift up, a beam of light sweeps across a glossy floor.
 * `progress` (0→1) is read every frame and drives how far the pillars have grown.
 */
export function GrowField3D({ progress }: { progress: React.RefObject<number> }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import('three');
      if (disposed) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      el.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x120e0b, 0.034);
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);

      scene.add(new THREE.HemisphereLight(0xffe2b8, 0x1a120c, 0.7));
      const key = new THREE.DirectionalLight(0xffd9a0, 2.6);
      key.position.set(-10, 18, 8);
      scene.add(key);
      const red = new THREE.PointLight(0xd0452f, 220, 45, 1.6);
      red.position.set(14, 5, -10);
      scene.add(red);
      const gold = new THREE.PointLight(0xe0b36a, 260, 40, 1.6);
      gold.position.set(-8, 4, 0);
      scene.add(gold);
      // the sweeping beam
      const beam = new THREE.SpotLight(0xfff0d0, 900, 80, 0.22, 0.6, 1.4);
      beam.position.set(0, 24, 6);
      scene.add(beam, beam.target);

      // Pillars in rings around a clear centre: short in front, towering at the back.
      const cells: { x: number; z: number; h: number; d: number; ring: number }[] = [];
      const RINGS = 9;
      for (let ring = 0; ring < RINGS; ring++) {
        const radius = 7 + ring * 1.35;
        const n = Math.round(radius * 3.1);
        for (let k = 0; k < n; k++) {
          // an arc that opens toward the camera
          const a = Math.PI * (0.02 + (k / (n - 1)) * 0.96);
          const x = Math.cos(a) * radius;
          const z = -Math.sin(a) * radius - 4;
          const rnd = Math.abs(Math.sin(ring * 91.7 + k * 12.9898) * 43758.5453) % 1;
          const back = Math.sin(a); // 1 behind the centre, 0 at the sides
          const h = 0.6 + ring * 0.75 + back * ring * 0.55 + rnd * 1.8;
          cells.push({ x, z, h, d: ring + rnd * 0.8, ring });
        }
      }
      const count = cells.length;
      const geo = new THREE.BoxGeometry(0.82, 1, 0.82);
      geo.translate(0, 0.5, 0);
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.15 });
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      const woods = [0x7a4a2a, 0x9a6438, 0xb57d48, 0x6a3f24, 0xc9955a].map((c) => new THREE.Color(c));
      cells.forEach((c, k) => mesh.setColorAt(k, woods[Math.floor((Math.abs(Math.sin(k * 7.13)) * 999) % woods.length)]));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);

      // glowing gold caps, lit once a pillar is fully grown
      const capGeo = new THREE.BoxGeometry(0.86, 0.06, 0.86);
      const capMat = new THREE.MeshBasicMaterial({ color: 0xf2c46d, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
      const caps = new THREE.InstancedMesh(capGeo, capMat, count);
      scene.add(caps);

      // glossy floor
      const floor = new THREE.Mesh(new THREE.CircleGeometry(80, 64), new THREE.MeshStandardMaterial({ color: 0x1a130e, roughness: 0.22, metalness: 0.55 }));
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);
      // warm glow pool at the centre
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(7, 48),
        new THREE.MeshBasicMaterial({ color: 0xc49a52, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, 0.01, -4);
      scene.add(pool);

      // rising gold sparks
      const SPARKS = 420;
      const sparkPos = new Float32Array(SPARKS * 3);
      const sparkSeed = new Float32Array(SPARKS);
      for (let s = 0; s < SPARKS; s++) {
        sparkPos[s * 3] = (Math.random() - 0.5) * 34;
        sparkPos[s * 3 + 1] = Math.random() * 14;
        sparkPos[s * 3 + 2] = -Math.random() * 20 + 2;
        sparkSeed[s] = Math.random();
      }
      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
      const sparkMat = new THREE.PointsMaterial({ color: 0xffd58a, size: 0.09, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
      const sparks = new THREE.Points(sparkGeo, sparkMat);
      scene.add(sparks);

      const m = new THREE.Matrix4();
      const maxD = Math.max(...cells.map((c) => c.d));
      let shown = 0;
      let raf = 0;
      let visible = false;

      const resize = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);

      const t0 = performance.now();
      let last = t0;
      const frame = () => {
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const p = progress.current ?? 0;
        shown += (p - shown) * 0.07;
        const time = (now - t0) / 1000;

        for (let k = 0; k < count; k++) {
          const c = cells[k];
          // rings rise one after another, front first
          const start = (c.d / maxD) * 0.62;
          const g = Math.min(1, Math.max(0, (shown * 1.45 - start) / 0.4));
          const e = g < 1 ? 1 - Math.pow(1 - g, 3) * (1 + Math.sin(g * Math.PI) * 0.0) : 1;
          const overshoot = g > 0.75 && g < 1 ? Math.sin(((g - 0.75) / 0.25) * Math.PI) * 0.06 : 0;
          const y = Math.max(0.001, c.h * (e + overshoot));
          m.makeScale(1, y, 1);
          m.setPosition(c.x, 0, c.z);
          mesh.setMatrixAt(k, m);
          const lit = g >= 0.98 ? 1 : 0.0001;
          m.makeScale(lit, lit, lit);
          m.setPosition(c.x, y + 0.03, c.z);
          caps.setMatrixAt(k, m);
        }
        mesh.instanceMatrix.needsUpdate = true;
        caps.instanceMatrix.needsUpdate = true;
        capMat.opacity = 0.55 + Math.sin(time * 2) * 0.15 + 0.25;

        const pos = sparkGeo.getAttribute("position");
        for (let s = 0; s < SPARKS; s++) {
          let yv = pos.getY(s) + dt * (0.5 + sparkSeed[s] * 1.2) * (0.3 + shown);
          if (yv > 15) yv = 0;
          pos.setY(s, yv);
          pos.setX(s, pos.getX(s) + Math.sin(time * 0.7 + sparkSeed[s] * 20) * dt * 0.3);
        }
        pos.needsUpdate = true;
        sparkMat.opacity = 0.25 + shown * 0.7;

        beam.target.position.set(Math.sin(time * 0.35) * 14, 0, -8 + Math.cos(time * 0.25) * 4);
        pool.material.opacity = 0.1 + shown * 0.2;

        const orbit = -0.28 + shown * 0.5 + Math.sin(time * 0.12) * 0.05;
        const dist = 21 - shown * 4;
        camera.position.set(Math.sin(orbit) * dist, 4.5 + shown * 4.5, Math.cos(orbit) * dist - 2);
        camera.lookAt(0, 2 + shown * 2.2, -8);
        renderer.render(scene, camera);
        if (visible) raf = requestAnimationFrame(frame);
      };
      const io = new IntersectionObserver(([en]) => {
        visible = en.isIntersecting;
        cancelAnimationFrame(raf);
        last = performance.now();
        if (visible) raf = requestAnimationFrame(frame);
      });
      io.observe(el);

      cleanup = () => {
        io.disconnect();
        ro.disconnect();
        cancelAnimationFrame(raf);
        [geo, capGeo, sparkGeo, floor.geometry, pool.geometry].forEach((g) => g.dispose());
        [mat, capMat, sparkMat, floor.material, pool.material].forEach((x) => x.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [progress]);

  return <div ref={host} aria-hidden className="pointer-events-none absolute inset-0 -z-10" />;
}
