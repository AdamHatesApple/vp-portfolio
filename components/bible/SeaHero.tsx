"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DAILY, todayIndex } from "./daily";
import type { SiteText } from "../../sanity/siteTextFields";

/**
 * The /bible opening: a sea made of the letters of Exodus 14:21–22, Hebrew on the left
 * and Greek on the right. It rolls in swells; the pointer sends waves through it. Press
 * (or tap) and the sea divides into two walls of letters, Hebrew and Greek, with dry
 * ground between them (Ex 14:22). The heading's letters, rimmed in gold, go down into the
 * sea as it divides, Hebrew into the Hebrew side and Greek into the Greek; then the letters
 * of the day's verse rise out of the side of their own language and write it in the middle.
 */

// Exodus 14:21–22 (WLC), consonants only so each letter reads at small size
const SOURCE_HE =
  "ויט משה את ידו על הים ויולך יהוה את הים ברוח קדים עזה כל הלילה וישם את הים לחרבה ויבקעו המים ויבאו בני ישראל בתוך הים ביבשה והמים להם חמה מימינם ומשמאלם";
// the same verses in the Septuagint (Greek text of Brenton's 1851 edition, public domain),
// in capitals without accents, as the old uncial manuscripts were written
const SOURCE_GR = (
  "Ἐξέτεινε δὲ Μωυσῆς τὴν χεῖρα ἐπὶ τὴν θάλασσαν καὶ ὑπήγαγε Κύριος τὴν θάλασσαν ἐν ἀνέμῳ νότῳ βιαίῳ ὅλην τὴν νύκτα " +
  "καὶ ἐποίησε τὴν θάλασσαν ξηράν καὶ ἐσχίσθη τὸ ὕδωρ καὶ εἰσῆλθον οἱ υἱοὶ Ἰσραὴλ εἰς μέσον τῆς θαλάσσης κατὰ τὸ ξηρόν " +
  "καὶ τὸ ὕδωρ αὐτῆς τεῖχος ἐκ δεξιῶν καὶ τεῖχος ἐξ εὐωνύμων"
)
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toUpperCase();
const HE = SOURCE_HE.replace(/\s/g, "");
const GR = SOURCE_GR.replace(/\s/g, "");
const HE_GLYPHS = Array.from(new Set(HE.split("")));
const GR_GLYPHS = Array.from(new Set(GR.split("")));
const GLYPHS = [...HE_GLYPHS, ...GR_GLYPHS];
const GRID = 8;
const CELL = 96;
const RIPPLES = 8;
const TRAIL = 48; // remembered segments of the pointer's path (one per 0.1 s at most)

// the heading on the first screen, the words of Exodus 14:21 the sea is named for
const TITLE_HE = "וַיִּבָּקְעוּ הַמָּיִם".normalize("NFC");
const TITLE_GR = "καὶ ἐσχίσθη τὸ ὕδωρ".normalize("NFC");

// the heading and today's verse are written with their own letters (vowel points,
// breathings and accents and all), which live in the sea when they are not standing
const VGRID = 10;
const VCELL = 192;
const VFILL = 0.55; // font size as a share of the cell, leaving room for accents and descenders
const VDEPTH = 8; // how far in front of the eye the verse stands

// the gold rim of the heading when the page has to show it as plain text
const RIM = { WebkitTextStroke: "0.6px #d9a441", paintOrder: "stroke fill" } as const;

/** split into letters as a reader sees them (a base letter with its accents is one) */
function graphemes(text: string) {
  const out: { g: string; at: number }[] = [];
  let at = 0;
  for (const ch of Array.from(text)) {
    if (/\p{M}/u.test(ch) && out.length) out[out.length - 1].g += ch;
    else out.push({ g: ch, at });
    at += ch.length;
  }
  return out;
}

