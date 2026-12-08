"use client";

import { useEffect, useRef } from "react";

/**
 * Noah's Ark in the Flood (Genesis 6–8), as an endless real-time scene.
 *
 * Scale: 1 world unit = 1 cubit. The ark follows Genesis 6:15–16:
 *   300 cubits long, 50 wide, 30 high (≈135 × 22.5 × 13.5 m with a 45 cm cubit),
 *   a box-shaped hull (Hebrew tēvāh, "chest, box"), three decks, a door in the side,
 *   and an opening finished one cubit below the roof.
 *
 * Physics: the hull is a rigid body. Each frame the water height under a grid of
 * points on the hull is sampled from the same wave function the ocean shader uses;
 * every submerged column pushes up with ρ·g·area·depth (Archimedes). The sum of
 * those forces and their moments rolls, pitches and heaves the ark. The pointer
 * drives the wind, which pushes on the ark's side above its centre of gravity.
 * It is a simplified model (no fluid simulation), tuned to look right at this scale.
 */

const CUBIT_G = 9.81 / 0.45; // gravity in cubits / s² (45 cm cubit)
const L = 300;
const B = 50;
const H = 30;
const KEEL = -11; // keel below the centre of gravity (cargo sits low)
const DRAFT = 13; // resting draft in cubits

// Directional waves: [dirX, dirZ, amplitude (cubits), wavelength (cubits)]
const WAVES: Array<[number, number, number, number]> = [
  [1, 0.25, 11, 620],
  [0.8, 0.6, 7, 360],
  [0.35, 1, 4.5, 210],
  [1, -0.45, 2.4, 115],
  [0.6, 0.8, 1.2, 58],
];
const STEEP = 0.55; // Gerstner crest sharpness (visual only)

function waveParams() {
  return WAVES.map(([dx, dz, a, len]) => {
    const n = Math.hypot(dx, dz);
    const k = (2 * Math.PI) / len;
    return { dx: dx / n, dz: dz / n, a, k, w: Math.sqrt(CUBIT_G * k) };
  });
}

