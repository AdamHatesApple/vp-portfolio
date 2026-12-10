"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import { finishShader } from "../journey/shaders";
import layout from "./tabernacleLayout.json";
import { TEMPLE_STOPS, type TempleStopId } from "./stops";

const MODEL_URL = "/models/tabernacle.glb";
// outermost first: the order in which the coverings are rolled back
const COVERS = ["Cover_Tachash", "Cover_Ram", "Cover_Goat", "Cover_Linen"];

/**
 * The Tabernacle journey: across the court, under the coverings, through the holy place
 * to the ark. The model is built in Blender (blender/build_tabernacle.py) to Exodus 25–27.
 * `progress` runs from 0 to stops.length − 1 as the reader scrolls.
 */
export default function TempleJourney({
  stops,
  progress,
  className,
}: {
  stops: TempleStopId[];
  progress: MutableRefObject<number>;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const key = stops.join(",");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const order = (key ? key.split(",") : ["approach"]) as TempleStopId[];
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
      renderer.localClippingEnabled = true;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText =
        "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.8s cubic-bezier(0.16,1,0.3,1)";

      const scene = new THREE.Scene();
      const dayFog = new THREE.Color("#d9c3a0");
      const nightFog = new THREE.Color("#0b0d16");
      const tentFog = new THREE.Color("#1a0f06");
      scene.fog = new THREE.FogExp2(dayFog.clone(), 0.0016);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = env;
      const camera = new THREE.PerspectiveCamera(34, 1, 0.2, 4000);

      // --- sky: a low desert sun by day, stars by night ------------------------
      const sunDir = new THREE.Vector3(0.55, 0.5, 0.67).normalize();
      const skyU = { uNight: { value: 0 }, uSun: { value: sunDir }, uTime: { value: 0 }, uDisc: { value: 1 } };
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(2500, 32, 16),
        new THREE.ShaderMaterial({
          uniforms: skyU,
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
          vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: /* glsl */ `
            uniform float uNight; uniform vec3 uSun; uniform float uTime; uniform float uDisc; varying vec3 vDir;
            float hash(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }
            void main() {
              vec3 d = normalize(vDir);
              float h = clamp(d.y, 0.0, 1.0);
              vec3 day = mix(vec3(0.92, 0.78, 0.58), vec3(0.26, 0.46, 0.74), pow(h, 0.45));
              float s = max(dot(d, uSun), 0.0);
              day += vec3(1.0, 0.82, 0.55) * (pow(s, 8.0) * 0.35 + pow(s, 700.0) * 6.0 * uDisc);
              vec3 night = mix(vec3(0.07, 0.06, 0.09), vec3(0.008, 0.012, 0.035), pow(h, 0.5));
              vec3 g = d * 420.0;
              float star = step(0.9965, hash(g)) * (0.5 + 0.5 * sin(uTime * 1.5 + hash(g + 3.0) * 40.0));
              night += vec3(0.9, 0.95, 1.0) * star * smoothstep(0.02, 0.2, d.y);
              gl_FragColor = vec4(mix(day, night, uNight), 1.0);
            }`,
        }),
      );
      sky.frustumCulled = false;
      scene.add(sky);

      // --- light ---------------------------------------------------------------
      const sun = new THREE.DirectionalLight("#fff1dc", 3.2);
      sun.position.copy(sunDir).multiplyScalar(300);
      sun.castShadow = true;
      sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
      const sc = sun.shadow.camera;
      sc.left = -75;
      sc.right = 75;
      sc.top = 60;
      sc.bottom = -60;
      sc.near = 50;
      sc.far = 600;
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.08;
      scene.add(sun, sun.target);
      const hemi = new THREE.HemisphereLight("#bcd3ee", "#b08a5c", 0.9);
      scene.add(hemi);
      const [lx, ly, lz] = layout.lampstand;
      const lampLight = new THREE.PointLight("#ffbf74", 0, 60, 1.6); // the seven lamps
      // held toward the middle of the room, so the near wall is not burnt out
      lampLight.position.set(lx, lz + 2.2, -ly * 0.2);
      const incenseLight = new THREE.PointLight("#ff7a2e", 0, 14, 1.8);
      incenseLight.position.set(layout.incense[0], layout.incense[2] + 0.5, -layout.incense[1]);
      const gloryLight = new THREE.PointLight("#fff0cc", 0, 30, 1.4); // illustrative: Exod 25:22
      gloryLight.position.set(layout.ark[0], 4.2, -layout.ark[1]);
      const fireLight = new THREE.PointLight("#ff8a3a", 0, 60, 1.6); // the altar fire; by night, the fire over the tent
      fireLight.position.set(layout.altar[0], 5, 0);
      const lantern = new THREE.PointLight("#ffd9a8", 0, 18, 1.5); // a little fill near the viewer (illustrative)
      scene.add(lampLight, incenseLight, gloryLight, fireLight, lantern);

      // --- the model -----------------------------------------------------------
      const model = gltf.scene;
      scene.add(model);
      const peelPlanes = COVERS.map(() => new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e4));
      const insideOnly: import("three").MeshStandardMaterial[] = [];
      model.traverse((o) => {
        const mesh = o as import("three").Mesh;
        if (!mesh.isMesh) return;
        const top = mesh.name || mesh.parent?.name || "";
        const cover = COVERS.findIndex((c) => top.startsWith(c) || mesh.parent?.name.startsWith(c));
        mesh.castShadow = top !== "Ground";
        mesh.receiveShadow = true;
        const fix = (m: import("three").Material) => {
          const c = m.clone() as import("three").MeshStandardMaterial;
          const cloth = /Linen|Woven|GoatHair|RamSkin|Tachash/.test(c.name);
          if (cloth) {
            c.side = THREE.DoubleSide;
            c.shadowSide = THREE.DoubleSide;
          }
          if (c.normalMap) c.normalScale.setScalar(/Gold|Silver|Bronze/.test(c.name) ? 0.35 : 0.8);
          if (cover >= 0) c.clippingPlanes = [peelPlanes[cover]];
          if (/Flame|Ember/.test(c.name)) {
            c.emissiveIntensity = 1.6;
            c.toneMapped = false;
          }
          // hammered board gold: broad, soft highlights, not a mirror spot of the lamps
          if (c.name === "Gold") c.roughness *= 1.4;
          if (/Gold/.test(c.name)) insideOnly.push(c);
          return c;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(fix) : fix(mesh.material);
      });
      if (disposed) return;

      // --- soft sprites: altar fire, the cloud over the tent, dust in the lamplight ---
      const spriteVertex = /* glsl */ `
        attribute vec4 aRand; uniform float uTime; uniform float uScale; uniform float uRise; uniform float uSize; uniform vec3 uSpread;
        varying float vLife; varying float vRand;
        void main() {
          float life = fract(aRand.x + uTime * (0.25 + aRand.y * 0.35) * uRise / 10.0);
          vec3 p = position + vec3((aRand.z - 0.5) * uSpread.x * (0.4 + life), life * uSpread.y, (aRand.w - 0.5) * uSpread.z * (0.4 + life));
          p.x += sin(uTime * 0.6 + aRand.x * 30.0) * uSpread.x * 0.08 * life;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = uSize * (0.5 + aRand.y) * (0.5 + life) * uScale / max(-mv.z, 4.0);
          vLife = life; vRand = aRand.z;
        }`;
      const spriteFragment = /* glsl */ `
        uniform vec3 uColorA; uniform vec3 uColorB; uniform float uOpacity; varying float vLife; varying float vRand;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = pow(smoothstep(0.5, 0.0, d), 1.6) * smoothstep(0.0, 0.12, vLife) * smoothstep(1.0, 0.55, vLife);
          gl_FragColor = vec4(mix(uColorA, uColorB, vLife), a * uOpacity * (0.6 + 0.4 * vRand));
        }`;
      const sprites = (count: number, at: [number, number, number], spread: [number, number, number], size: number, rise: number, additive: boolean) => {
        const pos = new Float32Array(count * 3);
        const rand = new Float32Array(count * 4);
        for (let i = 0; i < count; i++) pos.set(at, i * 3);
        for (let i = 0; i < rand.length; i++) rand[i] = Math.random();
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        geo.setAttribute("aRand", new THREE.BufferAttribute(rand, 4));
        const uniforms = {
          uTime: { value: 0 },
          uScale: { value: 800 },
          uRise: { value: rise },
          uSize: { value: size },
          uSpread: { value: new THREE.Vector3(...spread) },
          uColorA: { value: new THREE.Color(1, 1, 1) },
          uColorB: { value: new THREE.Color(1, 1, 1) },
          uOpacity: { value: 1 },
        };
        const pts = new THREE.Points(
          geo,
          new THREE.ShaderMaterial({ uniforms, vertexShader: spriteVertex, fragmentShader: spriteFragment, transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }),
        );
        pts.frustumCulled = false;
        scene.add(pts);
        return uniforms;
      };
      const fireU = sprites(small ? 40 : 80, [layout.altar[0], 1.9, 0], [4.2, 5.5, 4.2], 2.2, 28, true);
      fireU.uColorA.value.set(2.4, 1.3, 0.4);
      fireU.uColorB.value.set(0.9, 0.12, 0.02);
      const smokeU = sprites(small ? 30 : 60, [layout.altar[0], 4, 0], [5, 46, 5], 9, 7, false);
      smokeU.uColorA.value.set(0.45, 0.4, 0.36);
      smokeU.uColorB.value.set(0.75, 0.72, 0.7);
      // the cloud of the LORD upon the tabernacle (Exod 40:34–38); its look is an illustration
      const cloudAt: [number, number, number] = [layout.tent.x0 + 6, 11, 0];
      const cloudU = sprites(small ? 90 : 180, cloudAt, [26, 150, 26], 46, 2.2, false);
      const cloudFireU = sprites(small ? 60 : 120, cloudAt, [16, 120, 16], 30, 6, true);
      const dustU = sprites(small ? 120 : 300, [-25, 0.5, 0], [34, 9, 9], 0.05, 0.5, true);
      dustU.uColorA.value.set(1.0, 0.8, 0.5);
      dustU.uColorB.value.set(1.0, 0.8, 0.5);

      // --- post-processing ---------------------------------------------------
      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.6, 0.8);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      const finish = new ShaderPass(finishShader);
      composer.addPass(finish);

      const ndc = new THREE.Vector2();
      const look = new THREE.Vector2();
      const onMove = (e: PointerEvent) => ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      window.addEventListener("pointermove", onMove, { passive: true });

      let wide = true;
      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
        composer.setSize(width, height);
        camera.aspect = width / Math.max(height, 1);
        wide = width > 900;
        // keep the subject clear of the text column (left on a desktop, below on a phone)
        if (wide) camera.setViewOffset(width, height, -width * 0.14, 0, width, height);
        else camera.setViewOffset(width, height, 0, height * 0.14, width, height);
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
      let shown = progress.current;
      const last = order.length - 1;
      const tmpA = new THREE.Vector3();
      const tmpB = new THREE.Vector3();
      const camLook = new THREE.Vector3();
      const tmpC = new THREE.Color();
      const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
      const mix = (a: number, b: number, t: number) => a + (b - a) * t;
      const x0 = layout.tent.x0;
      const x1 = layout.tent.x1;

      const frame = () => {
        timer.update();
        if (!visible || document.hidden) return;
        const realDt = Math.min(timer.getDelta(), 0.25);
        if (!reduced) time += Math.min(realDt, 1 / 30);

        const p = THREE.MathUtils.clamp(progress.current, 0, last);
        shown += (p - shown) * (1 - Math.exp(-realDt * 5));
        const i0 = Math.min(Math.floor(shown), Math.max(last - 1, 0));
        const i1 = Math.min(i0 + 1, last);
        const t = last === 0 ? 0 : smooth(THREE.MathUtils.clamp(shown - i0, 0, 1));
        const A = TEMPLE_STOPS[order[i0]];
        const B = TEMPLE_STOPS[order[i1]];
        const k = (f: (s: typeof A) => number) => mix(f(A), f(B), t);
        const inside = k((s) => s.inside);
        const peel = k((s) => s.peel);
        const glory = k((s) => s.glory ?? 0);
        const night = k((s) => s.night ?? 0);

        // going in or out of the tent, the camera passes through the door, not through the wall
        tmpA.set(...A.pos).lerp(tmpB.set(...B.pos), t);
        camLook.set(...A.look).lerp(tmpB.set(...B.look), t);
        if (A.inside !== B.inside) {
          const through = Math.sin(Math.PI * t);
          tmpA.z *= 1 - through * 0.85;
          tmpA.y = mix(tmpA.y, 4.2, through * 0.8);
        }
        look.lerp(ndc, 1 - Math.exp(-realDt * 2.5));
        const sway = mix(6, 0.25, inside);
        tmpA.x += look.x * sway * 0.4;
        tmpA.z -= look.x * sway;
        tmpA.y = Math.max(tmpA.y + look.y * sway * 0.5, 1.2);
        camera.position.copy(tmpA);
        camera.lookAt(camLook);
        camera.rotateY(-look.x * mix(0.06, 0.2, inside));
        camera.rotateX(look.y * mix(0.04, 0.1, inside));
        camera.rotateZ(Math.sin(time * 0.5) * 0.002);
        camera.fov = k((s) => s.fov) + (wide ? 0 : 14);
        camera.near = mix(1, 0.15, inside);
        camera.updateProjectionMatrix();

        // the coverings roll back from the front toward the west
        // 0–1: the three outer coverings draw back by different lengths, so every layer shows;
        // 1–2: all four go, and the frame stands bare
        const len = x1 - x0;
        const stagger = smooth(THREE.MathUtils.clamp(peel, 0, 1));
        const off = smooth(THREE.MathUtils.clamp(peel - 1, 0, 1));
        COVERS.forEach((_, i) => {
          const back = i < 3 ? stagger * len * (0.78 - 0.24 * i) : 0;
          peelPlanes[i].constant = peel <= 0 ? 1e4 : mix(x1 + 2 - back, x0 - 4, off);
        });

        // light: sun in the court; within, only the lamps
        const dayLight = (1 - night) * (1 - inside * 0.0);
        sun.intensity = 3.2 * dayLight;
        hemi.intensity = mix(mix(0.9, 0.05, night), 0.02, inside);
        scene.environmentIntensity = mix(mix(0.55, 0.06, night), 0.1, inside);
        const flick = 0.9 + 0.07 * Math.sin(time * 11) + 0.05 * Math.sin(time * 23.7);
        lampLight.intensity = (20 - 7 * inside) * flick;
        incenseLight.intensity = 8 * inside * flick;
        gloryLight.intensity = 22 * glory;
        lantern.position.copy(camera.position);
        lantern.intensity = 3 * inside * (1 - glory * 0.6);
        fireLight.position.set(mix(layout.altar[0], cloudAt[0], night), mix(5, 30, night), 0);
        fireLight.distance = mix(60, 400, night);
        fireLight.intensity = mix(60, 9000, night) * flick;
        for (const m of insideOnly) m.envMapIntensity = mix(1, 1.8, inside);
        skyU.uNight.value = night;
        skyU.uDisc.value = 1 - inside; // no chink of sun through the boards
        skyU.uTime.value = time;
        sky.position.copy(camera.position);
        const fog = scene.fog as import("three").FogExp2;
        fog.color.copy(dayFog).lerp(nightFog, night).lerp(tentFog, inside);
        fog.density = mix(mix(0.0016, 0.0022, night), 0.012, inside);
        renderer.toneMappingExposure = mix(mix(0.95, 1.0, night), 1.0, inside);

        const scale = (host.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360))) * pixelRatio;
        for (const u of [fireU, smokeU, cloudU, cloudFireU, dustU]) {
          u.uTime.value = time;
          u.uScale.value = scale;
        }
        fireU.uOpacity.value = 0.55 * (1 - inside);
        smokeU.uOpacity.value = 0.16 * (1 - inside) * (1 - night);
        cloudU.uOpacity.value = 0.22 * night * (1 - inside);
        cloudU.uColorA.value.setRGB(1, 1, 1).lerp(tmpC.setRGB(1.0, 0.5, 0.2), night);
        cloudU.uColorB.value.setRGB(0.9, 0.92, 0.96).lerp(tmpC.setRGB(0.25, 0.08, 0.04), night);
        cloudFireU.uOpacity.value = 0.5 * night;
        cloudFireU.uColorA.value.setRGB(2.6, 1.5, 0.5);
        cloudFireU.uColorB.value.setRGB(1.0, 0.15, 0.02);
        dustU.uOpacity.value = 0.35 * inside;

        const trans = Math.sin(Math.PI * THREE.MathUtils.clamp(shown - i0, 0, 1)) * (last ? 1 : 0);
        finish.uniforms.uTime.value = time;
        finish.uniforms.uTrans.value = trans * 0.25;
        finish.uniforms.uVignette.value = mix(mix(0.3, 0.6, night), 0.7, inside);
        bloom.strength = mix(mix(0.18, 0.7, night), 0.3, inside);
        bloom.threshold = mix(mix(0.92, 0.7, night), 0.88, inside);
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
        sun.shadow.map?.dispose();
        env.dispose();
        pmrem.dispose();
        composer.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [key, progress]);

  return <div ref={hostRef} aria-hidden className={className} />;
}