const vertexShader = /* glsl */ `
  attribute vec2 aBase;
  attribute float aGlyphHe;
  attribute float aGlyphGr;
  attribute float aSeed;
  uniform float uTime;
  uniform float uCx;
  uniform float uW;
  uniform float uH;
  uniform float uFront;
  uniform float uSurge;
  uniform vec4 uRip[${RIPPLES}];
  uniform vec2 uPtr;      // pointer in normalised screen coordinates
  uniform float uAspect;
  uniform float uPtrOn;
  uniform vec4 uTrail[${TRAIL}];   // segment end: screen x, y, time, strength
  uniform vec2 uTrailV[${TRAIL}];  // segment start: screen x, y
  uniform vec4 uWake[${TRAIL}];    // the same segment on the sea: end x, z, start x, z
  uniform float uSeaReact;         // 1 while the sea is whole, 0 once it has divided
  uniform float uFocus;            // distance the lens is focused at
  uniform float uPixelRatio;
  uniform vec4 uVerseBox;          // where the verse stands on screen: centre x, y, half width, half height
  uniform float uForm;             // 0 the verse is in the sea, 1 it stands written
  uniform vec4 uTitleBox;          // the same for the heading
  uniform float uTitleDim;
  varying float vGlyph;
  varying float vAlpha;
  varying vec3 vColor;
  varying float vBlur;

  // long swells rolling in toward the shore, with chop on top
  float wave(vec2 p, float t) {
    return 0.3 * sin(p.y * 0.12 + t * 0.55 + sin(p.x * 0.04 + t * 0.1) * 1.4)
         + 0.14 * sin(p.x * 0.21 + t * 0.7 + p.y * 0.15)
         + 0.07 * sin(p.y * 0.37 - t * 0.85 + p.x * 0.08)
         + 0.025 * sin((p.x + p.y) * 0.9 + t * 1.3);
  }
  // rings sent out by the pointer: a crest that travels outward and dies away
  float ripples(vec2 p, float t) {
    float r = 0.0;
    for (int i = 0; i < ${RIPPLES}; i++) {
      vec4 q = uRip[i];
      float age = t - q.z;
      if (q.w <= 0.0 || age < 0.0 || age > 7.0) continue;
      float d = distance(p, q.xy);
      float front = age * 4.5;
      // a soft swell that spreads and fades: wide envelope, long wavelength, gentle start
      float env = exp(-pow((d - front) / 4.0, 2.0)) * exp(-age * 0.6) * smoothstep(0.0, 0.8, age) / (1.0 + d * 0.08);
      r += q.w * env * sin((d - front) * 0.75) * smoothstep(7.0, 5.0, age);
    }
    return r;
  }

  void main() {
    vec2 b = aBase;
    float rip = ripples(b, uTime);
    // the pointer drawn across the whole sea leaves a wake on the surface: a soft dip
    // where it passed and low rings that roll outward and fade, never a hole or a jump
    float wake = 0.0;
    if (uSeaReact > 0.001) {
      for (int i = 0; i < ${TRAIL}; i++) {
        vec4 q = uTrail[i];
        float age = uTime - q.z;
        if (q.w <= 0.0 || age < 0.0 || age > 4.8) continue;
        vec4 w = uWake[i];
        vec2 seg = w.xy - w.zw;
        float h = clamp(dot(b - w.zw, seg) / max(dot(seg, seg), 1e-4), 0.0, 1.0);
        float d = distance(b, w.zw + seg * h);
        if (d > 18.0) continue;
        float win = (1.0 - exp(-age * 4.0)) * smoothstep(4.8, 2.8, age);
        float front = age * 3.2;
        float ring = exp(-pow((d - front) / 2.4, 2.0)) * sin((d - front) * 1.1) / (1.0 + front * 0.18);
        float dip = -0.7 * exp(-d * d / 4.0) * exp(-age * 1.3);
        wake += q.w * win * (ring + dip);
      }
      wake *= uSeaReact;
    }
    float y = wave(b, uTime) + rip * 0.55 + wake * 0.45;
    float x = b.x;

    // pressed: the sea divides from the shore outward to the horizon
    float open = smoothstep(uFront - 6.0, uFront + 6.0, b.y) * uW;
    float a = abs(b.x - uCx);
    float s = sign(b.x - uCx + 1e-4);
    float wall = 0.0;
    if (open > 0.01 && a < open) {
      float k = 1.0 - a / open;           // 1 at the centre line, 0 at the edge
      x = uCx + s * (open + k * open * 0.22);
      wall = pow(k, 0.75);
      float rise = open / max(uW, 0.01);
      // the walls overshoot a little as they stand up, then settle and breathe
      // the walls rise with one soft settling sway, then stand and breathe slowly
      y = wall * uH * rise * (1.0 + uSurge * 0.08 * sin(b.y * 0.08 + uTime * 1.2))
        + wave(b, uTime) * 0.2 + aSeed * 0.4 * wall;
      x += s * wall * 0.25 * sin(b.y * 0.07 + uTime * 0.4 + aSeed);
      // spray torn off the top of the walls
      float crest = smoothstep(0.82, 1.0, wall);
      float lift = fract(aSeed * 7.3 + uTime * 0.35);
      y += crest * lift * 2.2 * rise;
      x -= s * crest * lift * 0.8;
    } else if (open > 0.01) {
      y += uH * 0.12 * smoothstep(open * 2.4, open, a) * (open / max(uW, 0.01));
    }
    // after the division only the standing water answers the cursor, plus the strip of
    // sea the walls push up beside them; the open sea further out stays still
    float react = open > 0.01 ? (a < open ? clamp(wall * 1.6, 0.0, 1.0) : smoothstep(open * 2.0, open, a) * 0.5) : 0.0;

    vec4 mv = modelViewMatrix * vec4(x, y, b.y, 1.0);
    // the pointer's path scatters the letters it passes: each one is flung out along
    // the stroke and into depth (toward or away from the eye), drifts, then slowly
    // gathers back to its place. Measured on screen, so only what the cursor crossed moves.
    vec4 clip = projectionMatrix * mv;
    vec2 sp = clip.xy / clip.w;
    vec3 rnd = vec3(fract(aSeed * 91.7), fract(aSeed * 53.3 + 0.3), fract(aSeed * 17.9 + 0.7)) * 2.0 - 1.0;
    vec3 disp = vec3(0.0);
    for (int i = 0; i < ${TRAIL}; i++) {
      vec4 q = uTrail[i];
      float age = uTime - q.z;
      if (react < 0.01) break;
      if (q.w <= 0.0 || age < 0.0 || age > 4.8) continue;
      // distance to the stroke as a line segment, so the wake is one continuous path
      vec2 a0 = uTrailV[i] * vec2(uAspect, 1.0);
      vec2 a1 = q.xy * vec2(uAspect, 1.0);
      vec2 p0 = sp * vec2(uAspect, 1.0);
      vec2 seg = a1 - a0;
      float h = clamp(dot(p0 - a0, seg) / max(dot(seg, seg), 1e-6), 0.0, 1.0);
      vec2 dv = p0 - (a0 + seg * h);
      float fall = exp(-dot(dv, dv) / 0.02);
      if (fall < 0.015) continue;
      // eased: out over about a second, home again over five or six; no sudden start
      float env = (1.0 - exp(-age * 3.0)) * exp(-age * 0.42) * smoothstep(4.8, 2.8, age);
      vec2 along = seg / max(length(seg), 1e-4);
      vec2 away = dv / max(length(dv), 1e-4);
      float side = sign(dot(away, vec2(-along.y, along.x)) + 1e-4);
      // a little eddy on each side of the stroke, like a hand drawn through water
      vec2 curl = vec2(-along.y, along.x) * side * 0.5 + along * (0.7 + rnd.x * 0.3);
      vec2 dir = away * 1.0 + curl * 0.35 * cos(age * 0.9) + rnd.xy * 0.25;
      disp.xy += dir * fall * env * q.w;
      disp.z += (rnd.z * 0.8 + 0.35) * fall * env * q.w * 2.2; // mostly toward the eye
    }
    disp *= react;
    disp /= 1.0 + length(disp) * 0.35; // many strokes over one place don't send letters off screen
    // the letters keep their distance: they lean away before the cursor reaches them,
    // leaving a clear space around it that closes softly once it moves on
    {
      vec2 dv = (sp - uPtr) * vec2(uAspect, 1.0);
      float r = length(dv);
      float keep = uPtrOn * exp(-r * r / 0.02) * react;
      vec2 away = dv / max(r, 1e-4);
      disp.xy += away * keep * (0.4 + rnd.y * 0.08);
      disp.z += (rnd.z * 0.5 + 0.4) * keep * 0.5;
    }
    float scatter = clamp(length(disp), 0.0, 1.0);
    mv.xyz += vec3(disp.xy * 0.1, disp.z * 0.32) * (-mv.z);
    mv.z = min(mv.z, -1.5);
    gl_Position = projectionMatrix * mv;
    // depth of field: letters off the focal distance soften and swell, like a lens
    float depth = -mv.z;
    vBlur = clamp(abs(1.0 / depth - 1.0 / uFocus) * uFocus * 0.55, 0.0, 0.7);
    gl_PointSize = (26.0 + aSeed * 8.0) * uPixelRatio * (1.0 / depth) * 9.0 * (1.0 + vBlur * 0.5);

    // Hebrew on the left, Greek on the right
    vGlyph = (b.x - uCx) < 0.0 ? aGlyphHe : aGlyphGr;
    float far = smoothstep(-150.0, -40.0, b.y);
    vAlpha = mix(0.15, 1.0, far) * (0.55 + 0.45 * aSeed);
    float crestC = clamp(y * 0.3 + abs(rip) * 0.6 + max(wake, 0.0) * 0.25, 0.0, 1.0);
    vec3 deep = vec3(0.12, 0.34, 0.42);
    vec3 foam = vec3(0.86, 0.95, 1.0);
    vColor = mix(deep, foam, max(crestC, wall * 0.85));
    vColor = mix(vColor, vec3(1.0, 0.86, 0.6), scatter * 0.55); // letters catch gold light as they fly
    vAlpha *= 1.0 - scatter * 0.15;
    vAlpha *= (1.0 - vBlur * 0.5) * exp(-max(depth - 25.0, 0.0) * 0.012); // soft focus, then haze
    // the sea grows quiet behind the verse so it can be read
    vec2 vb = abs(gl_Position.xy / gl_Position.w - uVerseBox.xy) / max(uVerseBox.zw, vec2(1e-3));
    vAlpha *= 1.0 - 0.82 * uForm * (1.0 - smoothstep(0.9, 1.7, max(vb.x, vb.y)));
    vec2 tb = abs(gl_Position.xy / gl_Position.w - uTitleBox.xy) / max(uTitleBox.zw, vec2(1e-3));
    vAlpha *= 1.0 - 0.7 * uTitleDim * (1.0 - smoothstep(0.9, 1.8, max(tb.x, tb.y)));
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uAtlas;
  varying float vGlyph;
  varying float vAlpha;
  varying vec3 vColor;
  varying float vBlur;
  void main() {
    float g = floor(vGlyph + 0.5);
    vec2 cell = vec2(mod(g, ${GRID}.0), floor(g / ${GRID}.0));
    // keep the glyph its own size while the sprite swells with blur
    vec2 pc = (gl_PointCoord - 0.5) * (1.0 + vBlur * 0.5) + 0.5;
    float inside = step(0.0, pc.x) * step(pc.x, 1.0) * step(0.0, pc.y) * step(pc.y, 1.0);
    vec2 uv = (cell + clamp(pc, 0.02, 0.98)) / ${GRID}.0;
    float sharp = texture2D(uAtlas, uv, vBlur * 2.4).a * inside;
    // out of focus a letter becomes a soft disc of light (bokeh)
    float disc = smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5)) * 0.12;
    float a = mix(sharp, max(sharp, disc), smoothstep(0.4, 0.7, vBlur));
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor * a * vAlpha, 1.0);
  }
`;

