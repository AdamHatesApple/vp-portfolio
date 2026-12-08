"use client";

import { useEffect, useRef } from "react";

/**
 * "River of the Word" — an endless flight through a winding stream of Greek
 * letters taken from John 1:1 and words from John 1:4.
 * All motion runs on the GPU (positions wrap in the vertex shader), so the
 * loop never ends and costs almost nothing on the CPU.
 */

// John 1:1 (identical in the Byzantine/Majority and critical texts)
const VERSE = "Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν, καὶ θεὸς ἦν ὁ λόγος";
// Whole words that occasionally drift past (John 1:1, 1:4)
const WORDS = ["λόγος", "θεός", "ζωή", "φῶς", "ἀρχῇ"];

const GRID = 8; // 8 x 8 cells in the glyph atlas
const CELL = 128;

const vertexShader = /* glsl */ `
  attribute float aGlyph;
  attribute float aSeed;
  attribute float aSize;
  attribute vec3 aBase;
  uniform float uTime;
  uniform float uTravel;
  uniform float uDepth;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  uniform float uAspect;
  varying float vGlyph;
  varying float vAlpha;
  varying float vSeed;
  varying float vGlow;

  vec2 path(float z) {
    return vec2(sin(z * 0.031) * 7.0 + sin(z * 0.013) * 4.0, cos(z * 0.024) * 3.2);
  }

  void main() {
    // Distance ahead of the camera, wrapped so the stream never ends
    float d = mod(aBase.z + uTravel, uDepth);
    float z = -d;
    float worldZ = uTravel + d;

    // The stream bends around the camera; subtract the path at the camera so it stays centred
    vec2 bend = path(worldZ) - path(uTravel);
    // Each letter slowly orbits the river's axis
    float a = aBase.x + uTime * (0.05 + aSeed * 0.08) * (aSeed > 0.5 ? 1.0 : -1.0);
    vec2 ring = vec2(cos(a), sin(a) * 0.6) * aBase.y;
    vec3 pos = vec3(bend + ring, z);
    pos.y += sin(uTime * 0.6 + aSeed * 30.0) * 0.15;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vec4 clip = projectionMatrix * mv;

    // Push letters away from the pointer and light them up
    vec2 ndc = clip.xy / clip.w;
    vec2 delta = (ndc - uPointer) * vec2(uAspect, 1.0);
    float dist = length(delta);
    float push = smoothstep(0.32, 0.0, dist) * smoothstep(uDepth * 0.7, 2.0, d);
    clip.xy += normalize(delta + 1e-4) * push * 0.18 * clip.w;
    vGlow = push;

    gl_Position = clip;
    gl_PointSize = aSize * uPixelRatio * (300.0 / -mv.z);

    // Fade in from the far end, fade out right in front of the lens
    vAlpha = smoothstep(uDepth, uDepth * 0.55, d) * smoothstep(1.5, 7.0, d);
    vGlyph = aGlyph;
    vSeed = aSeed;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uPaper;
  uniform vec3 uGold;
  uniform vec3 uRubric;
  varying float vGlyph;
  varying float vAlpha;
  varying float vSeed;
  varying float vGlow;

  void main() {
    float g = floor(vGlyph + 0.5);
    vec2 cell = vec2(mod(g, ${GRID}.0), floor(g / ${GRID}.0));
    vec2 uv = (cell + vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)) / ${GRID}.0;
    float ink = texture2D(uAtlas, uv).r;
    if (ink < 0.02) discard;

    vec3 color = mix(uPaper, uGold, step(0.72, vSeed));
    color = mix(color, uRubric, step(0.93, vSeed));
    color = mix(color, uGold * 1.25, vGlow);
    gl_FragColor = vec4(color, ink * vAlpha * (0.55 + 0.45 * vGlow + 0.25 * step(0.72, vSeed)));
  }
`;

function buildAtlas(fontFamily: string) {
  const glyphs = Array.from(new Set(Array.from(VERSE.replace(/[\s,.]/g, "")))).slice(0, GRID * GRID - WORDS.length);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = GRID * CELL;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const entries = [...glyphs, ...WORDS];
  entries.forEach((text, i) => {
    const cx = (i % GRID) * CELL + CELL / 2;
    const cy = Math.floor(i / GRID) * CELL + CELL / 2;
    const isWord = text.length > 2;
    ctx.font = `${isWord ? 34 : 92}px ${fontFamily}`;
    ctx.fillText(text, cx, cy + (isWord ? 0 : 4));
  });
  return { canvas, letterCount: glyphs.length, wordStart: glyphs.length, wordCount: WORDS.length };
}

