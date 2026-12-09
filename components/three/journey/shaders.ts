/** Glowing motes: the living creatures in their stalls, the dove. */
export const moteVertex = /* glsl */ `
  attribute vec4 aRand;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * (0.3 + aRand.x) + aRand.y * 20.0) * 0.6;
    p.z += cos(uTime * (0.25 + aRand.y) + aRand.x * 20.0) * 0.6;
    p.y += sin(uTime * (0.8 + aRand.z * 1.5) + aRand.w * 10.0) * 0.15;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (3.0 + aRand.z * 5.0) * uPixelRatio * (16.0 / -mv.z);
    vAlpha = uOpacity * (0.55 + 0.45 * sin(uTime * (1.0 + aRand.w * 2.0) + aRand.x * 30.0));
  }
`;
export const moteFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    if (a * vAlpha < 0.01) discard;
    gl_FragColor = vec4(uColor * (1.0 + a), a * vAlpha);
  }
`;

/** Final grade, plus a chromatic smear and ripple while the shapes change. */
export const finishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uTrans: { value: 0 },
    uVignette: { value: 0.6 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uTrans;
    uniform float uVignette;
    varying vec2 vUv;
    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 c = vUv - 0.5;
      float edge = dot(c, c);
      vec2 uv = vUv + vec2(sin(vUv.y * 40.0 + uTime * 6.0), cos(vUv.x * 32.0 - uTime * 5.0)) * 0.0025 * uTrans;
      vec2 off = c * (edge * 0.004 + uTrans * 0.014);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + off).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - off).b;
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col * vec3(0.9, 0.97, 1.06), smoothstep(0.4, 0.0, lum) * 0.5);
      col = mix(col, col * vec3(1.06, 1.0, 0.9), smoothstep(0.4, 1.0, lum) * 0.5);
      col *= mix(1.0, smoothstep(0.9, 0.12, edge * 2.0), uVignette);
      col += (rand(vUv * vec2(1920.0, 1080.0) + fract(uTime * 13.7)) - 0.5) * 0.035;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