const oceanVertex = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform vec4 uWaves[5];
  uniform float uOmega[5];
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vCrest;

  void main() {
    vec3 p = position.xzy; // plane is built in XY, use it as XZ
    p.y = 0.0;
    vec3 disp = vec3(0.0);
    vec3 tangent = vec3(1.0, 0.0, 0.0);
    vec3 binormal = vec3(0.0, 0.0, 1.0);
    float crest = 0.0;
    for (int i = 0; i < 5; i++) {
      vec2 d = uWaves[i].xy;
      float a = uWaves[i].z * uStorm;
      float k = uWaves[i].w;
      float f = k * dot(d, p.xz) - uOmega[i] * uTime;
      float q = ${STEEP.toFixed(2)} / (k * a * 5.0 + 0.0001);
      q = min(q, 1.0);
      disp.x += q * a * d.x * cos(f);
      disp.z += q * a * d.y * cos(f);
      disp.y += a * sin(f);
      float wa = k * a;
      tangent += vec3(-q * d.x * d.x * wa * sin(f), d.x * wa * cos(f), -q * d.x * d.y * wa * sin(f));
      binormal += vec3(-q * d.x * d.y * wa * sin(f), d.y * wa * cos(f), -q * d.y * d.y * wa * sin(f));
      crest += max(sin(f), 0.0) * a;
    }
    vec3 world = p + disp;
    vWorld = world;
    vNormal = normalize(cross(binormal, tangent));
    vCrest = crest;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

const oceanFragment = /* glsl */ `
  uniform vec3 uCamera;
  uniform float uFlash;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  uniform vec3 uFog;
  uniform float uStorm;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vCrest;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(uCamera - vWorld);
    float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
    vec3 sky = mix(uFog, vec3(0.9, 0.88, 0.95), uFlash);
    vec3 col = mix(uDeep, uShallow, clamp(n.y * 0.6 + vWorld.y * 0.02, 0.0, 1.0));
    col = mix(col, sky, fres * (0.55 + 0.45 * uFlash));
    // foam on steep, high crests
    float foam = smoothstep(8.0, 17.0, vCrest * (0.8 + 0.2 * uStorm)) * smoothstep(0.9, 0.55, n.y);
    col = mix(col, uFoam, clamp(foam, 0.0, 0.85));
    // lightning reflection
    vec3 l = normalize(vec3(0.3, 1.0, -0.4));
    vec3 h = normalize(l + v);
    col += vec3(1.0, 0.96, 0.86) * pow(max(dot(n, h), 0.0), 60.0) * (0.15 + 2.5 * uFlash);
    // distance fog
    float dist = length(uCamera - vWorld);
    float fog = 1.0 - exp(-pow(dist * 0.00075, 1.6));
    col = mix(col, mix(uFog, sky, 0.5), fog);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = /* glsl */ `
  uniform float uTime;
  uniform float uFlash;
  uniform vec2 uWind;
  uniform vec3 uFog;
  uniform vec3 uTop;
  varying vec3 vDir;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.1; a *= 0.5; }
    return s;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -0.1, 1.0);
    vec2 uv = d.xz / max(d.y + 0.15, 0.05);
    float clouds = fbm(uv * 0.9 + uWind * uTime * 0.02 + vec2(uTime * 0.01, 0.0));
    vec3 col = mix(uFog, uTop, smoothstep(0.0, 0.6, h));
    col = mix(col, col * 0.45, smoothstep(0.35, 0.8, clouds));
    // lightning lights the underside of the clouds
    col += vec3(0.85, 0.82, 0.95) * uFlash * (0.35 + 0.65 * smoothstep(0.3, 0.75, clouds)) * smoothstep(-0.05, 0.25, h);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const rainVertex = /* glsl */ `
  attribute vec3 aBase;
  attribute float aEnd;
  uniform float uTime;
  uniform vec2 uWind;
  uniform vec3 uCenter;
  varying float vEnd;
  void main() {
    float span = 700.0;
    float fall = 420.0;
    float y = mod(aBase.y - uTime * fall, span) - span * 0.35;
    vec3 p = vec3(aBase.x, y, aBase.z);
    // slant with the wind; the tail of each streak trails behind
    vec3 vel = normalize(vec3(uWind.x * 2.2, -1.0, uWind.y * 2.2));
    p -= vel * aEnd * 14.0;
    p.xz += uCenter.xz;
    vEnd = aEnd;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const rainFragment = /* glsl */ `
  uniform float uFlash;
  varying float vEnd;
  void main() {
    gl_FragColor = vec4(vec3(0.78, 0.8, 0.86), (1.0 - vEnd) * (0.22 + 0.5 * uFlash));
  }
