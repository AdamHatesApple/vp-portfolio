"use client";

import { useEffect, useRef } from "react";
import { ARK, buildArk } from "./ark/arkModel";
import {
  WAVE_COUNT,
  gradeShader,
  oceanFragment,
  oceanVertex,
  rainFragment,
  rainVertex,
  skyFragment,
  skyVertex,
  sprayFragment,
  sprayVertex,
} from "./ark/shaders";

/**
 * Noah's Ark in the Flood (Genesis 6–8), as an endless real-time scene.
 *
 * Scale: 1 world unit = 1 cubit. The ark follows Genesis 6:15–16:
 *   300 cubits long, 50 wide, 30 high (≈135 × 22.5 × 13.5 m with a 45 cm cubit),
 *   a box-shaped hull (Hebrew tēvāh, "chest, box"), three decks, a door in the side,
 *   and an opening finished one cubit below the roof.
 *
 * Physics: the hull is a rigid body. Each step the water height under a grid of
 * points on the hull is sampled from the same wave function the ocean shader uses;
 * every submerged column pushes up with ρ·g·area·depth (Archimedes). The sum of
 * those forces and their moments heaves, rolls and pitches the ark. The pointer
 * drives the wind, which pushes on the ark's side above its centre of gravity.
 * It is a simplified model (no fluid simulation), tuned to look right at this scale.
 */

const G = 9.81 / 0.45; // gravity in cubits / s² (45 cm cubit)
const { L, B, H, KEEL, DRAFT } = ARK;

// Directional waves: [dirX, dirZ, amplitude (cubits), wavelength (cubits)]
const WAVES: Array<[number, number, number, number]> = [
  [1, 0.22, 10.5, 640],
  [0.82, 0.58, 6.8, 380],
  [0.3, 1, 4.4, 230],
  [1, -0.5, 2.8, 140],
  [0.55, 0.85, 1.7, 86],
  [-0.3, 1, 1.0, 52],
  [0.9, -0.2, 0.6, 31],
  [0.2, -1, 0.35, 19],
];

function waveParams() {
  return WAVES.slice(0, WAVE_COUNT).map(([dx, dz, a, len]) => {
    const n = Math.hypot(dx, dz);
    const k = (2 * Math.PI) / len;
    return { dx: dx / n, dz: dz / n, a, k, w: Math.sqrt(G * k) };
  });
}

type V3 = import("three").Vector3;

/** Branching lightning bolt (midpoint displacement) as a list of polylines. */
function boltPaths(THREE: typeof import("three"), from: V3, to: V3) {
  const paths: V3[][] = [];
  const grow = (a: V3, b: V3, depth: number, spread: number) => {
    let pts = [a.clone(), b.clone()];
    let off = a.distanceTo(b) * spread;
    for (let gen = 0; gen < 7; gen++) {
      const next: V3[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const mid = pts[i].clone().lerp(pts[i + 1], 0.5);
        mid.x += (Math.random() - 0.5) * off;
        mid.z += (Math.random() - 0.5) * off * 0.6;
        mid.y += (Math.random() - 0.5) * off * 0.25;
        next.push(pts[i], mid);
      }
      next.push(pts[pts.length - 1]);
      pts = next;
      off *= 0.55;
    }
    paths.push(pts);
    if (depth > 0) {
      const branches = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < branches; k++) {
        const start = pts[Math.floor(pts.length * (0.15 + Math.random() * 0.5))];
        const dir = b.clone().sub(a).normalize();
        const end = start.clone().add(
          new THREE.Vector3(dir.x + (Math.random() - 0.5) * 1.4, dir.y * 0.6, dir.z + (Math.random() - 0.5) * 0.6)
            .normalize()
            .multiplyScalar(a.distanceTo(b) * (0.15 + Math.random() * 0.25)),
        );
        grow(start, end, depth - 1, 0.25);
      }
    }
  };
  grow(from, to, 2, 0.2);
  return paths;
}

