import type * as THREE_NS from "three";

type Three = typeof THREE_NS;

/** Ark dimensions in cubits (Genesis 6:15). */
export const ARK = {
  L: 300,
  B: 50,
  H: 30,
  /** Keel below the centre of gravity: the cargo sits low. */
  KEEL: -11,
  /** Resting draft. */
  DRAFT: 13,
};

/** Seeded random so the ark looks the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Wood grain: long streaks with knots, used as colour and bump map. */
function grainTextures(THREE: Three) {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const r = rng(7);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const y = r() * size;
    const w = 20 + r() * 260;
    const x = r() * size;
    const v = 100 + r() * 70;
    g.strokeStyle = `rgba(${v},${v},${v},${0.15 + r() * 0.3})`;
    g.lineWidth = 0.6 + r() * 1.8;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + w * 0.3, y + (r() - 0.5) * 4, x + w * 0.7, y + (r() - 0.5) * 4, x + w, y + (r() - 0.5) * 3);
    g.stroke();
  }
  // knots
  for (let i = 0; i < 18; i++) {
    const x = r() * size;
    const y = r() * size;
    const grd = g.createRadialGradient(x, y, 0, x, y, 6 + r() * 8);
    grd.addColorStop(0, "rgba(30,30,30,0.9)");
    grd.addColorStop(1, "rgba(128,128,128,0)");
    g.fillStyle = grd;
    g.fillRect(x - 20, y - 20, 40, 40);
  }
  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = 8;

  // Colour version, tinted like weathered cypress
  const c2 = document.createElement("canvas");
  c2.width = c2.height = size;
  const g2 = c2.getContext("2d")!;
  g2.drawImage(c, 0, 0);
  g2.globalCompositeOperation = "multiply";
  g2.fillStyle = "#b08a62";
  g2.fillRect(0, 0, size, size);
  const map = new THREE.CanvasTexture(c2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return { map, bump };
}

/**
 * Builds the ark from individual timbers:
 * planks one cubit high laid in staggered courses, vertical frames every 10 cubits,
 * heavy wales at the two deck lines (three decks), a planked roof with overhang,
 * the closed side door (Genesis 7:16) and the open band one cubit under the roof
 * (Genesis 6:16) with a faint warm light from inside.
 */