// the written letters: the heading and today's verse. Each has a home in the sea, on the
// side of its own language (Hebrew left of the division, Greek right), and a place in
// its line on the screen. The heading stands at first and goes down into the sea when
// it divides; the verse rises out of the sea and stands in the middle.
const verseVertex = /* glsl */ `
  attribute vec2 aBase;     // home in the sea: x is measured from the line of division
  attribute vec2 aTarget;   // place in the written line, in normalised screen coordinates
  attribute float aGlyph;
  attribute float aSeed;
  attribute float aOrder;   // 0 first letter of its line … 1 last
  attribute float aKind;    // 0 heading, 1 today's verse
  attribute float aSize;    // size when written, in device pixels
  uniform float uTime;
  uniform float uCx;
  uniform float uW;
  uniform float uH;
  uniform float uFront;
  uniform float uForm;
  uniform float uTitle;
  uniform float uTan;
  uniform float uAspect;
  uniform float uPixelRatio;
  varying float vGlyph;
  varying vec3 vFill;
  varying vec3 vRim;

  float wave(vec2 p, float t) {
    return 0.3 * sin(p.y * 0.12 + t * 0.55 + sin(p.x * 0.04 + t * 0.1) * 1.4)
         + 0.14 * sin(p.x * 0.21 + t * 0.7 + p.y * 0.15)
         + 0.07 * sin(p.y * 0.37 - t * 0.85 + p.x * 0.08)
         + 0.025 * sin((p.x + p.y) * 0.9 + t * 1.3);
  }

  void main() {
    vec2 b = vec2(uCx + aBase.x, aBase.y);
    float y = wave(b, uTime);
    float x = b.x;
    float open = smoothstep(uFront - 6.0, uFront + 6.0, b.y) * uW;
    float a = abs(aBase.x);
    float s = sign(aBase.x);
    float wall = 0.0;
    if (open > 0.01 && a < open) {
      float k0 = 1.0 - a / open;
      x = uCx + s * (open + k0 * open * 0.22);
      wall = pow(k0, 0.75);
      y = wall * uH * (open / max(uW, 0.01)) + wave(b, uTime) * 0.2 + aSeed * 0.4 * wall;
    } else if (open > 0.01) {
      y += uH * 0.12 * smoothstep(open * 2.4, open, a) * (open / max(uW, 0.01));
    }
    vec4 mv = modelViewMatrix * vec4(x, y, b.y, 1.0);
    mv.z = min(mv.z, -1.5);

    // one letter after another, in reading order
    float f = mix(uTitle, uForm, aKind);
    float k = clamp(f * 1.7 - aOrder * 0.7, 0.0, 1.0);
    k = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    vec3 tgt = vec3(aTarget.x * uTan * uAspect * ${VDEPTH}.0, aTarget.y * uTan * ${VDEPTH}.0, -${VDEPTH}.0);
    vec3 p = mix(mv.xyz, tgt, k);
    // they travel in an arc, each a little differently, and settle without a jolt
    float arc = sin(k * 3.14159);
    p.y += arc * (0.9 + aSeed * 1.1);
    p.x += arc * (aSeed - 0.5) * 2.4;
    p.z += arc * (fract(aSeed * 7.7) - 0.3) * 1.5;
    gl_Position = projectionMatrix * vec4(p, 1.0);

    float seaSize = (26.0 + aSeed * 8.0) * uPixelRatio * (1.0 / -mv.z) * 9.0 * 1.2;
    gl_PointSize = mix(seaSize, aSize, k);

    float far = smoothstep(-150.0, -40.0, b.y);
    vec3 sea = mix(vec3(0.12, 0.34, 0.42), vec3(0.86, 0.95, 1.0), max(clamp(y * 0.3, 0.0, 1.0), wall * 0.85))
      * mix(0.15, 1.0, far) * (0.55 + 0.45 * aSeed) * exp(-max(-mv.z - 25.0, 0.0) * 0.012);
    vec3 gold = vec3(1.0, 0.76, 0.4) * 0.82;
    // the heading: ivory letters with a rim of gold. the verse: gold through and through
    // (linear light: the bloom and the screen's curve lift these a good deal)
    vec3 fill = mix(vec3(0.44, 0.4, 0.31), gold, aKind);
    vec3 rim = vec3(1.0, 0.4, 0.05) * 1.1 * (1.0 - aKind);
    float lit = smoothstep(0.0, 0.35, k);
    vFill = mix(sea, fill * (1.0 + arc * 0.6), lit);
    vRim = rim * (1.0 + arc * 0.6) * lit;
    vGlyph = aGlyph;
  }
`;
const verseFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  varying float vGlyph;
  varying vec3 vFill;
  varying vec3 vRim;
  void main() {
    float g = floor(vGlyph + 0.5);
    vec2 cell = vec2(mod(g, ${VGRID}.0), floor(g / ${VGRID}.0));
    // red: the letter itself · green: a line drawn round its outline
    vec4 t = texture2D(uAtlas, (cell + clamp(gl_PointCoord, 0.01, 0.99)) / ${VGRID}.0);
    float rim = t.g * (1.0 - t.r);
    if (max(t.r, rim) < 0.02) discard;
    gl_FragColor = vec4(vFill * t.r + vRim * rim, 1.0);
  }