export default function ArkStorm({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const [THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/postprocessing/EffectComposer.js"),
        import("three/examples/jsm/postprocessing/RenderPass.js"),
        import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
        import("three/examples/jsm/postprocessing/OutputPass.js"),
        import("three/examples/jsm/postprocessing/ShaderPass.js"),
      ]);
      if (disposed) return;

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = window.matchMedia("(max-width: 768px)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
      } catch {
        return;
      }
      const pixelRatio = Math.min(window.devicePixelRatio, small ? 1.25 : 1.5);
      renderer.setPixelRatio(pixelRatio);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.45;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText =
        "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 2.4s cubic-bezier(0.16,1,0.3,1)";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(small ? 48 : 33, 1, 1, 9000);

      const horizon = new THREE.Color("#2a2d34");
      const waves = waveParams();

      // --- Sky ---------------------------------------------------------------
      const skyU = {
        uTime: { value: 0 },
        uFlash: { value: 0 },
        uFlashDir: { value: new THREE.Vector3(0, 0.3, -1) },
        uCloudFlash: { value: 0 },
        uCloudFlashDir: { value: new THREE.Vector3(0.3, 0.4, -1) },
        uWind: { value: new THREE.Vector2() },
        uHorizon: { value: horizon },
        uTop: { value: new THREE.Color("#0a0b0f") },
      };
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(7000, 48, 24),
        new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false }),
      );
      scene.add(sky);

      // --- Ocean (follows the camera; waves are in world space so it is seamless)
      const size = 4200;
      const seg = small ? 220 : 400;
      const oceanU = {
        uTime: { value: 0 },
        uStorm: { value: 1 },
        uWaves: { value: waves.map((w) => new THREE.Vector4(w.dx, w.dz, w.a, w.k)) },
        uOmega: { value: waves.map((w) => w.w) },
        uOrigin: { value: new THREE.Vector2() },
        uCamera: { value: new THREE.Vector3() },
        uFlash: { value: 0 },
        uFlashPos: { value: new THREE.Vector3() },
        uDeep: { value: new THREE.Color("#061014") },
        uShallow: { value: new THREE.Color("#1f3a40") },
        uFoam: { value: new THREE.Color("#e6e2d8") },
        uFog: { value: new THREE.Color("#3a3f49") },
        uHorizon: { value: horizon },
        uWind: { value: new THREE.Vector2() },
        uLampPos: { value: new THREE.Vector3() },
        uLamp: { value: 1 },
      };
      const ocean = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size, seg, seg),
        new THREE.ShaderMaterial({ uniforms: oceanU, vertexShader: oceanVertex, fragmentShader: oceanFragment }),
      );
      ocean.frustumCulled = false;
      scene.add(ocean);

      // --- Light -------------------------------------------------------------
      const hemi = new THREE.HemisphereLight("#7d8798", "#0d1013", 1.1);
      scene.add(hemi);
      const key = new THREE.DirectionalLight("#aab6cc", 1.7);
      key.position.set(-500, 700, 400);
      scene.add(key);
      const rim = new THREE.DirectionalLight("#8fa3c4", 1.6);
      rim.position.set(300, 260, -700);
      scene.add(rim);
      const flashLight = new THREE.DirectionalLight("#eef0ff", 0);
      scene.add(flashLight);

      // --- Ark ---------------------------------------------------------------
      const ark = buildArk(THREE);
      scene.add(ark.group);

      // --- Rain --------------------------------------------------------------
      const drops = small ? 2200 : 6000;
      const base = new Float32Array(drops * 6);
      const end = new Float32Array(drops * 2);
      const len = new Float32Array(drops * 2);
      for (let i = 0; i < drops; i++) {
        const rr = Math.pow(Math.random(), 1.6) * 900; // denser near the camera
        const th = Math.random() * Math.PI * 2;
        const x = Math.cos(th) * rr;
        const z = Math.sin(th) * rr;
        const y = Math.random() * 520;
        const l = 8 + Math.random() * 14;
        for (let e = 0; e < 2; e++) {
          base.set([x, y, z], (i * 2 + e) * 3);
          end[i * 2 + e] = e;
          len[i * 2 + e] = l;
        }
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(drops * 6), 3));
      rainGeo.setAttribute("aBase", new THREE.BufferAttribute(base, 3));
      rainGeo.setAttribute("aEnd", new THREE.BufferAttribute(end, 1));
      rainGeo.setAttribute("aLen", new THREE.BufferAttribute(len, 1));
      const rainU = { uTime: { value: 0 }, uWind: { value: new THREE.Vector2() }, uCenter: { value: new THREE.Vector3() }, uFlash: { value: 0 } };
      const rain = new THREE.LineSegments(
        rainGeo,
        new THREE.ShaderMaterial({ uniforms: rainU, vertexShader: rainVertex, fragmentShader: rainFragment, transparent: true, depthWrite: false }),
      );
      rain.frustumCulled = false;
      scene.add(rain);

      // --- Spray where the sea strikes the hull -----------------------------
      const SPRAY = small ? 500 : 1400;
      const sprayPos = new Float32Array(SPRAY * 3);
      const sprayVel = new Float32Array(SPRAY * 3);
      const sprayLife = new Float32Array(SPRAY);
      const spraySize = new Float32Array(SPRAY);
      for (let i = 0; i < SPRAY; i++) spraySize[i] = 18 + Math.random() * 30;
      const sprayGeo = new THREE.BufferGeometry();
      sprayGeo.setAttribute("position", new THREE.BufferAttribute(sprayPos, 3));
      sprayGeo.setAttribute("aLife", new THREE.BufferAttribute(sprayLife, 1));
      sprayGeo.setAttribute("aSize", new THREE.BufferAttribute(spraySize, 1));
      const sprayU = { uPixelRatio: { value: pixelRatio }, uFlash: { value: 0 } };
      const spray = new THREE.Points(
        sprayGeo,
        new THREE.ShaderMaterial({ uniforms: sprayU, vertexShader: sprayVertex, fragmentShader: sprayFragment, transparent: true, depthWrite: false }),
      );
      spray.frustumCulled = false;
      scene.add(spray);
      let sprayCursor = 0;
      const emit = (x: number, y: number, z: number, vx: number, vy: number, vz: number) => {
        const i = sprayCursor;
        sprayCursor = (sprayCursor + 1) % SPRAY;
        sprayPos.set([x, y, z], i * 3);
        sprayVel.set([vx, vy, vz], i * 3);
        sprayLife[i] = 1;
      };

      // --- Lightning ---------------------------------------------------------
      const boltGroup = new THREE.Group();
      scene.add(boltGroup);
      const boltCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 7.5), transparent: true, opacity: 0, depthWrite: false });
      const boltHalo = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.9, 0.95, 1.6),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const clearBolt = () => {
        boltGroup.children.forEach((c) => (c as import("three").Mesh).geometry.dispose());
        boltGroup.clear();
      };

      // --- Post-processing ---------------------------------------------------
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.65, 0.78);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      const grade = new ShaderPass(gradeShader);
      composer.addPass(grade);

      // --- Rigid body ---------------------------------------------------------
      const mass = L * B * DRAFT; // ρ = 1 per cubic cubit: floats at DRAFT
      const IbodyInv = new THREE.Matrix3()
        .set((mass / 12) * (B * B + H * H), 0, 0, 0, (mass / 12) * (L * L + B * B), 0, 0, 0, (mass / 12) * (L * L + H * H))
        .invert();
      const NX = 12;
      const NZ = 4;
      const cellArea = (L * B) / (NX * NZ);
      const samples: V3[] = [];
      for (let i = 0; i < NX; i++)
        for (let j = 0; j < NZ; j++) samples.push(new THREE.Vector3(-L / 2 + (L / NX) * (i + 0.5), KEEL, -B / 2 + (B / NZ) * (j + 0.5)));
      const prevDepth = new Float32Array(samples.length);

      const body = {
        pos: new THREE.Vector3(0, -(KEEL + DRAFT), 0),
        vel: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        omega: new THREE.Vector3(),
      };
      const v3 = () => new THREE.Vector3();
      const tmp = {
        r: v3(),
        world: v3(),
        pv: v3(),
        f: v3(),
        force: v3(),
        torque: v3(),
        rot: new THREE.Matrix3(),
        rotT: new THREE.Matrix3(),
        Iinv: new THREE.Matrix3(),
        m4: new THREE.Matrix4(),
        dq: new THREE.Quaternion(),
      };

      let storm = 1;
      const waterHeight = (x: number, z: number, t: number) => {
        let h = 0;
        for (const w of waves) h += w.a * storm * Math.sin(w.k * (w.dx * x + w.dz * z) - w.w * t);
        return h;
      };

      // --- Wind from the pointer ---------------------------------------------
      const calm = new THREE.Vector2(0.3, 0.12);
      const wind = calm.clone();
      const windTarget = calm.clone();
      let last: { x: number; y: number; t: number } | null = null;
      const onMove = (e: PointerEvent) => {
        const now = performance.now();
        if (last) {
          const dt = Math.max(now - last.t, 8);
          windTarget.set(
            THREE.MathUtils.clamp(((e.clientX - last.x) / dt) * 1.6, -3, 3),
            THREE.MathUtils.clamp(((e.clientY - last.y) / dt) * 1.6, -3, 3),
          );
        }
        last = { x: e.clientX, y: e.clientY, t: now };
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      // --- Lightning control ---------------------------------------------------
      let flash = 0;
      let cloudFlash = 0;
      let nextStrike = 2.2;
      let nextCloud = 1.2;
      const strike = () => {
        clearBolt();
        const side = Math.random() < 0.5 ? -1 : 1;
        const target = new THREE.Vector3(
          camera.position.x + 900 + Math.random() * 1500,
          0,
          camera.position.z - 300 * side - Math.random() * 1600,
        );
        const from = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 500, 1300 + Math.random() * 300, (Math.random() - 0.5) * 300));
        boltPaths(THREE, from, target).forEach((pts, idx) => {
          const curve = new THREE.CatmullRomCurve3(pts);
          const radius = idx === 0 ? 2.2 : 1.0;
          boltGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 2, radius, 4, false), boltCore));
          boltGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length, radius * 5, 6, false), boltHalo));
        });
        flash = 1;
        skyU.uFlashDir.value.copy(from.clone().lerp(target, 0.3).sub(camera.position).normalize());
        oceanU.uFlashPos.value.copy(target).setY(600);
        flashLight.position.copy(from);
      };
      const onClick = (e: MouseEvent) => {
        const r = host.getBoundingClientRect();
        if (r.bottom > 0 && e.clientY >= r.top && e.clientY <= r.bottom) strike();
      };
      window.addEventListener("click", onClick);

      // --- Layout --------------------------------------------------------------
      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
        composer.setSize(width, height);
        camera.aspect = width / Math.max(height, 1);
        // On wide screens, frame the ark in the right half so the title stays clear
        if (width > 900) camera.setViewOffset(width, height, -width * 0.24, height * 0.1, width, height);
        else camera.clearViewOffset();
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      let visible = true;
      const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
      io.observe(host);

      const timer = new THREE.Timer();
      timer.connect(document);
      let time = 0;
      const camBase = small ? new THREE.Vector3(-380, 0, 470) : new THREE.Vector3(-210, 0, 270);
      const lookAt = new THREE.Vector3();
      const up = new THREE.Vector3();
      const Y = new THREE.Vector3(0, 1, 0);
      const lampLocal = new THREE.Vector3(0, KEEL + H - 1.5, 0);

      const step = (dt: number) => {
        time += dt;
        wind.lerp(windTarget, 1 - Math.exp(-dt * 2.5));
        windTarget.lerp(calm, 1 - Math.exp(-dt * 0.7));
        storm = THREE.MathUtils.lerp(storm, 1 + Math.min(wind.length(), 3) * 0.2, 1 - Math.exp(-dt * 0.5));

        const sub = 4;
        const h = dt / sub;
        for (let s = 0; s < sub; s++) {
          const t = time - dt + h * (s + 1);
          tmp.force.set(0, -mass * G, 0);
          tmp.torque.set(0, 0, 0);
          tmp.m4.makeRotationFromQuaternion(body.quat);
          tmp.rot.setFromMatrix4(tmp.m4);

          for (let idx = 0; idx < samples.length; idx++) {
            const sp = samples[idx];
            tmp.r.copy(sp).applyMatrix3(tmp.rot);
            tmp.world.copy(tmp.r).add(body.pos);
            const surface = waterHeight(tmp.world.x, tmp.world.z, t);
            const depth = THREE.MathUtils.clamp(surface - tmp.world.y, 0, H);
            // spray when the sea slams up the hull's outer columns
            if (s === sub - 1) {
              const rise = (depth - prevDepth[idx]) / dt;
              prevDepth[idx] = depth;
              const outer = Math.abs(sp.z) > B / 4 || Math.abs(sp.x) > L / 2 - L / NX;
              if (outer && rise > 4 && depth > 4 && Math.random() < Math.min(rise / 25, 0.9)) {
                const out = tmp.r.clone().setY(0).normalize();
                for (let k = 0; k < 3; k++)
                  emit(
                    tmp.world.x + out.x * 3 + (Math.random() - 0.5) * 20,
                    surface,
                    tmp.world.z + out.z * 3 + (Math.random() - 0.5) * 20,
                    out.x * 8 + wind.x * 14 + (Math.random() - 0.5) * 6,
                    14 + Math.random() * rise * 0.9,
                    out.z * 8 + wind.y * 14 + (Math.random() - 0.5) * 6,
                  );
              }
            }
            if (depth <= 0) continue;
            tmp.pv.copy(body.omega).cross(tmp.r).add(body.vel);
            tmp.f.set(0, G * cellArea * depth, 0); // Archimedes
            tmp.f.addScaledVector(tmp.pv, -cellArea * 2.4 * Math.min(depth / 6, 1)); // water drag
            tmp.force.add(tmp.f);
            tmp.torque.add(tmp.r.clone().cross(tmp.f));
          }

          // wind on the high side of the hull heels the ark
          const windForce = new THREE.Vector3(wind.x, 0, wind.y).multiplyScalar(mass * 2.5);
          const windArm = new THREE.Vector3(0, 14, 0).applyMatrix3(tmp.rot);
          tmp.torque.add(windArm.cross(windForce));
          tmp.force.addScaledVector(windForce, 0.2);

          // the flood rages but the ark is not overturned: beyond ~35° an extra righting moment
          up.set(0, 1, 0).applyQuaternion(body.quat);
          const tilt = Math.acos(THREE.MathUtils.clamp(up.y, -1, 1));
          if (tilt > 0.6) tmp.torque.addScaledVector(up.clone().cross(Y).normalize(), (tilt - 0.6) * mass * 2500);

          // soft mooring and heading (keeps it in frame; not physics)
          tmp.force.x += -body.pos.x * mass * 0.05 - body.vel.x * mass * 0.6;
          tmp.force.z += -body.pos.z * mass * 0.05 - body.vel.z * mass * 0.6;
          const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(body.quat);
          tmp.torque.y += -Math.atan2(-fwd.z, fwd.x) * mass * 4000 - body.omega.y * mass * 3000;

          body.vel.addScaledVector(tmp.force, h / mass);
          body.pos.addScaledVector(body.vel, h);
          tmp.rotT.copy(tmp.rot).transpose();
          tmp.Iinv.copy(tmp.rot).multiply(IbodyInv).multiply(tmp.rotT);
          body.omega.multiplyScalar(1 - 0.35 * h);
          body.omega.add(tmp.torque.applyMatrix3(tmp.Iinv).multiplyScalar(h));
          body.omega.clampLength(0, 1.2);
          const angle = body.omega.length() * h;
          if (angle > 0) {
            tmp.dq.setFromAxisAngle(body.omega.clone().normalize(), angle);
            body.quat.premultiply(tmp.dq).normalize();
          }
        }
        if (!Number.isFinite(body.pos.y) || Math.abs(body.pos.y) > 200) {
          body.pos.set(0, -(KEEL + DRAFT), 0);
          body.vel.set(0, 0, 0);
          body.omega.set(0, 0, 0);
          body.quat.identity();
        }
        ark.group.position.copy(body.pos);
        ark.group.quaternion.copy(body.quat);

        // spray particles
        for (let i = 0; i < SPRAY; i++) {
          if (sprayLife[i] <= 0) continue;
          sprayVel[i * 3 + 1] -= G * 0.6 * dt;
          sprayPos[i * 3] += sprayVel[i * 3] * dt;
          sprayPos[i * 3 + 1] += sprayVel[i * 3 + 1] * dt;
          sprayPos[i * 3 + 2] += sprayVel[i * 3 + 2] * dt;
          sprayLife[i] = Math.max(0, sprayLife[i] - dt * 0.7);
        }
        sprayGeo.attributes.position.needsUpdate = true;
        sprayGeo.attributes.aLife.needsUpdate = true;

        // lightning timing
        nextStrike -= dt;
        if (nextStrike <= 0) {
          strike();
          nextStrike = 4 + Math.random() * 7;
        }
        nextCloud -= dt;
        if (nextCloud <= 0) {
          cloudFlash = 1;
          skyU.uCloudFlashDir.value.set(Math.random() * 2 - 0.5, 0.25 + Math.random() * 0.3, -1 + Math.random() * 0.8).normalize();
          nextCloud = 1.5 + Math.random() * 4;
        }
        flash = Math.max(0, flash - dt * 1.8);
        cloudFlash = Math.max(0, cloudFlash - dt * 3);
        const flicker = flash > 0 ? flash * (0.55 + 0.45 * Math.abs(Math.sin(time * 47) * Math.sin(time * 13))) : 0;
        boltCore.opacity = flash > 0.45 ? 1 : flash * 2;
        boltHalo.opacity = flicker * 0.5;
        if (flash <= 0 && boltGroup.children.length) clearBolt();

        // lamp light flickering through the opening under the roof
        const lamp = 0.8 + Math.sin(time * 7.3) * 0.08 + Math.sin(time * 2.1) * 0.1;
        ark.lamp.intensity = 9000 * lamp;

        // uniforms
        oceanU.uTime.value = time;
        oceanU.uStorm.value = storm;
        oceanU.uFlash.value = flicker;
        oceanU.uCamera.value.copy(camera.position);
        oceanU.uOrigin.value.set(Math.round(camera.position.x / 50) * 50 + 1300, Math.round(camera.position.z / 50) * 50 - 1300);
        oceanU.uWind.value.copy(wind);
        oceanU.uLampPos.value.copy(lampLocal).applyQuaternion(body.quat).add(body.pos);
        oceanU.uLamp.value = lamp;
        skyU.uTime.value = time;
        skyU.uFlash.value = flicker;
        skyU.uCloudFlash.value = cloudFlash;
        skyU.uWind.value.copy(wind);
        rainU.uTime.value = time;
        rainU.uWind.value.copy(wind);
        rainU.uFlash.value = flicker;
        rainU.uCenter.value.copy(camera.position);
        sprayU.uFlash.value = flicker;
        flashLight.intensity = flicker * 7;
        hemi.intensity = 1.1 + flicker * 2.2 + cloudFlash * 0.4;
        grade.uniforms.uTime.value = time;
        grade.uniforms.uFlash.value = flicker;
        bloom.strength = 0.5 + flicker * 0.9;

        // camera: as if filmed from a boat riding the same sea
        const cx = camBase.x + Math.sin(time * 0.07) * 40;
        const cz = camBase.z + Math.cos(time * 0.05) * 30;
        const sea = waterHeight(cx, cz, time);
        camera.position.set(cx, 58 + sea * 0.5, cz);
        lookAt.set(body.pos.x + 20, body.pos.y * 0.4 + 2 + sea * 0.12, body.pos.z);
        camera.lookAt(lookAt);
        camera.rotateZ(Math.sin(time * 0.41) * 0.012 + wind.x * 0.006);
      };

      const render = () => composer.render();
      const frame = () => {
        timer.update();
        if (!visible || document.hidden) return;
        step(Math.min(timer.getDelta(), 1 / 30));
        render();
      };

      for (let i = 0; i < 150; i++) step(1 / 60); // let the hull settle before showing it
      render();
      requestAnimationFrame(() => (renderer.domElement.style.opacity = "1"));
      if (!reduced) renderer.setAnimationLoop(frame);

      cleanup = () => {
        renderer.setAnimationLoop(null);
        timer.dispose();
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("click", onClick);
        clearBolt();
        scene.traverse((o) => {
          const mesh = o as import("three").Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as import("three").Material | import("three").Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        });
        ark.dispose();
        boltCore.dispose();
        boltHalo.dispose();
        composer.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={hostRef} aria-hidden className={className} />;
}