export function buildArk(THREE: Three) {
  const { L, B, H, KEEL, DRAFT } = ARK;
  const r = rng(42);
  const group = new THREE.Group();
  const { map, bump } = grainTextures(THREE);

  const wood = new THREE.MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: 1.2,
    roughness: 0.62, // rain-soaked
    metalness: 0,
    vertexColors: false,
  });
  const pitch = new THREE.MeshStandardMaterial({ color: "#0d0b09", roughness: 0.28, metalness: 0, bumpMap: bump, bumpScale: 0.6 });
  const darkWood = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.5, color: "#6b5440", roughness: 0.7 });

  const unit = new THREE.BoxGeometry(1, 1, 1);
  const tmp = new THREE.Object3D();
  const col = new THREE.Color();

  // Solid inner hull so nothing shows through gaps
  const core = new THREE.Mesh(new THREE.BoxGeometry(L - 1, H - 1.2, B - 1), darkWood);
  core.position.y = KEEL + (H - 1.2) / 2;
  group.add(core);

  // --- Planks ---------------------------------------------------------------
  type Plank = { x: number; y: number; z: number; sx: number; sy: number; sz: number; tint: number };
  const planks: Plank[] = [];
  const courses = H - 2; // leave the top band open
  for (let row = 0; row < courses; row++) {
    const y = KEEL + row + 0.5;
    // long sides
    for (const side of [-1, 1]) {
      let x = -L / 2 + (row % 3) * 9 - (row % 3 === 0 ? 0 : 9);
      x = Math.max(x, -L / 2);
      while (x < L / 2) {
        const len = Math.min(26 + r() * 22, L / 2 - x);
        planks.push({ x: x + len / 2, y, z: side * (B / 2 + 0.15), sx: len - 0.08, sy: 0.94, sz: 0.3 + r() * 0.12, tint: r() });
        x += len;
      }
    }
    // ends
    for (const end of [-1, 1]) {
      let z = -B / 2 + (row % 2) * 7 - (row % 2 ? 7 : 0);
      z = Math.max(z, -B / 2);
      while (z < B / 2) {
        const len = Math.min(18 + r() * 14, B / 2 - z);
        planks.push({ x: end * (L / 2 + 0.15), y, z: z + len / 2, sx: 0.3 + r() * 0.12, sy: 0.94, sz: len - 0.08, tint: r() });
        z += len;
      }
    }
  }
  const plankMesh = new THREE.InstancedMesh(unit, wood, planks.length);
  planks.forEach((p, i) => {
    tmp.position.set(p.x, p.y, p.z);
    tmp.scale.set(p.sx, p.sy, p.sz);
    tmp.updateMatrix();
    plankMesh.setMatrixAt(i, tmp.matrix);
    // below the waterline the timbers are coated in pitch
    const underPitch = p.y < KEEL + DRAFT - 2;
    if (underPitch) col.setRGB(0.09, 0.08, 0.07);
    else col.setHSL(0.075 + p.tint * 0.02, 0.32 + p.tint * 0.1, 0.32 + p.tint * 0.14);
    plankMesh.setColorAt(i, col);
  });
  plankMesh.instanceMatrix.needsUpdate = true;
  if (plankMesh.instanceColor) plankMesh.instanceColor.needsUpdate = true;
  group.add(plankMesh);

  // --- Frames (vertical timbers) and wales (horizontal beams at the decks) --
  const beams: Array<[number, number, number, number, number, number]> = [];
  for (let x = -L / 2; x <= L / 2 + 0.01; x += 10) {
    for (const side of [-1, 1]) beams.push([x, KEEL + (H - 1) / 2, side * (B / 2 + 0.55), 1.1, H - 1, 0.7]);
  }
  for (let z = -B / 2; z <= B / 2 + 0.01; z += 10) {
    for (const end of [-1, 1]) beams.push([end * (L / 2 + 0.55), KEEL + (H - 1) / 2, z, 0.7, H - 1, 1.1]);
  }
  // wales at 10 and 20 cubits above the keel (three decks) and at the top
  for (const h of [10, 20, H - 2]) {
    for (const side of [-1, 1]) beams.push([0, KEEL + h, side * (B / 2 + 0.75), L + 2.4, 1.2, 1.1]);
    for (const end of [-1, 1]) beams.push([end * (L / 2 + 0.75), KEEL + h, 0, 1.1, 1.2, B + 2.4]);
  }
  const beamMesh = new THREE.InstancedMesh(unit, darkWood, beams.length);
  beams.forEach(([x, y, z, sx, sy, sz], i) => {
    tmp.position.set(x, y, z);
    tmp.scale.set(sx, sy, sz);
    tmp.updateMatrix();
    beamMesh.setMatrixAt(i, tmp.matrix);
  });
  beamMesh.instanceMatrix.needsUpdate = true;
  group.add(beamMesh);

  // Pitch below the waterline on the core (Genesis 6:14)
  const hullPitch = new THREE.Mesh(new THREE.BoxGeometry(L + 0.8, DRAFT - 2, B + 0.8), pitch);
  hullPitch.position.y = KEEL + (DRAFT - 2) / 2;
  group.add(hullPitch);

  // --- The opening a cubit under the roof, with warm light from inside -----
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.25, 0.55), toneMapped: true });
  const bandY = KEEL + H - 1.5;
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(L - 2, 0.7, 0.2), glow);
    strip.position.set(0, bandY, side * (B / 2 - 0.6));
    group.add(strip);
  }
  const lamp = new THREE.PointLight("#ffb46b", 0, 120, 2);
  lamp.position.set(0, bandY, 0);
  group.add(lamp);
  // posts in the opening
  const posts: Array<[number, number]> = [];
  for (let x = -L / 2 + 3; x <= L / 2 - 3; x += 6) posts.push([x, -1], [x, 1]);
  const postMesh = new THREE.InstancedMesh(unit, darkWood, posts.length);
  posts.forEach(([x, side], i) => {
    tmp.position.set(x, bandY, side * (B / 2 + 0.1));
    tmp.scale.set(0.9, 1.1, 0.9);
    tmp.updateMatrix();
    postMesh.setMatrixAt(i, tmp.matrix);
  });
  postMesh.instanceMatrix.needsUpdate = true;
  group.add(postMesh);

  // --- Roof: low pitch (the text does not give its shape), planked ---------
  const roofW = B + 4;
  const roofL = L + 4;
  const rise = 5;
  const halfSpan = Math.hypot(roofW / 2, rise);
  const angle = Math.atan2(rise, roofW / 2);
  const roofBaseY = KEEL + H - 0.9;
  const roofPlanks: Array<{ x: number; side: number; along: number; len: number; tint: number }> = [];
  const rows = Math.round(halfSpan / 1.2);
  for (const side of [-1, 1]) {
    for (let i = 0; i < rows; i++) {
      let x = -roofL / 2 + (i % 2) * 12;
      while (x < roofL / 2) {
        const len = Math.min(24 + r() * 20, roofL / 2 - x);
        roofPlanks.push({ x: x + len / 2, side, along: (i + 0.5) * (halfSpan / rows), len, tint: r() });
        x += len;
      }
    }
  }
  const roofMesh = new THREE.InstancedMesh(unit, wood, roofPlanks.length);
  roofPlanks.forEach((p, i) => {
    // position along the slope from the eave (outer edge) to the ridge
    const z = p.side * (roofW / 2 - Math.cos(angle) * p.along);
    const y = roofBaseY + Math.sin(angle) * p.along;
    tmp.position.set(p.x, y + 0.3, z);
    tmp.rotation.set(p.side * angle, 0, 0);
    tmp.scale.set(p.len - 0.1, 0.35, halfSpan / rows + 0.25);
    tmp.updateMatrix();
    roofMesh.setMatrixAt(i, tmp.matrix);
    col.setHSL(0.07, 0.25 + p.tint * 0.1, 0.2 + p.tint * 0.1);
    roofMesh.setColorAt(i, col);
  });
  tmp.rotation.set(0, 0, 0);
  roofMesh.instanceMatrix.needsUpdate = true;
  if (roofMesh.instanceColor) roofMesh.instanceColor.needsUpdate = true;
  group.add(roofMesh);
  // ridge beam and eave beams
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(roofL + 0.5, 1.2, 1.4), darkWood);
  ridge.position.set(0, roofBaseY + rise + 0.6, 0);
  group.add(ridge);
  // roof underside so the slope reads as solid
  const shape = new THREE.Shape();
  shape.moveTo(-roofW / 2, 0);
  shape.lineTo(0, rise);
  shape.lineTo(roofW / 2, 0);
  shape.closePath();
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: roofL - 0.6, bevelEnabled: false }), darkWood);
  gable.rotation.y = Math.PI / 2;
  gable.position.set(-(roofL - 0.6) / 2, roofBaseY, 0);
  group.add(gable);

  // --- The door in the side, shut (Genesis 7:16) ---------------------------
  const doorX = L * 0.14;
  const doorY = KEEL + 15;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(17, 12, 0.9), darkWood);
  frame.position.set(doorX, doorY, B / 2 + 0.55);
  group.add(frame);
  for (let i = 0; i < 7; i++) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.05, 10, 0.5), wood);
    board.position.set(doorX - 6.3 + i * 2.1, doorY, B / 2 + 1.05);
    group.add(board);
  }
  for (const dy of [-3.2, 3.2]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(15, 0.9, 0.5), darkWood);
    bar.position.set(doorX, doorY + dy, B / 2 + 1.35);
    group.add(bar);
  }

  group.traverse((o) => {
    const m = o as THREE_NS.Mesh;
    if (m.isMesh) {
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });

  return {
    group,
    lamp,
    dispose: () => {
      unit.dispose();
      map.dispose();
      bump.dispose();
      [wood, pitch, darkWood, glow].forEach((m) => m.dispose());
    },
  };
}