`;

/** Plank texture for the ark: horizontal boards, pitch seams, and the two deck lines. */
function plankTexture(THREE: typeof import("three")) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#4a3725";
  g.fillRect(0, 0, 512, 512);
  const boards = 30; // one board per cubit of height
  for (let i = 0; i < boards; i++) {
    const y = (i / boards) * 512;
    const shade = 30 + Math.random() * 22;
    g.fillStyle = `rgb(${shade + 50},${shade + 30},${shade + 10})`;
    g.fillRect(0, y + 1, 512, 512 / boards - 2);
    g.fillStyle = "rgba(0,0,0,0.55)"; // pitch-sealed seam
    g.fillRect(0, y, 512, 1.5);
  }
  // deck lines at 10 and 20 cubits (three decks)
  g.fillStyle = "rgba(198,162,90,0.35)";
  g.fillRect(0, (10 / 30) * 512 - 2, 512, 4);
  g.fillRect(0, (20 / 30) * 512 - 2, 512, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildArk(THREE: typeof import("three")) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: plankTexture(THREE), roughness: 0.92, metalness: 0 });
  const pitch = new THREE.MeshStandardMaterial({ color: "#0b0907", roughness: 0.6 });
  const roofMat = new THREE.MeshStandardMaterial({ color: "#3d2c1d", roughness: 0.95 });

  // Hull: 300 × 30 × 50, keel at KEEL
  const hullH = H - 1; // the top cubit is the open band under the roof
  const hull = new THREE.Mesh(new THREE.BoxGeometry(L, hullH, B), wood);
  hull.position.y = KEEL + hullH / 2;
  group.add(hull);

  // Opening "finished to a cubit above" (Gen 6:16): a dark band one cubit high under the roof
  const band = new THREE.Mesh(new THREE.BoxGeometry(L - 4, 1, B - 4), pitch);
  band.position.y = KEEL + hullH + 0.5;
  group.add(band);
  // posts holding the roof over the opening
  for (let x = -L / 2 + 6; x <= L / 2 - 6; x += 24) {
    for (const z of [-B / 2 + 1, B / 2 - 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.2), wood);
      post.position.set(x, KEEL + hullH + 0.5, z);
      group.add(post);
    }
  }

  // Roof: the text gives no shape, so a low-pitched cover with a one-cubit overhang
  const roof = new THREE.Mesh(new THREE.BoxGeometry(L + 2, 1.2, B + 2), roofMat);
  roof.position.y = KEEL + H + 0.6;
  group.add(roof);
  const ridgeShape = new THREE.Shape();
  ridgeShape.moveTo(-(B + 2) / 2, 0);
  ridgeShape.lineTo(0, 4);
  ridgeShape.lineTo((B + 2) / 2, 0);
  ridgeShape.closePath();
  const ridge = new THREE.Mesh(new THREE.ExtrudeGeometry(ridgeShape, { depth: L + 2, bevelEnabled: false }), roofMat);
  ridge.rotation.y = Math.PI / 2;
  ridge.position.set(-(L + 2) / 2, KEEL + H + 1.2, 0);
  group.add(ridge);

  // Door in the side (Gen 6:16), on the middle deck
  const door = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 0.6), pitch);
  door.position.set(L * 0.12, KEEL + 13.5, B / 2 + 0.2);
  group.add(door);
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(16, 11, 0.3), new THREE.MeshStandardMaterial({ color: "#5a4128", roughness: 0.9 }));
  doorFrame.position.set(L * 0.12, KEEL + 13.5, B / 2 + 0.05);
  group.add(doorFrame);

  // Pitch coating below the waterline (Gen 6:14: "pitch it within and without")
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(L + 0.4, DRAFT - 3, B + 0.4), pitch);
  bottom.position.y = KEEL + (DRAFT - 3) / 2 - 0.1;
  group.add(bottom);

  return { group, materials: [wood, pitch, roofMat] };
}

/** Jagged lightning bolt from the clouds down to the sea (midpoint displacement). */
function boltPoints(THREE: typeof import("three"), from: import("three").Vector3, to: import("three").Vector3) {
  let pts = [from.clone(), to.clone()];
  let offset = from.distanceTo(to) * 0.18;
  for (let gen = 0; gen < 6; gen++) {
    const next: import("three").Vector3[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mid = a.clone().lerp(b, 0.5);
      mid.x += (Math.random() - 0.5) * offset;
      mid.z += (Math.random() - 0.5) * offset;
      next.push(a, mid);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
    offset *= 0.55;
  }
  return pts;
}

export default function ArkStorm({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      if (disposed) return;

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = window.matchMedia("(max-width: 768px)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: !small, powerPreference: "high-performance" });
      } catch {
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.25 : 1.6));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.35;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 2.4s cubic-bezier(0.16,1,0.3,1)";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(small ? 52 : 40, 1, 1, 6000);

      const fogColor = new THREE.Color("#1c1d22");
      const waves = waveParams();

      // Sky dome
      const skyUniforms = {
        uTime: { value: 0 },
        uFlash: { value: 0 },
        uWind: { value: new THREE.Vector2() },
        uFog: { value: fogColor },
        uTop: { value: new THREE.Color("#07080b") },
      };
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(5000, 32, 16),
        new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false }),
      );
      scene.add(sky);

      // Ocean
      const seg = small ? 160 : 260;
      const oceanGeo = new THREE.PlaneGeometry(5200, 5200, seg, seg);
      const oceanUniforms = {
        uTime: { value: 0 },
        uStorm: { value: 1 },
        uWaves: { value: waves.map((w) => new THREE.Vector4(w.dx, w.dz, w.a, w.k)) },
        uOmega: { value: waves.map((w) => w.w) },
        uCamera: { value: new THREE.Vector3() },
        uFlash: { value: 0 },
        uDeep: { value: new THREE.Color("#0d151a") },
        uShallow: { value: new THREE.Color("#3b5058") },
        uFoam: { value: new THREE.Color("#d9d3c6") },
        uFog: { value: fogColor },
      };
      const ocean = new THREE.Mesh(
        oceanGeo,
        new THREE.ShaderMaterial({ uniforms: oceanUniforms, vertexShader: oceanVertex, fragmentShader: oceanFragment }),
      );
      ocean.frustumCulled = false;
      scene.add(ocean);

      // Light
      const ambient = new THREE.HemisphereLight("#8d97a8", "#1a1a1c", 1.3);
      scene.add(ambient);
      const moon = new THREE.DirectionalLight("#c9d0e0", 1.6);
      moon.position.set(-400, 600, 300);
      scene.add(moon);
      const flashLight = new THREE.DirectionalLight("#f4f1ff", 0);
      flashLight.position.set(300, 900, -400);
      scene.add(flashLight);

      // Ark
      const ark = buildArk(THREE);
      scene.add(ark.group);

      // Rain
      const drops = small ? 1600 : 4200;
      const rainBase = new Float32Array(drops * 2 * 3);
      const rainEnd = new Float32Array(drops * 2);
      for (let i = 0; i < drops; i++) {
        const x = (Math.random() - 0.5) * 1600;
        const y = Math.random() * 700;
        const z = (Math.random() - 0.5) * 1600;
        for (let e = 0; e < 2; e++) {
          rainBase.set([x, y, z], (i * 2 + e) * 3);
          rainEnd[i * 2 + e] = e;
        }
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(drops * 2 * 3), 3));
      rainGeo.setAttribute("aBase", new THREE.BufferAttribute(rainBase, 3));
      rainGeo.setAttribute("aEnd", new THREE.BufferAttribute(rainEnd, 1));
      const rainUniforms = {
        uTime: { value: 0 },
        uWind: { value: new THREE.Vector2() },
        uCenter: { value: new THREE.Vector3() },
        uFlash: { value: 0 },
      };
      const rain = new THREE.LineSegments(
        rainGeo,
        new THREE.ShaderMaterial({ uniforms: rainUniforms, vertexShader: rainVertex, fragmentShader: rainFragment, transparent: true, depthWrite: false }),
      );
      rain.frustumCulled = false;
      scene.add(rain);

      // Lightning bolt
      const boltMat = new THREE.LineBasicMaterial({ color: "#fbf6e6", transparent: true, opacity: 0 });
      const bolt = new THREE.Line(new THREE.BufferGeometry(), boltMat);
      scene.add(bolt);

      // --- Rigid body -----------------------------------------------------
      const mass = L * B * DRAFT; // ρ = 1 per cubic cubit, so it floats at DRAFT
      const Ibody = new THREE.Matrix3().set(
        (mass / 12) * (B * B + H * H), 0, 0,
        0, (mass / 12) * (L * L + B * B), 0,
        0, 0, (mass / 12) * (L * L + H * H),
      );
      const IbodyInv = Ibody.clone().invert();
      const NX = 11;
      const NZ = 4;
      const cellArea = (L * B) / (NX * NZ);
      const samples: import("three").Vector3[] = [];
      for (let i = 0; i < NX; i++) {
        for (let j = 0; j < NZ; j++) {
          samples.push(new THREE.Vector3(-L / 2 + (L / NX) * (i + 0.5), KEEL, -B / 2 + (B / NZ) * (j + 0.5)));
        }
      }

      const body = {
        pos: new THREE.Vector3(0, -(KEEL + DRAFT), 0),
        vel: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        omega: new THREE.Vector3(),
      };

      const tmp = {
        r: new THREE.Vector3(),
        world: new THREE.Vector3(),
        pv: new THREE.Vector3(),
        f: new THREE.Vector3(),
        force: new THREE.Vector3(),
        torque: new THREE.Vector3(),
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

      // Wind from the pointer: horizontal wind in world XZ, in cubits/s-ish units
      const wind = new THREE.Vector2(0.25, 0.1);
      const windTarget = new THREE.Vector2(0.25, 0.1);
      let lastPointer: { x: number; y: number; t: number } | null = null;
      const onMove = (e: PointerEvent) => {
        const now = performance.now();
        if (lastPointer) {
          const dt = Math.max(now - lastPointer.t, 8);
          const vx = (e.clientX - lastPointer.x) / dt;
          const vy = (e.clientY - lastPointer.y) / dt;
          // screen right ≈ world +x, screen down ≈ toward the camera (+z)
          windTarget.set(THREE.MathUtils.clamp(vx * 1.6, -3, 3), THREE.MathUtils.clamp(vy * 1.6, -3, 3));
        }
        lastPointer = { x: e.clientX, y: e.clientY, t: now };
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      // Lightning
      let flash = 0;
      let nextStrike = 2.5;
      const strike = () => {
        const target = new THREE.Vector3((Math.random() - 0.5) * 1600, 0, -300 - Math.random() * 1400);
        const from = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 300, 1100, 0));
        const pts = boltPoints(THREE, from, target);
        bolt.geometry.dispose();
        bolt.geometry = new THREE.BufferGeometry().setFromPoints(pts);
        flash = 1;
      };
      const onClick = (e: MouseEvent) => {
        const r = host.getBoundingClientRect();
        if (e.clientY >= r.top && e.clientY <= r.bottom) strike();
      };
      window.addEventListener("click", onClick);

      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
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
      const camBase = small ? new THREE.Vector3(-470, 95, 560) : new THREE.Vector3(-300, 52, 360);
      const lookAt = new THREE.Vector3();

      const step = (dt: number) => {
        time += dt;
        wind.lerp(windTarget, 1 - Math.exp(-dt * 2.5));
        windTarget.lerp(new THREE.Vector2(0.25, 0.1), 1 - Math.exp(-dt * 0.8));
        const windSpeed = wind.length();
        storm = THREE.MathUtils.lerp(storm, 1 + Math.min(windSpeed, 3) * 0.22, 1 - Math.exp(-dt * 0.6));

        // integrate the hull in small sub-steps for stability
        const sub = 4;
        const h = dt / sub;
        for (let s = 0; s < sub; s++) {
          const t = time - dt + h * (s + 1);
          tmp.force.set(0, -mass * CUBIT_G, 0);
          tmp.torque.set(0, 0, 0);
          tmp.m4.makeRotationFromQuaternion(body.quat);
          tmp.rot.setFromMatrix4(tmp.m4);

          for (const sp of samples) {
            tmp.r.copy(sp).applyMatrix3(tmp.rot);
            tmp.world.copy(tmp.r).add(body.pos);
            const depth = THREE.MathUtils.clamp(waterHeight(tmp.world.x, tmp.world.z, t) - tmp.world.y, 0, H);
            if (depth <= 0) continue;
            // velocity of this point
            tmp.pv.copy(body.omega).cross(tmp.r).add(body.vel);
            tmp.f.set(0, CUBIT_G * cellArea * depth, 0); // Archimedes
            tmp.f.addScaledVector(tmp.pv, -cellArea * 2.4 * Math.min(depth / 6, 1)); // water drag
            tmp.force.add(tmp.f);
            tmp.torque.add(tmp.r.clone().cross(tmp.f));
          }

          // wind on the side above the waterline, acting above the centre of gravity
          // (the pressure centre sits high on the 30-cubit side, so gusts heel the ark)
          const windForce = new THREE.Vector3(wind.x, 0, wind.y).multiplyScalar(mass * 2.5);
          const windArm = new THREE.Vector3(0, 14, 0).applyMatrix3(tmp.rot);
          tmp.torque.add(windArm.cross(windForce));
          tmp.force.addScaledVector(windForce, 0.2);

          // keep the ark near the centre of the view (a soft mooring, not physics)
          tmp.force.x += -body.pos.x * mass * 0.05 - body.vel.x * mass * 0.6;
          tmp.force.z += -body.pos.z * mass * 0.05 - body.vel.z * mass * 0.6;
          // The flood rages but the ark is never overturned: past ~35° of heel an extra
          // righting moment brings it back (artistic licence on top of the buoyancy model)
          const up = new THREE.Vector3(0, 1, 0).applyQuaternion(body.quat);
          const tilt = Math.acos(THREE.MathUtils.clamp(up.y, -1, 1));
          if (tilt > 0.6) {
            const axis = up.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
            tmp.torque.addScaledVector(axis, (tilt - 0.6) * mass * 2500);
          }

          // gently turn it back to its heading
          const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(body.quat);
          tmp.torque.y += -Math.atan2(-fwd.z, fwd.x) * mass * 4000 - body.omega.y * mass * 3000;

          body.vel.addScaledVector(tmp.force, h / mass);
          body.pos.addScaledVector(body.vel, h);

          // I_world⁻¹ = R · I_body⁻¹ · Rᵀ
          tmp.rotT.copy(tmp.rot).transpose();
          tmp.Iinv.copy(tmp.rot).multiply(IbodyInv).multiply(tmp.rotT);
          body.omega.multiplyScalar(1 - 0.35 * h); // angular damping
          body.omega.add(tmp.torque.applyMatrix3(tmp.Iinv).multiplyScalar(h));
          body.omega.clampLength(0, 1.2);

          const angle = body.omega.length() * h;
          if (angle > 0) {
            tmp.dq.setFromAxisAngle(body.omega.clone().normalize(), angle);
            body.quat.premultiply(tmp.dq).normalize();
          }
        }

        // safety reset if the numbers ever run away
        if (!Number.isFinite(body.pos.y) || Math.abs(body.pos.y) > 200) {
          body.pos.set(0, -(KEEL + DRAFT), 0);
          body.vel.set(0, 0, 0);
          body.omega.set(0, 0, 0);
          body.quat.identity();
        }

        ark.group.position.copy(body.pos);
        ark.group.quaternion.copy(body.quat);

        // lightning timing
        nextStrike -= dt;
        if (nextStrike <= 0) {
          strike();
          nextStrike = 3.5 + Math.random() * 6;
        }
        flash = Math.max(0, flash - dt * 2.2);
        const flicker = flash > 0 ? flash * (0.6 + 0.4 * Math.sin(time * 90)) : 0;
        boltMat.opacity = flash > 0.55 ? flicker : 0;

        // uniforms
        oceanUniforms.uTime.value = time;
        oceanUniforms.uStorm.value = storm;
        oceanUniforms.uFlash.value = flicker;
        oceanUniforms.uCamera.value.copy(camera.position);
        skyUniforms.uTime.value = time;
        skyUniforms.uFlash.value = flicker;
        skyUniforms.uWind.value.copy(wind);
        rainUniforms.uTime.value = time;
        rainUniforms.uWind.value.copy(wind);
        rainUniforms.uFlash.value = flicker;
        rainUniforms.uCenter.value.copy(camera.position);
        flashLight.intensity = flicker * 4.5;
        ambient.intensity = 1.3 + flicker * 1.6;

        // camera: hand-held drift, follows the ark's heave a little
        camera.position.set(
          camBase.x + Math.sin(time * 0.11) * 30,
          camBase.y + body.pos.y * 0.35 + Math.sin(time * 0.37) * 3,
          camBase.z + Math.cos(time * 0.09) * 25,
        );
        lookAt.set(body.pos.x + 40, body.pos.y * 0.5 + 6, body.pos.z);
        camera.lookAt(lookAt);
      };

      const frame = () => {
        timer.update();
        if (!visible || document.hidden) return;
        step(Math.min(timer.getDelta(), 1 / 30));
        renderer.render(scene, camera);
      };

      // settle the hull before the first visible frame
      for (let i = 0; i < 120; i++) step(1 / 60);
      renderer.render(scene, camera);
      requestAnimationFrame(() => (renderer.domElement.style.opacity = "1"));
      if (!reduced) renderer.setAnimationLoop(frame);

      cleanup = () => {
        renderer.setAnimationLoop(null);
        timer.dispose();
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("click", onClick);
        scene.traverse((o) => {
          const mesh = o as import("three").Mesh;
          mesh.geometry?.dispose();
          const mat = mesh.material as import("three").Material | import("three").Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        });
        ark.materials.forEach((m) => m.map?.dispose());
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