`;

function buildVerseAtlas(glyphs: string[], hebrew: string, greek: string) {
  const c = document.createElement("canvas");
  c.width = c.height = VGRID * VCELL;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "lighter";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  ctx.lineWidth = VCELL * 0.026;
  ctx.strokeStyle = "#0f0";
  ctx.fillStyle = "#f00";
  glyphs.slice(0, VGRID * VGRID).forEach((g, i) => {
    ctx.font = `${VCELL * VFILL}px ${/[֐-׿]/.test(g) ? hebrew : greek}`;
    const x = (i % VGRID) * VCELL + VCELL / 2;
    const y = Math.floor(i / VGRID) * VCELL + VCELL * 0.66;
    ctx.strokeText(g, x, y);
    ctx.fillText(g, x, y);
  });
  return c;
}

// the dry ground between the walls, and the light at the end of the path
const groundVertex = /* glsl */ `
  varying vec2 vP;
  void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const groundFragment = /* glsl */ `
  uniform float uCx;
  uniform float uW;
  uniform float uFront;
  uniform float uTime;
  uniform float uForm;
  varying vec2 vP;
  void main() {
    float open = smoothstep(uFront - 6.0, uFront + 6.0, vP.y) * uW;
    float inside = smoothstep(open, open * 0.6, abs(vP.x - uCx)) * step(0.01, open);
    float far = smoothstep(10.0, -140.0, vP.y);
    vec3 sand = vec3(0.32, 0.25, 0.17) * (0.5 + 0.5 * far);
    // the light at the end of the way dims while the verse stands in front of it
    vec3 light = vec3(1.0, 0.82, 0.5) * pow(far, 3.0) * 1.6 * (1.0 - 0.8 * uForm);
    float ripple = 0.08 * sin(vP.y * 2.0 + sin(vP.x * 3.0));
    vec3 c = (sand + light) * (0.85 + ripple);
    gl_FragColor = vec4(c * inside, inside);
  }
`;

function buildAtlas(hebrew: string, greek: string) {
  const c = document.createElement("canvas");
  c.width = c.height = GRID * CELL;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  GLYPHS.forEach((g, i) => {
    ctx.font = `${CELL * (i < HE_GLYPHS.length ? 0.72 : 0.66)}px ${i < HE_GLYPHS.length ? hebrew : greek}`;
    ctx.fillText(g, (i % GRID) * CELL + CELL / 2, Math.floor(i / GRID) * CELL + CELL / 2 + CELL * 0.04);
  });
  return c;
}

export type VerseWording = { ref: string; refKo?: string | null; kjv?: string | null; ko?: string | null };

