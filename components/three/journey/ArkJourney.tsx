"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import layout from "./arkLayout.json";
import { finishShader, moteFragment, moteVertex } from "./shaders";
import { createArarat } from "./ararat";
import { OUTRO, STOPS, type StopId } from "./stops";
import { createStorm } from "./storm";
import type { StormAudio } from "./stormAudio";

const MODEL_URL = "/models/ark.glb";

type Three = typeof import("three");
type V3 = import("three").Vector3;

/**
 * Noah's Ark journey: the ark sailing the Flood, then a guided walk inside it.
 * The model is built in Blender (blender/build_ark.py) to Genesis 6:15–16.
 * `progress` runs from 0 to stops.length − 1 as the reader scrolls.
 */
export default function ArkJourney({
  stops,
  progress,
  className,
  audio,
}: {
  stops: StopId[];
  progress: MutableRefObject<number>;
  className?: string;
  /** the storm's sound, when the page has it */
  audio?: MutableRefObject<StormAudio | null>;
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

      const fogColor = new THREE.Color("#1a1d22");

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(fogColor.clone(), 0.0009);
      const warmFog = new THREE.Color("#1d140c");
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = env;
      scene.environmentIntensity = 0.28;

      const camera = new THREE.PerspectiveCamera(34, 1, 0.3, 9000);

      // lights
      const moon = new THREE.DirectionalLight("#b9c6dc", 2.4);
      moon.position.set(500, 420, 650); // behind the ark: rim light through the rain
      scene.add(moon);
      const rim = new THREE.DirectionalLight("#e3b877", 0.35);
      rim.position.set(600, 200, 500);
      scene.add(rim);
      const lantern = new THREE.PointLight("#ffd9a8", 0, 80, 1.3); // an explorer's lantern near the camera (illustrative)
      scene.add(lantern);

      // --- The Flood: ocean, sky, rain, spray, lightning ---------------------
      const hullOutline = layout.hull.outline as number[][];
      const storm = createStorm(THREE, scene, {
        small,
        pixelRatio,
        hull: hullOutline.map((p) => p[1]),
        hullRange: [hullOutline[0][0], hullOutline[hullOutline.length - 1][0]],
        onStrike: () => audio?.current?.strike(),
      });
      const waterHeight = storm.waterHeight;
      // the mountains of Ararat rise under the ark at the end (Gen 8:4)
      const ararat = order.includes("ararat") ? createArarat(THREE, scene, { small, bed: -layout.waterline + 0.8 }) : null;
      // clear-sky fill for the last scene
      const skyFill = new THREE.HemisphereLight("#bcd6f0", "#6a5644", 0);
      scene.add(skyFill);
      const dayFog = new THREE.Color("#a8bfd2");
      const sunColor = new THREE.Color("#fff0d8");
      const moonColor = new THREE.Color("#b9c6dc");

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
      // outside surfaces keep only a little of the baked lamplight, or the hull glows in the storm
      const outerLm: Array<import("three").MeshStandardMaterial> = [];
      const lmBase = (layout.lightmapScale || 4) * Math.PI * 1.5; // ×π: three's Lambert divides irradiance by π
      for (const entry of lightmaps) {
        if (!entry) continue;
        const [name, tex] = entry;
        byName(name)?.traverse((o) => {
          const mesh = o as import("three").Mesh;
          if (!mesh.isMesh || !mesh.geometry.getAttribute("uv1")) return;
          const apply = (m: import("three").Material) => {
            const c = (m.userData.lm ? m : m.clone()) as import("three").MeshStandardMaterial;
            c.lightMap = tex;
            c.lightMapIntensity = lmBase;
            c.userData.lm = true;
            c.userData.outer = name !== "Interior";
            return c;
          };
          mesh.material = Array.isArray(mesh.material) ? mesh.material.map(apply) : apply(mesh.material);
        });
      }
      // outside, the planks are soaked: darker and with a wet sheen
      model.traverse((o) => {
        const mesh = o as import("three").Mesh;
        if (!mesh.isMesh) return;
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => {
          const sm = m as import("three").MeshStandardMaterial;
          if (sm.userData.wet) return;
          sm.userData.wet = true;
          sm.side = THREE.DoubleSide; // no see-through cracks between planks
          if (sm.name.startsWith("Wood")) {
            sm.color.multiplyScalar(0.55);
            sm.roughness = 0.78;
          } else if (sm.name.startsWith("Pitch") && !sm.name.startsWith("PitchInside")) {
            sm.roughness = 2.2; // multiplies the roughness map: dull, so the seams don't sparkle
          }
          if (sm.normalMap && (sm.name.startsWith("Wood") || sm.name.startsWith("Pitch"))) sm.normalScale.setScalar(0.45);
        });
      });
      clip("Hull_Starboard", [sideWorld]);
      clip("Door", [sideWorld]);
      clip("Roof", [roofWorld]);
      clip("Hatch", [roofWorld]);
      clip("Light_Band", [roofWorld]);
      model.traverse((o) => {
        const mesh = o as import("three").Mesh;
        if (!mesh.isMesh) return;
        mesh.frustumCulled = true;
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => {
          if (m.userData.outer && !outerLm.includes(m as import("three").MeshStandardMaterial)) outerLm.push(m as import("three").MeshStandardMaterial);
        });
      });
      if (disposed) return;
      const door = byName("Door");
      const hatch = byName("Hatch");

      // the skylight (one reading of the tsohar, Gen 6:16) glows with the lamplight inside
      const bandMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.95, 0.5), transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
      const sl = layout.skylight;
      for (const side of [-1, 1]) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(sl.x1 - sl.x0, sl.h * 0.85), bandMat);
        strip.position.set((sl.x0 + sl.x1) / 2, sl.z + sl.h / 2, side * (sl.c + 0.15));
        ark.add(strip);
      }

      // creatures: glowing motes in the stalls (abstract; Gen 6:19–20, 7:2–3)
      const rooms = layout.rooms;
      const perRoom = small ? 12 : 26;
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
      const peopleU = { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio * 5 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(1.4, 0.95, 0.55) } };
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

      // oil-lamp flames: a small flickering flame and a soft halo around each lamp
      const lampList = layout.lamps as number[][];
      const flamePos = new Float32Array(lampList.length * 2 * 3);
      const flameKind = new Float32Array(lampList.length * 2);
      const flameSeed = new Float32Array(lampList.length * 2);
      lampList.forEach(([lx, ly, lz], i) => {
        const seed = Math.random();
        for (let k = 0; k < 2; k++) {
          flamePos.set([lx + 0.4, lz - 0.02 + k * 0.02, -ly], (i * 2 + k) * 3);
          flameKind[i * 2 + k] = k; // 0 flame, 1 halo
          flameSeed[i * 2 + k] = seed;
        }
      });
      const flameGeo = new THREE.BufferGeometry();
      flameGeo.setAttribute("position", new THREE.BufferAttribute(flamePos, 3));
      flameGeo.setAttribute("aKind", new THREE.BufferAttribute(flameKind, 1));
      flameGeo.setAttribute("aSeed", new THREE.BufferAttribute(flameSeed, 1));
      const flameU = { uTime: { value: 0 }, uOpacity: { value: 0 }, uScale: { value: 800 } };
      const flames = new THREE.Points(
        flameGeo,
        new THREE.ShaderMaterial({
          uniforms: flameU,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: /* glsl */ `
            attribute float aKind;
            attribute float aSeed;
            uniform float uTime;
            uniform float uScale;
            varying float vKind;
            varying float vFlick;
            void main() {
              vKind = aKind;
              float t = uTime * (9.0 + aSeed * 4.0) + aSeed * 50.0;
              vFlick = 0.8 + 0.12 * sin(t) + 0.08 * sin(t * 2.7 + 1.3);
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = (aKind < 0.5 ? 0.42 : 3.2) * vFlick * uScale / -mv.z;
            }`,
          fragmentShader: /* glsl */ `
            uniform float uOpacity;
            varying float vKind;
            varying float vFlick;
            void main() {
              vec2 c = gl_PointCoord - 0.5;
              if (vKind < 0.5) {
                // teardrop flame: narrow at the top, bright core
                c.y = -c.y;
                float w = mix(0.28, 0.06, clamp(c.y + 0.5, 0.0, 1.0));
                float d = length(vec2(c.x / w, (c.y + 0.1) * 1.9));
                float a = smoothstep(1.0, 0.2, d);
                vec3 col = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.92, 0.7), smoothstep(0.7, 0.0, d));
                gl_FragColor = vec4(col * 2.2 * vFlick, a * uOpacity);
              } else {
                float d = length(c);
                float a = pow(smoothstep(0.5, 0.0, d), 2.5) * 0.28 * vFlick;
                gl_FragColor = vec4(vec3(1.0, 0.55, 0.2), a * uOpacity);
              }
            }`,
        }),
      );
      flames.frustumCulled = false;
      flames.renderOrder = 3;
      ark.add(flames);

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

      // dimension lines (Gen 6:15): drawn out while the numbers count up to the measure
      const dimMat = new THREE.LineBasicMaterial({ color: new THREE.Color(2.0, 1.55, 0.75), transparent: true, opacity: 0, depthTest: false });
      const yTop = 44;
      const zNear = -layout.B / 2 - 6;
      type Dim = { a: number[]; b: number[]; cubits: number; label: HTMLDivElement; along: string };
      const dimList: Dim[] = [
        { a: [-150, yTop, zNear], b: [150, yTop, zNear], cubits: 300, along: "length", label: document.createElement("div") },
        { a: [-162, 0, zNear], b: [-162, 30, zNear], cubits: 30, along: "height", label: document.createElement("div") },
        { a: [-60, 38, -25], b: [-60, 38, 25], cubits: 50, along: "breadth", label: document.createElement("div") },
      ];
      const dimGeo = new THREE.BufferGeometry();
      dimGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(dimList.length * 3 * 2 * 3), 3));
      const dimLines = new THREE.LineSegments(dimGeo, dimMat);
      dimLines.renderOrder = 5;
      dimLines.frustumCulled = false;
      ark.add(dimLines);
      for (const d of dimList) {
        d.label.style.cssText =
          "position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;opacity:0;font:500 11px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.18em;text-transform:uppercase;color:#d2ab62;text-shadow:0 1px 8px rgba(0,0,0,.8);transform:translate(-50%,-50%);will-change:transform";
        host.appendChild(d.label);
      }
      let measureT = 0;
      const tick = (p: number[], q: number[], arr: Float32Array, o: number) => {
        arr.set(p, o);
        arr.set(q, o + 3);
      };
      const updateDims = (w: number, dt: number) => {
        measureT = w > 0.55 ? measureT + dt : Math.max(0, measureT - dt * 3);
        const arr = dimGeo.attributes.position.array as Float32Array;
        const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
        dimList.forEach((d, i) => {
          // one after another: length, then height, then breadth
          const c = easeOut(THREE.MathUtils.clamp((measureT - i * 0.5) / 1.8, 0, 1));
          const end = d.a.map((v, j) => v + (d.b[j] - v) * c);
          const dir = d.along === "height" ? [3, 0, 0] : [0, 3, 0];
          const base = i * 18;
          tick(d.a, end, arr, base);
          tick(d.a.map((v, j) => v - dir[j]), d.a.map((v, j) => v + dir[j]), arr, base + 6);
          tick(end.map((v, j) => v - dir[j] * c), end.map((v, j) => v + dir[j] * c), arr, base + 12);
          const cub = Math.round(d.cubits * c);
          const m = ((d.cubits * c * 0.45) || 0).toFixed(1);
          d.label.innerHTML = `${cub} cubits<br><span style="opacity:.65">≈ ${m} m</span>`;
          tmpA.set((d.a[0] + end[0]) / 2, (d.a[1] + end[1]) / 2, (d.a[2] + end[2]) / 2);
          if (d.along === "length") tmpA.y += 5;
          if (d.along === "height") tmpA.x -= 9;
          if (d.along === "breadth") tmpA.y += wide ? 5 : -9; // below the line on a phone, clear of the length label
          tmpA.applyMatrix4(ark.matrixWorld).project(camera);
          const r = host.getBoundingClientRect();
          const visible = tmpA.z < 1 && w > 0.01;
          d.label.style.opacity = visible ? String(Math.min(w * 1.5, 1) * Math.min(c * 4, 1)) : "0";
          d.label.style.transform = `translate(${((tmpA.x + 1) / 2) * r.width}px, ${((1 - tmpA.y) / 2) * r.height}px) translate(-50%,-50%)`;
        });
        dimGeo.attributes.position.needsUpdate = true;
      };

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
      let gust = 0;
      const onMove = (e: PointerEvent) => {
        // a fast sweep of the pointer is a gust: the wind is heard to rise with it
        gust = Math.min(1, gust + Math.hypot(e.movementX, e.movementY) / 900);
        ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      // click the sky: lightning
      const onClick = (e: MouseEvent) => {
        const r = host.getBoundingClientRect();
        if (r.bottom > 0 && e.clientY >= r.top && e.clientY <= r.bottom && (e.target as HTMLElement | null)?.closest?.("a,button") == null) storm.strike();
      };
      window.addEventListener("click", onClick);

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
      const maxP = last + (order[last] === "ararat" ? OUTRO : 0);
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

        const p = THREE.MathUtils.clamp(progress.current, 0, maxP);
        shown += (p - shown) * (1 - Math.exp(-realDt * 5));
        // past the last stop: turn round to the rainbow, then the closing pull-back
        const past = Math.max(shown - last, 0);
        const turn = smooth(THREE.MathUtils.clamp(past / 0.9, 0, 1));
        const outro = smooth(THREE.MathUtils.clamp((past - 0.8) / 0.9, 0, 1));
        const i0 = Math.min(Math.floor(shown), Math.max(last - 1, 0));
        const i1 = Math.min(i0 + 1, last);
        const t = last === 0 ? 0 : smooth(THREE.MathUtils.clamp(shown - i0, 0, 1));
        const A = STOPS[order[i0]];
        const Bs = STOPS[order[i1]];
        const k = (f: (s: typeof A) => number) => mix(f(A), f(Bs), t);
        const weight = (id: StopId) => order.reduce((w, s, i) => (s === id ? Math.max(w, 1 - Math.min(Math.abs(shown - i), 1)) : w), 0);

        const inside = k((s) => s.inside);
        const cut = k((s) => s.cut);
        const stormLevel = k((s) => s.sea);
        storm.uniforms.uStorm.value = stormLevel;
        const day = k((s) => s.day ?? 0);
        const land = k((s) => s.land ?? 0);
        const seaDrop = ararat ? ararat.update(land) : 0;

        // ark motion: heave, roll and pitch from the water under it
        const t0 = time;
        const hc = waterHeight(0, 0, t0);
        const hb = (waterHeight(120, 0, t0) + waterHeight(90, 0, t0)) / 2;
        const hs = (waterHeight(-120, 0, t0) + waterHeight(-90, 0, t0)) / 2;
        const hp = waterHeight(0, 22, t0);
        const hq = waterHeight(0, -22, t0);
        const calm = (1 - inside * 0.7) * (1 - land);
        const pitch = Math.atan2(hb - hs, 210) * calm;
        const roll = Math.atan2(hp - hq, 44) * calm * 1.2;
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
        // on a phone the frame is narrow: lean toward the bow so the fin stays in view
        if (!wide) camLook.x += 55 * (1 - inside) * (1 - land);
        // the closing shot: pull far back and up while the title comes in
        if (turn > 0) {
          // circle the ark: from facing the sun to having it at our back
          tmpB.copy(camPos).sub(camLook).applyAxisAngle(tmpA.set(0, 1, 0), -Math.PI * turn);
          camPos.copy(camLook).add(tmpB);
          // then tilt up toward the bow (more in portrait, so its crown is in frame)
          camLook.y += turn * (wide ? 40 : 260);
        }
        if (outro > 0) {
          camPos.sub(camLook).multiplyScalar(1 + outro * 2.6).add(camLook);
          camPos.y += outro * 520;
          camLook.y += outro * 160;
        }
        look.lerp(ndc, 1 - Math.exp(-realDt * 2.5));
        const sway = inside > 0.9 ? 0.8 : 10;
        camPos.x += look.x * sway;
        camPos.y += look.y * sway * 0.5;
        // outside, the camera rides a boat on the same sea
        camPos.y += waterHeight(camPos.x, camPos.z, time) * 0.4 * (1 - inside);
        camera.position.copy(camPos);
        camera.lookAt(camLook);
        // the pointer turns the head: look around, a little, toward where the mouse is
        camera.rotateY(-look.x * mix(0.09, 0.16, inside));
        camera.rotateX(look.y * mix(0.05, 0.1, inside));
        // handheld, storm-tossed camera outside; a slow sway inside
        const shake = stormLevel * (1 - inside) * 0.011 + inside * 0.0015;
        const sn = (f: number, o: number) => Math.sin(time * f + o) * 0.6 + Math.sin(time * f * 2.3 + o * 1.7) * 0.3 + Math.sin(time * f * 5.1 + o * 0.3) * 0.1;
        camera.rotateZ(sn(0.9, 1.0) * shake * 1.6);
        camera.rotateX(sn(1.3, 4.0) * shake);
        camera.rotateY(sn(1.1, 7.0) * shake * 0.7);
        camera.fov = k((s) => s.fov) + (wide ? 0 : 12) + turn * 20; // wider once turned, so the whole bow fits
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
        scene.environmentIntensity = mix(mix(mix(0.12, 0.5, 1 - stormLevel), 0.02, interior), 0.12 + 0.28 * turn, day);
        moon.intensity = mix(mix(mix(1.5, 2.4, 1 - stormLevel), 0.4, interior), 2.6, day);
        moon.color.copy(moonColor).lerp(sunColor, day);
        if (day > 0) moon.position.set(500, 420, 650).lerp(tmpB.copy(storm.uniforms.uSunDir.value).multiplyScalar(900), day);
        rim.intensity = 0.35 * (1 - day);
        skyFill.intensity = day * (0.3 + 0.5 * turn); // backlit ark reads as a silhouette against the sun
        moteU.uOpacity.value = interior * (0.45 + weight("creatures") * 1.1);
        peopleU.uOpacity.value = interior * weight("eight") * 1.0;
        deckLights.forEach((l) => (l.intensity = (baked ? 0 : 150) * cut));
        dimMat.opacity = weight("measure");
        updateDims(weight("measure"), realDt);
        bandMat.opacity = 0.25 + interior * 0.35;
        (scene.fog as import("three").FogExp2).density = mix(mix(mix(0.0005, 0.0017, stormLevel), 0.004, interior), 0.0001, day);

        // the dove flies out from the open window and circles back
        const dw = weight("window");
        doveU.uOpacity.value = dw;
        if (dw > 0.01) {
          const a = time * 0.45;
          tmpA.set(Math.cos(a) * 70 + 20, 52 + Math.sin(a * 2) * 10, Math.sin(a) * 55 - 30).applyMatrix4(live);
          dove.geometry.attributes.position.setXYZ(0, tmpA.x, tmpA.y, tmpA.z);
          dove.geometry.attributes.position.needsUpdate = true;
        }

        const trans = Math.sin(Math.PI * THREE.MathUtils.clamp(shown - i0, 0, 1)) * (last ? 1 : 0) * (shown > last ? 0 : 1);
        // in the cutaway the sea drops away so all three levels can be seen (a diagram, not physics)
        storm.update({ time, dt, storm: stormLevel, outside: 1 - interior, drop: cut * 30 + seaDrop, camera, arkMatrix: ark.matrixWorld, day, rainbow: THREE.MathUtils.smoothstep(land, 0.8, 1) * day });
        gust *= Math.exp(-dt * 1.2);
        const box = host.getBoundingClientRect();
        audio?.current?.set({ storm: stormLevel * (1 - land), outside: 1 - interior, visible: box.bottom > 0 && box.top < window.innerHeight, gust });
        moteU.uTime.value = time;
        peopleU.uTime.value = time;
        doveU.uTime.value = time;
        dustU.uTime.value = time;
        dustU.uOpacity.value = interior * 0.7;
        flameU.uOpacity.value = Math.max(interior, 0.0);
        flameU.uScale.value = (host.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360))) * pixelRatio;
        for (const m of outerLm) m.lightMapIntensity = lmBase * mix(0.12, 1, interior);
        renderer.toneMappingExposure = mix(mix(1.05, 1.25, interior), 0.9, day);
        flameU.uTime.value = time;
        (scene.fog as import("three").FogExp2).color.copy(fogColor).lerp(warmFog, interior).lerp(dayFog, day);
        dust.position.copy(camera.position);
        finish.uniforms.uTime.value = time;
        finish.uniforms.uTrans.value = trans * 0.35;
        bloom.strength = mix(0.45 + interior * 0.25, mix(0.3, 0.12, turn), day); // the sun blooms; the rainbow scene stays crisp
        bloom.threshold = mix(0.72, mix(0.9, 0.97, turn), day);
        finish.uniforms.uVignette.value = mix(0.6, 0.28, day);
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
        window.removeEventListener("click", onClick);
        dimList.forEach((d) => d.label.remove());
        storm.dispose();
        ararat?.dispose();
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
  }, [key, progress, audio]);

  return <div ref={hostRef} aria-hidden className={className} />;
}
