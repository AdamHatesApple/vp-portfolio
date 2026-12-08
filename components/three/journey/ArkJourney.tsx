"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import layout from "./arkLayout.json";
import { finishShader, moteFragment, moteVertex, seaPointFragment, seaSurfaceFragment, seaSurfaceVertex, seaVertex } from "./shaders";
import { STOPS, WAVES, type StopId } from "./stops";

const G = 9.81 / 0.45; // gravity in cubits / s²
const MODEL_URL = "/models/ark.glb";

type Three = typeof import("three");
type V3 = import("three").Vector3;

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }
`;
const skyFragment = /* glsl */ `
  uniform vec3 uInk;
  uniform vec3 uHorizon;
  uniform vec3 uGold;
  uniform float uTime;
  varying vec3 vDir;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  void main() {
    float y = vDir.y;
    vec3 col = mix(uHorizon, uInk, smoothstep(-0.02, 0.45, y));
    // low, slow clouds lit faintly from behind
    vec2 uv = vDir.xz / max(y + 0.15, 0.05) * 1.6 + vec2(uTime * 0.01, 0.0);
    float c = noise(uv) * 0.6 + noise(uv * 2.3) * 0.3 + noise(uv * 5.1) * 0.1;
    col += uGold * 0.05 * smoothstep(0.45, 0.9, c) * smoothstep(0.6, 0.05, y);
    col += uGold * 0.06 * exp(-abs(y) * 14.0);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function waveParams() {
  return WAVES.map(([dx, dz, a, len]) => {
    const n = Math.hypot(dx, dz);
    const k = (2 * Math.PI) / len;
    return { dx: dx / n, dz: dz / n, a, k, w: Math.sqrt(G * k) };
  });
}

/**
 * Noah's Ark journey: the ark sailing the Flood, then a guided walk inside it.
 * The model is built in Blender (blender/build_ark.py) to Genesis 6:15–16.
 * `progress` runs from 0 to stops.length − 1 as the reader scrolls.
 */
export default function ArkJourney({
  stops,
  progress,
  className,
}: {
  stops: StopId[];
  progress: MutableRefObject<number>;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const key = stops.join(",");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const order = (key ? key.split(",") : ["sail"]) as StopId[];
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const [THREE, { GLTFLoader }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }, { RoomEnvironment }] =
        await Promise.all([
          import("three"),
          import("three/examples/jsm/loaders/GLTFLoader.js"),
          import("three/examples/jsm/postprocessing/EffectComposer.js"),
          import("three/examples/jsm/postprocessing/RenderPass.js"),
          import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
          import("three/examples/jsm/postprocessing/OutputPass.js"),
          import("three/examples/jsm/postprocessing/ShaderPass.js"),
          import("three/examples/jsm/environments/RoomEnvironment.js"),
        ]);
      const gltf = await new GLTFLoader().loadAsync(MODEL_URL).catch(() => null);
      if (disposed || !gltf) return;

      const small = window.matchMedia("(max-width: 768px)").matches;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      } catch {
        return;
      }
      const pixelRatio = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75);
      renderer.setPixelRatio(pixelRatio);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.localClippingEnabled = true;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText =
        "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.8s cubic-bezier(0.16,1,0.3,1)";

      const ink = new THREE.Color("#0b0b0d");
      const fogColor = new THREE.Color("#15161a");
      const gold = new THREE.Color("#d2ab62");
      const paper = new THREE.Color("#f3ecdf");

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(fogColor, 0.0009);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = env;
      scene.environmentIntensity = 0.28;

      const camera = new THREE.PerspectiveCamera(34, 1, 0.3, 9000);

      // sky
      const skyU = { uInk: { value: ink }, uHorizon: { value: new THREE.Color("#22232a") }, uGold: { value: gold }, uTime: { value: 0 } };
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(6000, 32, 16),
        new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false, fog: false }),
      );
      scene.add(sky);

      // lights
      const moon = new THREE.DirectionalLight("#b9c6dc", 2.4);
      moon.position.set(-400, 600, -500);
      scene.add(moon);
      const rim = new THREE.DirectionalLight("#e3b877", 0.9);
      rim.position.set(600, 200, 500);
      scene.add(rim);
      const lantern = new THREE.PointLight("#ffd9a8", 0, 80, 1.3); // an explorer's lantern near the camera (illustrative)
      scene.add(lantern);

      // --- Sea ----------------------------------------------------------------
      const waves = waveParams();
      const seaU = {
        uTime: { value: 0 },
        uTravel: { value: 0 },
        uStorm: { value: 1 },
        uWaves: { value: waves.map((w) => new THREE.Vector4(w.dx, w.dz, w.a, w.k)) },
        uOmega: { value: waves.map((w) => w.w) },
        uPixelRatio: { value: pixelRatio },
        uGold: { value: gold },
        uPaper: { value: paper },
        uInk: { value: new THREE.Color("#07080a") },
        uFog: { value: fogColor },
        uCamera: { value: new THREE.Vector3() },
        uArkInv: { value: new THREE.Matrix4() },
      };
      const spacing = small ? 6 : 3.6;
      const span = 1500;
      const count = Math.floor(span / spacing);
      const seaPos = new Float32Array(count * count * 3);
      const seaRand = new Float32Array(count * count);
      for (let i = 0, k = 0; i < count; i++)
        for (let j = 0; j < count; j++, k++) {
          seaPos[k * 3] = -span / 2 + i * spacing + (Math.random() - 0.5) * spacing * 0.8;
          seaPos[k * 3 + 2] = -span / 2 + j * spacing + (Math.random() - 0.5) * spacing * 0.8;
          seaRand[k] = Math.random();
        }
      const seaGeo = new THREE.BufferGeometry();
      seaGeo.setAttribute("position", new THREE.BufferAttribute(seaPos, 3));
      seaGeo.setAttribute("aRand", new THREE.BufferAttribute(seaRand, 1));
      const seaPoints = new THREE.Points(
        seaGeo,
        new THREE.ShaderMaterial({ uniforms: seaU, vertexShader: seaVertex, fragmentShader: seaPointFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      seaPoints.frustumCulled = false;
      scene.add(seaPoints);
      const seaBody = new THREE.Mesh(
        new THREE.PlaneGeometry(span * 1.6, span * 1.6, small ? 140 : 260, small ? 140 : 260).rotateX(-Math.PI / 2),
        new THREE.ShaderMaterial({ uniforms: seaU, vertexShader: seaSurfaceVertex, fragmentShader: seaSurfaceFragment }),
      );
      seaBody.frustumCulled = false;
      scene.add(seaBody);

      let storm = 1;
      let travel = 0;
      const waterHeight = (x: number, z: number, t: number) => {
        let h = 0;
        for (const w of waves) h += w.a * storm * Math.sin(w.k * (w.dx * (x + travel) + w.dz * z) - w.w * t);
        return h;
      };

      // --- Ark ------------------------------------------------------------------
      const ark = new THREE.Group();
      scene.add(ark);
      const model = gltf.scene;
      ark.add(model);
      const byName = (n: string) => model.getObjectByName(n);
      const planeSide = new THREE.Plane(new THREE.Vector3(0, 0, 1), 40); // keeps z ≥ −40
      const planeRoof = new THREE.Plane(new THREE.Vector3(0, -1, 0), 80); // keeps y ≤ 80
      const sideWorld = new THREE.Plane();
      const roofWorld = new THREE.Plane();
      const clip = (name: string, planes: import("three").Plane[]) => {
        byName(name)?.traverse((o) => {
          const mesh = o as import("three").Mesh;
          if (!mesh.isMesh) return;
          const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => {
            const c = m.clone();
            c.clippingPlanes = planes;
            c.clipShadows = true;
            c.side = THREE.DoubleSide;
            return c;
          });
          mesh.material = Array.isArray(mesh.material) ? mats : mats[0];
        });
      };
      // baked light (Blender Cycles): lamps, the light from the opening, soft shadows
      const texLoader = new THREE.TextureLoader();
      const lightmaps = await Promise.all(
        (layout.lightmaps || []).map((name: string) =>
          texLoader
            .loadAsync(`/models/lightmaps/${name}.webp`)
            .then((tex) => {
              tex.flipY = false;
              tex.channel = 1;
              tex.colorSpace = THREE.SRGBColorSpace;
              return [name, tex] as const;
            })
            .catch(() => null),
        ),
      );
      const baked = lightmaps.filter(Boolean).length > 0;
      for (const entry of lightmaps) {
        if (!entry) continue;
        const [name, tex] = entry;
        byName(name)?.traverse((o) => {
          const mesh = o as import("three").Mesh;
          if (!mesh.isMesh || !mesh.geometry.getAttribute("uv1")) return;
          const apply = (m: import("three").Material) => {
            const c = (m.userData.lm ? m : m.clone()) as import("three").MeshStandardMaterial;
            c.lightMap = tex;
            c.lightMapIntensity = (layout.lightmapScale || 4) * 2.2;
            c.userData.lm = true;
            return c;
          };
          mesh.material = Array.isArray(mesh.material) ? mesh.material.map(apply) : apply(mesh.material);
        });
      }
      clip("Hull_Starboard", [sideWorld]);
      clip("Door", [sideWorld]);
      clip("Roof", [roofWorld]);
      clip("Hatch", [roofWorld]);
      clip("Light_Band", [roofWorld]);
      model.traverse((o) => {
        const mesh = o as import("three").Mesh;
        if (mesh.isMesh) mesh.frustumCulled = true;
      });
      if (disposed) return;
      const door = byName("Door");
      const hatch = byName("Hatch");

      // the one-cubit opening under the roof lets in a pale light (one reading of Gen 6:16)
      const bandMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 1.02, 0.9), transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
      for (const side of [-1, 1]) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(layout.L - 2, 0.8), bandMat);
        strip.position.set(0, layout.wallTop + 0.5, side * (layout.B / 2 - 0.2));
        ark.add(strip);
      }

      // creatures: glowing motes in the stalls (abstract; Gen 6:19–20, 7:2–3)
      const rooms = layout.rooms;
      const perRoom = small ? 10 : 22;
      const mPos = new Float32Array(rooms.length * perRoom * 3);
      const mRand = new Float32Array(rooms.length * perRoom * 4);
      rooms.forEach((r, i) => {
        for (let k = 0; k < perRoom; k++) {
          const idx = i * perRoom + k;
          mPos[idx * 3] = r.x + (Math.random() - 0.5) * r.sx * 0.8;
          mPos[idx * 3 + 1] = r.z + 0.6 + Math.random() * 2.6;
          mPos[idx * 3 + 2] = -(r.y + (Math.random() - 0.5) * r.sy * 0.8);
        }
      });
      for (let i = 0; i < mRand.length; i++) mRand[i] = Math.random();
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute("position", new THREE.BufferAttribute(mPos, 3));
      moteGeo.setAttribute("aRand", new THREE.BufferAttribute(mRand, 4));
      const moteU = { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(1.0, 0.86, 0.6) } };
      const motes = new THREE.Points(
        moteGeo,
        new THREE.ShaderMaterial({ uniforms: moteU, vertexShader: moteVertex, fragmentShader: moteFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      motes.frustumCulled = false;
      ark.add(motes);

      // eight people (Gen 7:13): eight warm lights gathered on the top level (placement illustrative)
      const people = new Float32Array(8 * 3);
      const pRand = new Float32Array(8 * 4);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        people.set([96 + Math.cos(a) * 4.5, 22.6 + Math.random() * 0.6, -6 + Math.sin(a) * 3.2], i * 3);
      }
      for (let i = 0; i < pRand.length; i++) pRand[i] = Math.random() * 0.2 + 0.8;
      const peopleGeo = new THREE.BufferGeometry();
      peopleGeo.setAttribute("position", new THREE.BufferAttribute(people, 3));
      peopleGeo.setAttribute("aRand", new THREE.BufferAttribute(pRand, 4));
      const peopleU = { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio * 2.4 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(1.4, 0.95, 0.55) } };
      const peopleMotes = new THREE.Points(
        peopleGeo,
        new THREE.ShaderMaterial({ uniforms: peopleU, vertexShader: moteVertex, fragmentShader: moteFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      peopleMotes.frustumCulled = false;
      ark.add(peopleMotes);
      // fill lights for the cutaway, one per level
      const deckLights = layout.decks.map((y) => {
        const l = new THREE.PointLight("#ffcf98", 0, 110, 1.2);
        l.position.set(-70, y + 6, 4);
        ark.add(l);
        return l;
      });

      // dust hanging in the lamplight around the viewer
      const DUST = small ? 300 : 900;
      const dustPos = new Float32Array(DUST * 3);
      const dustRand = new Float32Array(DUST * 4);
      for (let i = 0; i < DUST; i++) dustPos.set([(Math.random() - 0.5) * 40, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 30], i * 3);
      for (let i = 0; i < dustRand.length; i++) dustRand[i] = Math.random() * 0.35;
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
      dustGeo.setAttribute("aRand", new THREE.BufferAttribute(dustRand, 4));
      const dustU = { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio * 0.45 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(1.0, 0.8, 0.55) } };
      const dust = new THREE.Points(
        dustGeo,
        new THREE.ShaderMaterial({ uniforms: dustU, vertexShader: moteVertex, fragmentShader: moteFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      dust.frustumCulled = false;
      scene.add(dust);

      // the dove (Gen 8:8–12)
      const doveGeo = new THREE.BufferGeometry();
      doveGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3));
      doveGeo.setAttribute("aRand", new THREE.BufferAttribute(new Float32Array([0.5, 0.5, 1, 1]), 4));
      const doveU = { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio * 6 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(1.6, 1.6, 1.5) } };
      const dove = new THREE.Points(
        doveGeo,
        new THREE.ShaderMaterial({ uniforms: doveU, vertexShader: moteVertex, fragmentShader: moteFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      dove.frustumCulled = false;
      scene.add(dove);

      // dimension lines (Gen 6:15)
      const dimMat = new THREE.LineBasicMaterial({ color: new THREE.Color(2.0, 1.55, 0.75), transparent: true, opacity: 0, depthTest: false });
      const dims: number[] = [];
      const seg = (a: number[], b: number[]) => dims.push(...a, ...b);
      const yTop = 44;
      const zNear = -layout.B / 2 - 6;
      seg([-150, yTop, zNear], [150, yTop, zNear]);
      seg([-150, yTop - 3, zNear], [-150, yTop + 3, zNear]);
      seg([150, yTop - 3, zNear], [150, yTop + 3, zNear]);
      seg([156, 0, zNear], [156, 30, zNear]);
      seg([153, 0, zNear], [159, 0, zNear]);
      seg([153, 30, zNear], [159, 30, zNear]);
      seg([-156, 0, -25], [-156, 0, 25]);
      seg([-156, -3, -25], [-156, 3, -25]);
      seg([-156, -3, 25], [-156, 3, 25]);
      const dimGeo = new THREE.BufferGeometry();
      dimGeo.setAttribute("position", new THREE.Float32BufferAttribute(dims, 3));
      const dimLines = new THREE.LineSegments(dimGeo, dimMat);
      dimLines.renderOrder = 5;
      ark.add(dimLines);

      // --- Post-processing ----------------------------------------------------
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.6, 0.72);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      const finish = new ShaderPass(finishShader);
      composer.addPass(finish);

      // --- Pointer ----------------------------------------------------------
      const ndc = new THREE.Vector2();
      const look = new THREE.Vector2();
      const onMove = (e: PointerEvent) => {
        ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      let wide = true;
      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
        composer.setSize(width, height);
        camera.aspect = width / Math.max(height, 1);
        wide = width > 900;
        // keep the subject clear of the text column on the left
        if (wide) camera.setViewOffset(width, height, -width * 0.14, 0, width, height);
        else camera.setViewOffset(width, height, 0, height * 0.12, width, height);
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);
      let visible = true;
      const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
      io.observe(host);

      // --- Motion ------------------------------------------------------------
      const timer = new THREE.Timer();
      timer.connect(document);
      let time = 0;
      let shown = 0;
      const last = order.length - 1;
      const rest = new THREE.Matrix4();
      const live = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const tmpA = new THREE.Vector3();
      const tmpB = new THREE.Vector3();
      const camPos = new THREE.Vector3();
      const camLook = new THREE.Vector3();
      const v = (a: [number, number, number], out: V3) => out.set(a[0], a[1], a[2]);
      const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
      const mix = (a: number, b: number, t: number) => a + (b - a) * t;

      const frame = () => {
        timer.update();
        if (!visible || document.hidden) return;
        const realDt = Math.min(timer.getDelta(), 0.25);
        const dt = Math.min(realDt, 1 / 30);
        if (!reduced) time += dt;

        const p = THREE.MathUtils.clamp(progress.current, 0, last);
        shown += (p - shown) * (1 - Math.exp(-realDt * 5));
        const i0 = Math.min(Math.floor(shown), Math.max(last - 1, 0));
        const i1 = Math.min(i0 + 1, last);
        const t = last === 0 ? 0 : smooth(THREE.MathUtils.clamp(shown - i0, 0, 1));
        const A = STOPS[order[i0]];
        const Bs = STOPS[order[i1]];
        const k = (f: (s: typeof A) => number) => mix(f(A), f(Bs), t);
        const weight = (id: StopId) => order.reduce((w, s, i) => (s === id ? Math.max(w, 1 - Math.min(Math.abs(shown - i), 1)) : w), 0);

        const inside = k((s) => s.inside);
        const cut = k((s) => s.cut);
        storm = k((s) => s.sea);
        travel += dt * 9; // the ark drifts on; the sea flows past

        // ark motion: heave, roll and pitch from the water under it
        const t0 = time;
        const hc = waterHeight(0, 0, t0);
        const hb = waterHeight(120, 0, t0);
        const hs = waterHeight(-120, 0, t0);
        const hp = waterHeight(0, 22, t0);
        const hq = waterHeight(0, -22, t0);
        const calm = 1 - inside * 0.6;
        const pitch = Math.atan2(hb - hs, 240) * calm;
        const roll = Math.atan2(hp - hq, 44) * calm * 1.4;
        rest.makeTranslation(0, -layout.waterline, 0);
        e.set(roll, 0, -pitch);
        q.setFromEuler(e);
        live.compose(new THREE.Vector3(0, -layout.waterline + hc * 0.8 * calm, 0), q, new THREE.Vector3(1, 1, 1));
        ark.matrixAutoUpdate = false;
        ark.matrix.copy(live);
        ark.matrixWorldNeedsUpdate = true;
        ark.updateMatrixWorld(true);

        // camera: between the sea's frame and the ark's frame
        v(A.pos, tmpA).lerp(v(Bs.pos, tmpB), t);
        camPos.copy(tmpA).applyMatrix4(rest).lerp(tmpA.clone().applyMatrix4(live), inside);
        v(A.look, tmpA).lerp(v(Bs.look, tmpB), t);
        camLook.copy(tmpA).applyMatrix4(rest).lerp(tmpA.clone().applyMatrix4(live), inside);
        look.lerp(ndc, 1 - Math.exp(-realDt * 2.5));
        const sway = inside > 0.9 ? 1.2 : 8;
        camPos.x += look.x * sway;
        camPos.y += look.y * sway * 0.5;
        // outside, the camera rides a boat on the same sea
        camPos.y += waterHeight(camPos.x, camPos.z, time) * 0.4 * (1 - inside);
        camera.position.copy(camPos);
        camera.lookAt(camLook);
        camera.fov = k((s) => s.fov) + (wide ? 0 : 12);
        camera.updateProjectionMatrix();

        // cutaway planes (in the ark's frame, then to world)
        const zc = mix(-40, -24.3, cut);
        const yc = mix(80, layout.wallTop - 0.2, cut);
        planeSide.set(new THREE.Vector3(0, 0, 1), -zc);
        planeRoof.set(new THREE.Vector3(0, -1, 0), yc);
        sideWorld.copy(planeSide).applyMatrix4(ark.matrixWorld);
        roofWorld.copy(planeRoof).applyMatrix4(ark.matrixWorld);

        // door (Gen 7:16) and window hatch (Gen 8:6)
        if (door) door.rotation.x = -(1 - k((s) => s.door)) * 1.3;
        if (hatch) hatch.rotation.x = k((s) => s.hatch) * 1.15;

        // lights inside
        const interior = k((s) => s.lamp);
        lantern.position.copy(camPos).add(new THREE.Vector3(0, -1.6, 0));
        lantern.intensity = (baked ? 6 : 55) * interior;
        scene.environmentIntensity = mix(0.5, 0.02, interior);
        moon.intensity = mix(2.4, 0.5, interior);
        moteU.uOpacity.value = interior * (0.35 + weight("creatures") * 0.65);
        peopleU.uOpacity.value = interior * weight("eight") * 1.0;
        deckLights.forEach((l) => (l.intensity = (baked ? 0 : 150) * cut));
        dimMat.opacity = weight("measure");
        bandMat.opacity = 0.12 + interior * 0.25;
        (scene.fog as import("three").FogExp2).density = mix(0.0009, 0.004, interior);

        // the dove flies out from the open window and circles back
        const dw = weight("window");
        doveU.uOpacity.value = dw;
        if (dw > 0.01) {
          const a = time * 0.45;
          tmpA.set(Math.cos(a) * 70 + 20, 52 + Math.sin(a * 2) * 10, Math.sin(a) * 55 - 30).applyMatrix4(live);
          dove.geometry.attributes.position.setXYZ(0, tmpA.x, tmpA.y, tmpA.z);
          dove.geometry.attributes.position.needsUpdate = true;
        }

        const trans = Math.sin(Math.PI * THREE.MathUtils.clamp(shown - i0, 0, 1)) * (last ? 1 : 0);
        seaU.uTime.value = time;
        seaU.uTravel.value = travel;
        seaU.uStorm.value = storm;
        seaU.uCamera.value.copy(camera.position);
        seaU.uArkInv.value.copy(ark.matrixWorld).invert();
        // in the cutaway the sea drops away so all three levels can be seen (a diagram, not physics)
        seaPoints.position.set(Math.round(camera.position.x / spacing) * spacing, -cut * 30, Math.round(camera.position.z / spacing) * spacing);
        seaBody.position.copy(seaPoints.position);
        skyU.uTime.value = time;
        moteU.uTime.value = time;
        peopleU.uTime.value = time;
        doveU.uTime.value = time;
        dustU.uTime.value = time;
        dustU.uOpacity.value = interior * 0.5;
        dust.position.copy(camera.position);
        sky.position.copy(camera.position);
        finish.uniforms.uTime.value = time;
        finish.uniforms.uTrans.value = trans * 0.35;
        bloom.strength = 0.45 + interior * 0.25;
        composer.render();
      };

      frame();
      requestAnimationFrame(() => (renderer.domElement.style.opacity = "1"));
      renderer.setAnimationLoop(frame);

      cleanup = () => {
        renderer.setAnimationLoop(null);
        timer.dispose();
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        scene.traverse((o) => {
          const mesh = o as import("three").Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as import("three").Material | import("three").Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose();
        });
        env.dispose();
        pmrem.dispose();
        composer.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
      void (THREE as Three);
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [key, progress]);

  return <div ref={hostRef} aria-hidden className={className} />;
}