export default function SeaHero({ text, verses }: { text: SiteText; verses: VerseWording[] }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const [idx, setIdx] = useState<number | null>(null);
  const [drawn, setDrawn] = useState(false); // the verse is being written by the sea's letters
  const [titleDrawn, setTitleDrawn] = useState(false); // and so is the heading
  const openRef = useRef(false);
  const verseRef = useRef<HTMLParagraphElement>(null);
  const heRef = useRef<HTMLParagraphElement>(null);
  const grRef = useRef<HTMLParagraphElement>(null);
  const resetRef = useRef<() => void>(() => {});

  useEffect(() => setIdx(todayIndex()), []);
  // the buttons under the verse take presses only once they can be seen, so the press that
  // divides the sea can never land on one of them
  const [live, setLive] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLive(opened), opened ? 4300 : 0);
    return () => clearTimeout(t);
  }, [opened]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const [THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/postprocessing/EffectComposer.js"),
        import("three/examples/jsm/postprocessing/RenderPass.js"),
        import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
        import("three/examples/jsm/postprocessing/OutputPass.js"),
      ]);
      const css = getComputedStyle(document.body);
      const family = css.getPropertyValue("--font-hebrew").trim() || "serif";
      const greekFamily = css.getPropertyValue("--font-greek-serif").trim() || "serif";
      const today = DAILY[todayIndex()];
      const verse = today.orig.normalize("NFC");
      try {
        await Promise.all([
          document.fonts.load(`70px ${family}`, "אבג" + TITLE_HE + (today.lang === "hbo" ? verse : "")),
          document.fonts.load(`70px ${greekFamily}`, "ΑΒΓ" + TITLE_GR + (today.lang === "grc" ? verse : "")),
        ]);
      } catch {
        /* fall back */
      }
      if (disposed) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
      } catch {
        return;
      }
      const rect0 = host.getBoundingClientRect();
      const small = rect0.width < 768;
      const pixelRatio = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75);
      renderer.setPixelRatio(pixelRatio);
      renderer.setClearColor(0x03080c, 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.4s ease;touch-action:pan-y;";

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x03080c, 40, 150);
      const camera = new THREE.PerspectiveCamera(small ? 62 : 50, rect0.width / rect0.height, 0.1, 400);
      camera.position.set(0, 5.2, 14);

      // the sea of letters
      const step = small ? 0.62 : 0.46;
      const xs = small ? 22 : 42;
      const base: number[] = [];
      const glyphHe: number[] = [];
      const glyphGr: number[] = [];
      const seed: number[] = [];
      let hi = 0;
      let gi = 0;
      for (let z = 10; z > -150; z -= step * (z < -40 ? 1.6 : 1)) {
        const row: number[] = [];
        for (let x = -xs; x <= xs; x += step * (z < -40 ? 1.6 : 1)) {
          base.push(x + (Math.random() - 0.5) * step * 0.5, z + (Math.random() - 0.5) * step * 0.5);
          seed.push(Math.random());
          glyphGr.push(HE_GLYPHS.length + GR_GLYPHS.indexOf(GR[gi++ % GR.length])); // Greek reads left to right
          row.push(glyphHe.length);
          glyphHe.push(0);
        }
        for (let k = row.length - 1; k >= 0; k--) glyphHe[row[k]] = HE_GLYPHS.indexOf(HE[hi++ % HE.length]); // Hebrew right to left
      }
      const N = seed.length;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      geometry.setAttribute("aBase", new THREE.BufferAttribute(new Float32Array(base), 2));
      geometry.setAttribute("aGlyphHe", new THREE.BufferAttribute(new Float32Array(glyphHe), 1));
      geometry.setAttribute("aGlyphGr", new THREE.BufferAttribute(new Float32Array(glyphGr), 1));
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(seed), 1));
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -70), 200);
      const atlas = new THREE.CanvasTexture(buildAtlas(family, greekFamily));
      atlas.flipY = false;
      const u = {
        uTime: { value: 0 },
        uCx: { value: 0 },
        uW: { value: 0 },
        uH: { value: small ? 7 : 9 },
        uFront: { value: 20 },
        uSurge: { value: 0 },
        uRip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0)) },
        uPtr: { value: new THREE.Vector2(0, -9) },
        uAspect: { value: 1 },
        uTrail: { value: Array.from({ length: TRAIL }, () => new THREE.Vector4(0, 0, -99, 0)) },
        uTrailV: { value: Array.from({ length: TRAIL }, () => new THREE.Vector2()) },
        uFocus: { value: 24 },
        uWake: { value: Array.from({ length: TRAIL }, () => new THREE.Vector4(1e4, 1e4, 1e4, 1e4)) },
        uSeaReact: { value: 1 },
        uPtrOn: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uAtlas: { value: atlas },
        uVerseBox: { value: new THREE.Vector4(0, 0, 0.001, 0.001) },
        uForm: { value: 0 },
        uTitleBox: { value: new THREE.Vector4(0, 0, 0.001, 0.001) },
        uTitleDim: { value: 0 },
      };
      const points = new THREE.Points(
        geometry,
        new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      scene.add(points);

      const groundU = { uCx: u.uCx, uW: u.uW, uFront: u.uFront, uTime: u.uTime, uForm: u.uForm };
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(120, 170, 1, 1).rotateX(-Math.PI / 2).translate(0, -0.9, -70),
        new THREE.ShaderMaterial({ vertexShader: groundVertex, fragmentShader: groundFragment, uniforms: groundU, transparent: true, depthWrite: false }),
      );
      scene.add(ground);

      // the written letters: the heading (Hebrew and Greek) and today's verse
      const lines = [
        { text: TITLE_HE, kind: 0, side: -1, el: () => heRef.current },
        { text: TITLE_GR, kind: 0, side: 1, el: () => grRef.current },
        // the verse comes out of the sea of its own language
        { text: verse, kind: 1, side: today.lang === "hbo" ? -1 : 1, el: () => verseRef.current as HTMLElement | null },
      ];
      const letters = lines.flatMap((line, li) => {
        const ls = graphemes(line.text).filter((l) => /\S/.test(l.g));
        return ls.map((l, i) => ({ ...l, li, order: ls.length > 1 ? i / (ls.length - 1) : 0 }));
      });
      const vGlyphs = Array.from(new Set(letters.map((l) => l.g)));
      const VN = letters.length;
      const vBase = new Float32Array(VN * 2);
      const vTarget = new Float32Array(VN * 2);
      const vGlyph = new Float32Array(VN);
      const vSeed = new Float32Array(VN);
      const vOrder = new Float32Array(VN);
      const vKind = new Float32Array(VN);
      const vSize = new Float32Array(VN).fill(60);
      letters.forEach((l, i) => {
        // scattered through the near water, Hebrew to the left of the division, Greek to the right
        vBase[i * 2] = lines[l.li].side * ((small ? 1.5 : 2.5) + Math.random() * (small ? 7 : 12));
        vBase[i * 2 + 1] = -3 - Math.random() * 26;
        vGlyph[i] = vGlyphs.indexOf(l.g);
        vSeed[i] = Math.random();
        vOrder[i] = l.order;
        vKind[i] = lines[l.li].kind;
      });
      const verseGeo = new THREE.BufferGeometry();
      verseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(VN * 3), 3));
      verseGeo.setAttribute("aBase", new THREE.BufferAttribute(vBase, 2));
      const targetAttr = new THREE.BufferAttribute(vTarget, 2);
      verseGeo.setAttribute("aTarget", targetAttr);
      verseGeo.setAttribute("aGlyph", new THREE.BufferAttribute(vGlyph, 1));
      verseGeo.setAttribute("aSeed", new THREE.BufferAttribute(vSeed, 1));
      verseGeo.setAttribute("aOrder", new THREE.BufferAttribute(vOrder, 1));
      verseGeo.setAttribute("aKind", new THREE.BufferAttribute(vKind, 1));
      const sizeAttr = new THREE.BufferAttribute(vSize, 1);
      verseGeo.setAttribute("aSize", sizeAttr);
      verseGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -20), 200);
      const verseAtlas = new THREE.CanvasTexture(buildVerseAtlas(vGlyphs, family, greekFamily));
      verseAtlas.flipY = false;
      const vu = {
        uTime: u.uTime,
        uCx: u.uCx,
        uW: u.uW,
        uH: u.uH,
        uFront: u.uFront,
        uForm: u.uForm,
        uTitle: { value: 0 },
        uTan: { value: 1 },
        uAspect: u.uAspect,
        uPixelRatio: u.uPixelRatio,
        uAtlas: { value: verseAtlas },
      };
      const versePoints = new THREE.Points(
        verseGeo,
        new THREE.ShaderMaterial({ vertexShader: verseVertex, fragmentShader: verseFragment, uniforms: vu, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }),
      );
      versePoints.renderOrder = 2;
      scene.add(versePoints);
      // each letter's place is read from the page's own (unseen) line of text, so the words
      // wrap and scale exactly as the browser would set them
      const laid = lines.map(() => false);
      let laidOut = false; // the verse
      let titleLaid = false;
      let titleGoal = 0;
      let titleAt = Infinity; // when the heading comes back out of the sea
      const layout = () => {
        const r = host.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return;
        const range = document.createRange();
        const boxes = lines.map(() => [1e9, -1e9, 1e9, -1e9]);
        lines.forEach((line, li) => {
          const el = line.el();
          const node = el?.firstChild;
          if (!el || !node || node.nodeType !== Node.TEXT_NODE || node.textContent !== line.text) return;
          const size = (parseFloat(getComputedStyle(el).fontSize) * pixelRatio) / VFILL;
          const bx = boxes[li];
          letters.forEach((l, i) => {
            if (l.li !== li) return;
            range.setStart(node, l.at);
            range.setEnd(node, l.at + l.g.length);
            const c = range.getBoundingClientRect();
            const cx = c.left + c.width / 2 - r.left;
            const cy = c.top + c.height / 2 - r.top;
            vTarget[i * 2] = (cx / r.width) * 2 - 1;
            vTarget[i * 2 + 1] = -((cy / r.height) * 2 - 1);
            vSize[i] = size;
            bx[0] = Math.min(bx[0], c.left - r.left);
            bx[1] = Math.max(bx[1], c.right - r.left);
            bx[2] = Math.min(bx[2], c.top - r.top);
            bx[3] = Math.max(bx[3], c.bottom - r.top);
          });
          laid[li] = true;
        });
        targetAttr.needsUpdate = true;
        sizeAttr.needsUpdate = true;
        vu.uTan.value = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const setBox = (v4: import("three").Vector4, x0: number, x1: number, y0: number, y1: number) =>
          v4.set((x0 + x1) / r.width - 1, -((y0 + y1) / r.height - 1), Math.max((x1 - x0) / r.width, 0.01), Math.max((y1 - y0) / r.height, 0.01));
        if (laid[2]) {
          const [x0, x1, y0, y1] = boxes[2];
          if (x1 > x0) setBox(u.uVerseBox.value, x0, x1, y0, y1);
          if (!laidOut) {
            laidOut = true;
            setDrawn(true);
          }
        }
        if (laid[0] && laid[1]) {
          const [a, b] = boxes;
          if (a[1] > a[0] && b[1] > b[0]) setBox(u.uTitleBox.value, Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3]));
          if (!titleLaid) {
            titleLaid = true;
            titleGoal = openRef.current ? 0 : 1;
            vu.uTitle.value = titleGoal;
            setTitleDrawn(true);
          }
        }
      };

      // a few stars over the sea
      const starGeo = new THREE.BufferGeometry();
      const sp: number[] = [];
      for (let i = 0; i < 900; i++) sp.push((Math.random() - 0.5) * 400, 8 + Math.random() * 120, -160 - Math.random() * 60);
      starGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sp), 3));
      scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x9fb8c8, size: 0.6, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.7 })));

      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(rect0.width, rect0.height), 0.65, 0.5, 0.35);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());

      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
        composer.setSize(width, height);
        camera.aspect = width / Math.max(height, 1);
        camera.updateProjectionMatrix();
        layout();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      // pointer → a point on the sea; moving it sends waves out across the letters
      const ray = new THREE.Raycaster();
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const hit = new THREE.Vector3();
      const ndc = new THREE.Vector2();
      const look = new THREE.Vector2(); // smoothed pointer, for the camera
      let hx = 0;
      let ptrOn = false;
      let ripI = 0;
      let lastRip = { x: 1e9, z: 1e9, t: -1 };
      const now = () => u.uTime.value;
      const ripple = (x: number, z: number, amp: number) => {
        u.uRip.value[ripI].set(x, z, now(), amp);
        ripI = (ripI + 1) % RIPPLES;
        lastRip = { x, z, t: now() };
      };
      const toSea = (cx: number, cy: number) => {
        const r = host.getBoundingClientRect();
        ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        if (ray.ray.intersectPlane(plane, hit)) {
          hx = THREE.MathUtils.clamp(hit.x, -xs + 4, xs - 4);
        }
      };
      // remember the pointer's path as a ring of short segments, drawn from a smoothed
      // pointer each frame so the wake follows one soft curve
      let trailI = 0;
      const sm = new THREE.Vector2();
      let lastM = { x: 0, y: 0, t: -1 };
      const mark = () => {
        if (reduced || !ptrOn) {
          lastM.t = -1;
          return;
        }
        if (lastM.t < 0) {
          sm.copy(ndc);
          lastM = { x: sm.x, y: sm.y, t: now() };
          return;
        }
        const dx = (sm.x - lastM.x) * camera.aspect;
        const dy = sm.y - lastM.y;
        const dist = Math.hypot(dx, dy);
        // at most one segment per 0.1 s, so none is overwritten before it has faded out
        if (dist < 0.02 || now() - lastM.t < 0.1) return;
        const speed = dist / Math.max(now() - lastM.t, 0.016);
        const str = 0.3 + Math.min(speed, 2.5) * 0.3;
        u.uTrail.value[trailI].set(sm.x, sm.y, now(), str);
        u.uTrailV.value[trailI].set(lastM.x, lastM.y);
        // the same stretch of path on the sea surface, for the wake
        ray.setFromCamera(new THREE.Vector2(lastM.x, lastM.y), camera);
        const h0 = ray.ray.intersectPlane(plane, new THREE.Vector3());
        ray.setFromCamera(sm, camera);
        const h1 = ray.ray.intersectPlane(plane, new THREE.Vector3());
        if (h0 && h1) u.uWake.value[trailI].set(h1.x, h1.z, h0.x, h0.z);
        else u.uWake.value[trailI].set(1e4, 1e4, 1e4, 1e4);
        trailI = (trailI + 1) % TRAIL;
        lastM = { x: sm.x, y: sm.y, t: now() };
      };
      const onMove = (e: PointerEvent) => {
        ptrOn = true;
        toSea(e.clientX, e.clientY);
      };
      const onLeave = () => {
        ptrOn = false;
        lastM.t = -1;
      };
      let target = { cx: 0, w: 0, front: 20 };
      let shake = 0;
      let tNow = 0;
      let formGoal = 0;
      let formAt = Infinity; // when the letters start to rise
      let closeAt = Infinity; // when the waters come back together
      const divide = (e?: PointerEvent) => {
        if (e) toSea(e.clientX, e.clientY);
        if (openRef.current) {
          return;
        }
        openRef.current = true;
        layout();
        target = { cx: small ? 0 : hx * 0.4, w: small ? 3.4 : 5.5, front: -170 };
        shake = 1;
        u.uSurge.value = 1;
        ripple(target.cx, 6, 0.9);
        formAt = tNow + 1.2;
        closeAt = Infinity;
        // the heading goes down into the sea, each language into its own side
        titleGoal = 0;
        titleAt = Infinity;
        setOpened(true);
      };
      // Reset: the verse goes back into the sea, then the waters return
      resetRef.current = () => {
        if (!openRef.current || closeAt !== Infinity) return;
        formGoal = 0;
        formAt = Infinity;
        closeAt = tNow + (reduced ? 0 : 1.6);
        titleAt = closeAt + (reduced ? 0 : 2.2); // once the waters are back, the heading rises again
        setOpened(false);
      };
      host.addEventListener("pointermove", onMove);
      host.addEventListener("pointerleave", onLeave);
      host.addEventListener("pointerdown", divide);
      // the sea divides only when pressed (with reduced motion it opens at once)
      const auto = reduced ? window.setTimeout(() => divide(), 0) : 0;
      // now and then the sea throws a swell of its own
      let nextSwell = 1.5;

      let visible = true;
      const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
      io.observe(host);

      const clock = new THREE.Clock();
      let raf = 0;
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        const raw = Math.min(clock.getDelta(), 0.25);
        const t = clock.elapsedTime;
        tNow = t;
        if (t >= formAt) {
          formGoal = 1;
          formAt = Infinity;
        }
        if (t >= closeAt) {
          target = { cx: target.cx, w: 0, front: 20 };
          openRef.current = false;
          closeAt = Infinity;
        }
        if (t >= titleAt) {
          titleGoal = titleLaid ? 1 : 0;
          titleAt = Infinity;
        }
        if (!titleLaid || (!laidOut && openRef.current)) layout();
        const td = titleGoal - vu.uTitle.value;
        vu.uTitle.value += Math.sign(td) * Math.min(Math.abs(td), raw / (reduced ? 0.01 : titleGoal ? 2.8 : 2.4));
        u.uTitleDim.value += (vu.uTitle.value - u.uTitleDim.value) * Math.min(raw * 2, 1);
        // written over about three seconds; taken back a little faster
        const fd = formGoal - u.uForm.value;
        u.uForm.value += Math.sign(fd) * Math.min(Math.abs(fd), raw / (reduced ? 0.01 : formGoal ? 3.2 : 2.2));
        u.uTime.value = reduced ? 0 : t;
        u.uPtrOn.value += ((ptrOn ? 1 : 0) - u.uPtrOn.value) * Math.min(raw * 1.5, 1);
        u.uPtr.value.x += (ndc.x - u.uPtr.value.x) * Math.min(raw * 4, 1);
        u.uPtr.value.y += (ndc.y - u.uPtr.value.y) * Math.min(raw * 4, 1);
        u.uAspect.value = camera.aspect;
        sm.x += (ndc.x - sm.x) * Math.min(raw * 14, 1);
        sm.y += (ndc.y - sm.y) * Math.min(raw * 14, 1);
        mark();
        if (!reduced && t > nextSwell) {
          ripple((Math.random() - 0.5) * xs * 1.4, -10 - Math.random() * 50, 0.25 + Math.random() * 0.2);
          nextSwell = t + 4 + Math.random() * 4;
        }
        u.uCx.value += (target.cx - u.uCx.value) * Math.min(raw * 1.5, 1);
        u.uW.value += (target.w - u.uW.value) * Math.min(raw * 1.2, 1);
        // the division runs from the shore to the horizon in about four seconds
        u.uFront.value += (target.front - u.uFront.value) * Math.min(raw * 0.55, 1);
        u.uSurge.value = Math.max(0, u.uSurge.value - raw * 0.2);
        shake = Math.max(0, shake - raw * 0.5);
        look.x += (ndc.x - look.x) * Math.min(raw * 1.2, 1);
        look.y += (ndc.y - look.y) * Math.min(raw * 1.2, 1);
        // the camera walks a little way in once the way is open, and leans with the pointer
        const go = THREE.MathUtils.clamp((20 - u.uFront.value) / 190, 0, 1);
        const sh = shake * shake * 0.12; // a low rumble, not a jitter
        camera.position.set(
          u.uCx.value * go + look.x * (1.4 - go * 0.6) + Math.sin(t * 13) * sh,
          5.2 - go * 1.6 + look.y * 0.6 + Math.sin(t * 9 + 1.3) * sh * 0.6,
          14 - go * 10,
        );
        camera.lookAt(u.uCx.value * go + look.x * 2.0, 0.4 + go * 1.2 + look.y * 1.2, -40);
        camera.rotateZ(-look.x * 0.015);
        u.uFocus.value = 24 - go * 4;
        u.uSeaReact.value += ((openRef.current ? 0 : 1) - u.uSeaReact.value) * Math.min(raw * 0.8, 1);
        composer.render();
      };
      tick();
      requestAnimationFrame(() => (renderer.domElement.style.opacity = "1"));

      cleanup = () => {
        window.clearTimeout(auto);
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        host.removeEventListener("pointermove", onMove);
        host.removeEventListener("pointerleave", onLeave);
        host.removeEventListener("pointerdown", divide);
        resetRef.current = () => {};
        geometry.dispose();
        verseGeo.dispose();
        verseAtlas.dispose();
        (versePoints.material as import("three").Material).dispose();
        starGeo.dispose();
        atlas.dispose();
        (points.material as import("three").Material).dispose();
        ground.geometry.dispose();
        (ground.material as import("three").Material).dispose();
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

  const base = idx === null ? null : DAILY[idx];
  // wording from the Studio ("Word for today"), where the editor changed it
  const edit = base ? verses.find((x) => x.ref.replace(/[\u200b-\u200f\u2060-\u2064\ufeff\u{e0000}-\u{e007f}]/gu, "") === base.ref.en) : null;
  const v = base && { ...base, kjv: edit?.kjv || base.kjv, ko: edit?.ko || base.ko, ref: { en: base.ref.en, ko: edit?.refKo || base.ref.ko } };
  return (
    <section data-tone="ink" className="relative h-[100svh] min-h-[600px] overflow-hidden bg-[#03080c]" aria-label="The waters divided">
      <div ref={hostRef} className="absolute inset-0 cursor-pointer" aria-hidden />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#03080c] via-[#03080c]/60 to-transparent" />

      {/* before: the invitation. The two headings are written by letters of the sea, which
          land exactly on these lines; without WebGL the lines themselves show, rimmed in gold */}
      <div className="pointer-events-none absolute inset-x-0 top-[15svh] z-10 px-6 text-center">
        <div className="flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-10">
          <p
            ref={heRef}
            lang="hbo"
            dir="rtl"
            className={`text-3xl sm:text-5xl ${titleDrawn ? "text-transparent" : `text-paper/90 transition-opacity duration-1000 ${opened ? "opacity-0" : "opacity-100"}`}`}
            style={{ fontFamily: "var(--font-hebrew), serif", ...(titleDrawn ? null : RIM) }}
          >
            {TITLE_HE}
          </p>
          <span aria-hidden className={`hidden h-10 w-px bg-paper/25 transition-opacity duration-1000 sm:block ${opened ? "opacity-0" : "opacity-100"}`} />
          <p
            ref={grRef}
            lang="grc"
            className={`text-2xl sm:text-4xl ${titleDrawn ? "text-transparent" : `text-paper/90 transition-opacity duration-1000 ${opened ? "opacity-0" : "opacity-100"}`}`}
            style={{ fontFamily: "var(--font-greek-serif), serif", ...(titleDrawn ? null : RIM) }}
          >
            {TITLE_GR}
          </p>
        </div>
        <div className={`transition-opacity duration-1000 ${opened ? "opacity-0" : "opacity-100"}`}>
          <p className="mt-4 font-serif text-lg italic text-paper/70 sm:text-xl">{text.seaCaption}</p>
          <p className="mt-8 text-[11px] uppercase tracking-[0.35em] text-paper/50">{text.seaHint}</p>
          <p lang="ko" className="mt-2 text-xs text-paper/45">
            {text.seaHintKo}
          </p>
        </div>
      </div>

      {/* after: today's word, written by the letters of the sea, in the middle of the way through */}
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center px-6 pb-[12svh] text-center sm:px-10">
        {v && (
          <div className="mx-auto w-full max-w-4xl">
            <p className={`label justify-center !text-paper/60 transition-opacity duration-700 ${opened ? "opacity-100 delay-[1500ms]" : "opacity-0"}`}>
              {text.todayLabel} · <span lang="ko">{text.todayLabelKo}</span>
            </p>
            {/* the sea's letters land exactly on this line; without WebGL the line itself shows */}
            <p
              ref={verseRef}
              lang={v.lang}
              dir={v.lang === "hbo" ? "rtl" : "ltr"}
              className={`mt-6 text-[2rem] leading-[1.35] sm:text-5xl sm:leading-[1.3] lg:text-6xl lg:leading-[1.3] ${drawn ? "text-transparent" : `text-gold transition-opacity duration-700 ${opened ? "opacity-100 delay-[1500ms]" : "opacity-0"}`}`}
              style={{ fontFamily: v.lang === "hbo" ? "var(--font-hebrew), serif" : "var(--font-greek-serif), serif" }}
            >
              {v.orig.normalize("NFC")}
            </p>
            <div className={`[text-shadow:0_1px_14px_rgba(3,8,12,0.95),0_0_4px_rgba(3,8,12,0.8)] transition-opacity duration-700 ${opened ? "opacity-100 delay-[4300ms]" : "opacity-0"} ${live && opened ? "pointer-events-auto" : ""}`}>
              <p className="mx-auto mt-6 max-w-2xl font-serif text-lg italic leading-snug text-paper sm:text-xl">{v.kjv}</p>
              <p lang="ko" className="mx-auto mt-2 max-w-2xl text-sm leading-7 text-paper/70">
                {v.ko}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
                <span className="font-mono tracking-wider text-gold">
                  {v.ref.en} · <span lang="ko">{v.ref.ko}</span>
                </span>
                <Link href={v.href} tabIndex={live && opened ? 0 : -1} className="rounded-full bg-paper px-4 py-2 text-ink transition hover:bg-gold">
                  {text.seaRead} →
                </Link>
                <a href="#books" tabIndex={live && opened ? 0 : -1} className="rounded-full border border-paper/30 px-4 py-2 text-paper transition hover:border-gold hover:text-gold">
                  {text.seaAllBooks} ↓
                </a>
                <button
                  type="button"
                  tabIndex={live && opened ? 0 : -1}
                  onClick={() => resetRef.current()}
                  className="rounded-full border border-paper/30 px-4 py-2 text-paper/80 transition hover:border-gold hover:text-gold"
                >
                  {text.seaReset} ↺
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
