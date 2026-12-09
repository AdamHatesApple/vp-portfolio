/**
 * The mountains of Ararat (Gen 8:4): a procedural volcanic massif that rises
 * under the ark as the waters go down. Units are cubits; the summit bed is
 * at y = 0 in the group's frame and the ark's footprint sits on it.
 *
 * Not in the text: Genesis names "the mountains of Ararat" (the land of
 * Urartu), not one peak. Shaping it like Mount Ağrı (Great and Little Ararat,
 * a snow-capped volcano) follows later tradition, and the scale is reduced.
 */
type Three = typeof import("three");

// small deterministic value noise (no textures needed)
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x: number, y: number, oct = 5) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}
function ridged(x: number, y: number, oct = 5) {
  let s = 0, a = 0.5, f = 1, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise(x * f, y * f) * 2 - 1);
    n *= n * w;
    w = Math.min(1, n * 2);
    s += a * n;
    f *= 2.1;
    a *= 0.5;
  }
  return s;
}
const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

export const ARARAT_DROP = 2600; // summit above the plain, in cubits (reduced)
const LITTLE = { x: 2300, z: 1900, top: -1000 };

/** Height of the ground below the summit bed (≤ 0). */
export function araratHeight(x: number, z: number) {
  // distance from the ark's resting bed (a rounded box around 300 × 50)
  const qx = Math.max(Math.abs(x) - 158, 0);
  const qz = Math.max(Math.abs(z) - 30, 0);
  const d = Math.hypot(qx, qz);
  // a broad ice dome on top, concave flanks, a long gentle apron (a stratovolcano profile)
  const u = d / 1700;
  const cone = -ARARAT_DROP * (1 - Math.exp(-Math.pow(u, 1.3)));
  const rough = Math.min(d / 220, 1);
  // domain-warped ridges: lava spurs and the gullies between them
  const wx = x * 0.0011 + fbm(x * 0.0007 + 3.1, z * 0.0007 - 1.7, 3) * 1.6;
  const wz = z * 0.0011 + fbm(x * 0.0007 - 5.3, z * 0.0007 + 2.9, 3) * 1.6;
  const spurs = ridged(wx, wz, 6);
  const fine = fbm(x * 0.009, z * 0.009, 4);
  const amp = 60 + 0.4 * -cone;
  let h = cone + rough * ((spurs - 0.42) * amp + (fine - 0.5) * (14 + 0.03 * -cone));
  // the bed: nearly flat, a little rubble so it does not look machined
  h += (1 - rough) * (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 1.6;
  // Little Ararat, a lower, steeper cone to the south-east
  const dl = Math.hypot(x - LITTLE.x, z - LITTLE.z);
  const little =
    LITTLE.top - (ARARAT_DROP + LITTLE.top) * (1 - Math.exp(-Math.pow(dl / 700, 1.2))) + (ridged(x * 0.002 + 9, z * 0.002, 5) - 0.42) * 140 * Math.min(dl / 150, 1);
  h = smax(h, little, 260);
  // foothills and ranges around the plain, so the land shows as the waters go down
  const far = Math.min(Math.max((d - 1500) / 1800, 0), 1);
  const hills = -ARARAT_DROP * 0.98 + (ridged(x * 0.00045 - 4, z * 0.00045 + 6, 5) * 0.75 + fbm(x * 0.0012, z * 0.0012, 4) * 0.4) * 1250;
  h = smax(h, -ARARAT_DROP + (hills + ARARAT_DROP) * far, 200);
  return Math.min(h, 0.5);
}

// a tiling rock texture (grey value) used for colour grain and bump
function rockTexture(THREE: Three, size: number) {
  const P = 16;
  const hp = (x: number, y: number) => hash(((x % P) + P) % P, ((y % P) + P) % P);
  const np = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hp(ix, iy), b = hp(ix + 1, iy), c = hp(ix, iy + 1), d = hp(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v = 0, a = 0.5, f = 1;
      for (let o = 0; o < 6; o++) {
        // each octave doubles the frequency and keeps the period a whole number, so it tiles
        const n = np(((x / size) * P * f) % (P * f), ((y / size) * P * f) % (P * f));
        v += a * (o < 2 ? 1 - Math.abs(n * 2 - 1) : n);
        f *= 2;
        a *= 0.5;
      }
      const g = Math.max(0, Math.min(255, Math.round((0.5 + (v - 0.5) * 0.55) * 255)));
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = g;
      data[i + 3] = 255;
    }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createArarat(THREE: Three, scene: import("three").Scene, opts: { small: boolean; bed: number }) {
  const RINGS = opts.small ? 120 : 190;
  const SEG = opts.small ? 180 : 300;
  const R = 5200;
  const pos: number[] = [];
  const col: number[] = [];
  const rock = new THREE.Color("#4a403a");
  const scree = new THREE.Color("#7a6c5f");
  const snow = new THREE.Color("#eef2f6");
  const green = new THREE.Color("#55613d");
  const silt = new THREE.Color("#8a7b62");
  const c = new THREE.Color();
  const verts: number[][] = [];
  // a centre fan, then rings that grow apart down the flanks
  for (let i = 0; i <= RINGS; i++) {
    const r = R * Math.pow(i / RINGS, 1.9);
    for (let j = 0; j < SEG; j++) {
      const a = (j / SEG) * Math.PI * 2;
      // stretch the inner rings along the ark so the bed is resolved
      const sx = 1 + 0.9 * Math.exp(-r / 220);
      const x = Math.cos(a) * r * sx;
      const z = Math.sin(a) * r;
      verts.push([x, araratHeight(x, z), z]);
      if (i === 0) break;
    }
  }
  const index: number[] = [];
  const at = (i: number, j: number) => (i === 0 ? 0 : 1 + (i - 1) * SEG + (j % SEG));
  for (let j = 0; j < SEG; j++) index.push(0, at(1, j + 1), at(1, j));
  for (let i = 1; i < RINGS; i++)
    for (let j = 0; j < SEG; j++) {
      const a = at(i, j), b = at(i, j + 1), cc = at(i + 1, j), d = at(i + 1, j + 1);
      index.push(a, b, cc, b, d, cc);
    }
  const uv: number[] = [];
  for (const v of verts) {
    pos.push(v[0], v[1], v[2]);
    uv.push(v[0] / 60, v[2] / 60 + v[1] / 90);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // colour by height and slope: snow on the upper gentle slopes, dark lava on steep ground,
  // silt and the first green low down where the water has just left (Gen 8:11)
  const nrm = geo.attributes.normal;
  for (let k = 0; k < verts.length; k++) {
    const [x, y, z] = verts[k];
    const flat = nrm.getY(k);
    const u = -y / ARARAT_DROP; // 0 summit – 1 plain
    const n = fbm(x * 0.01, z * 0.01, 3);
    const wx = x * 0.0011 + fbm(x * 0.0007 + 3.1, z * 0.0007 - 1.7, 3) * 1.6;
    const wz = z * 0.0011 + fbm(x * 0.0007 - 5.3, z * 0.0007 + 2.9, 3) * 1.6;
    const spur = ridged(wx, wz, 4);
    c.copy(rock).lerp(scree, Math.min(1, Math.max(0, (flat - 0.55) * 2.5)) * 0.7);
    const snowLine = 0.22 + (n - 0.5) * 0.2;
    const sn = Math.min(1, Math.max(0, (snowLine - u) * 9)) * Math.min(1, Math.max(0, (flat - 0.72) * 5));
    const bed = Math.hypot(Math.max(Math.abs(x) - 158, 0), Math.max(Math.abs(z) - 30, 0)) < 40 ? 0.15 : 1;
    c.lerp(snow, sn * bed);
    c.lerp(silt, Math.min(1, Math.max(0, (u - 0.62) * 5)) * 0.8);
    c.lerp(green, Math.min(1, Math.max(0, (u - 0.72) * 4)) * flat * (0.6 + n * 0.5));
    c.multiplyScalar((0.7 + n * 0.3) * (0.75 + spur * 0.45));
    c.multiplyScalar(1.8); // the rock texture averages about one half
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const rockTex = rockTexture(THREE, opts.small ? 256 : 512);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: rockTex,
    bumpMap: rockTex,
    bumpScale: 3,
    roughness: 0.95,
    metalness: 0,
    envMapIntensity: 0.4,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  /**
   * land 0–0.5: the massif rises under the water to the keel; 0.5–1: the water drains away.
   * Returns how far the sea has dropped.
   */
  const update = (land: number) => {
    const rise = Math.min(land * 2, 1);
    const e = 1 - Math.pow(1 - rise, 3);
    mesh.visible = land > 0.002;
    mesh.position.y = opts.bed - (1 - e) * (ARARAT_DROP + 400);
    const drain = Math.max(0, land * 2 - 1);
    return (drain * drain * (3 - 2 * drain)) * ARARAT_DROP * 0.62;
  };
  const dispose = () => {
    geo.dispose();
    mat.dispose();
    rockTex.dispose();
  };
  return { mesh, update, dispose };
}