export default function WordRiver({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      const fontFamily =
        getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "serif";
      try {
        await document.fonts.load(`92px ${fontFamily}`, "λόγος");
      } catch {
        /* fall back to whatever font is available */
      }
      if (disposed) return;

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = window.matchMedia("(max-width: 768px)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "high-performance" });
      } catch {
        return; // No WebGL: the hero still works without the scene
      }
      const pixelRatio = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75);
      renderer.setPixelRatio(pixelRatio);
      renderer.setClearColor(0x000000, 0);
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);

      const atlas = buildAtlas(fontFamily);
      const texture = new THREE.CanvasTexture(atlas.canvas);
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.anisotropy = 4;

      const count = small ? 1400 : 3200;
      const depth = 160;
      const base = new Float32Array(count * 3);
      const glyph = new Float32Array(count);
      const seed = new Float32Array(count);
      const size = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const isWord = Math.random() < 0.035;
        // Gaussian-ish radius so the stream has a bright core and soft edges
        const r = 1.2 + Math.abs((Math.random() + Math.random() + Math.random() - 1.5) * 5.5);
        base[i * 3] = Math.random() * Math.PI * 2; // angle
        base[i * 3 + 1] = r; // radius
        base[i * 3 + 2] = Math.random() * depth; // depth offset
        glyph[i] = isWord
          ? atlas.wordStart + Math.floor(Math.random() * atlas.wordCount)
          : Math.floor(Math.random() * atlas.letterCount);
        seed[i] = Math.random();
        size[i] = isWord ? 2.6 + Math.random() * 1.2 : 0.55 + Math.random() * 0.9;
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      geometry.setAttribute("aBase", new THREE.BufferAttribute(base, 3));
      geometry.setAttribute("aGlyph", new THREE.BufferAttribute(glyph, 1));
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
      geometry.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -depth / 2), depth);

      const uniforms = {
        uTime: { value: 0 },
        uTravel: { value: 0 },
        uDepth: { value: depth },
        uPixelRatio: { value: pixelRatio },
        uPointer: { value: new THREE.Vector2(9, 9) },
        uAspect: { value: 1 },
        uAtlas: { value: texture },
        uPaper: { value: new THREE.Color("#f1ebdf") },
        uGold: { value: new THREE.Color("#c6a25a") },
        uRubric: { value: new THREE.Color("#d0492f") },
      };
      const material = new THREE.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const points = new THREE.Points(geometry, material);
      scene.add(points);

      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
        camera.aspect = width / Math.max(height, 1);
        camera.updateProjectionMatrix();
        uniforms.uAspect.value = camera.aspect;
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      // Pointer (smoothed) and gentle camera sway
      const pointer = new THREE.Vector2(9, 9);
      const look = new THREE.Vector2(0, 0);
      const onMove = (e: PointerEvent) => {
        const r = host.getBoundingClientRect();
        pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      };
      const onLeave = () => pointer.set(9, 9);
      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", onLeave);

      // Scrolling gives the flight a push forward
      let lastScroll = window.scrollY;
      let boost = 0;

      // Only animate while visible
      let visible = true;
      const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
      io.observe(host);

      const clock = new THREE.Clock();
      let travel = 0;
      const frame = () => {
        if (!visible || document.hidden) return;
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.elapsedTime;

        const sy = window.scrollY;
        boost += (Math.min(Math.abs(sy - lastScroll), 120) * 0.25 - boost) * 0.08;
        lastScroll = sy;

        travel += dt * (6 + boost);
        uniforms.uTime.value = t;
        uniforms.uTravel.value = travel;

        const target = pointer.x > 5 ? new THREE.Vector2(0, 0) : pointer;
        uniforms.uPointer.value.lerp(pointer, 0.12);
        look.lerp(target, 0.03);
        camera.position.set(look.x * 0.8, look.y * 0.5, 0);
        camera.lookAt(look.x * 2.5, look.y * 1.5, -30);
        camera.rotation.z = Math.sin(t * 0.15) * 0.04;

        renderer.render(scene, camera);
      };

      if (reduced) {
        uniforms.uTravel.value = 40;
        camera.lookAt(0, 0, -30);
        renderer.render(scene, camera);
      } else {
        renderer.setAnimationLoop(frame);
      }

      // Fade the canvas in once the first frame is ready
      renderer.domElement.style.opacity = "0";
      renderer.domElement.style.transition = "opacity 2.4s cubic-bezier(0.16,1,0.3,1)";
      requestAnimationFrame(() => (renderer.domElement.style.opacity = "1"));

      cleanup = () => {
        renderer.setAnimationLoop(null);
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerleave", onLeave);
        geometry.dispose();
        material.dispose();
        texture.dispose();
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
