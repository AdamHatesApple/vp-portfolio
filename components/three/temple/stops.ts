/**
 * Camera stops for the Tabernacle journey. Coordinates are in cubits, in the model's
 * frame (three.js, Y up): x = east (the entrance faces east), y = height, z = south.
 *
 * `peel` (0–2) draws the coverings back from the front: at 1 the tachash skins, the rams'
 * skins and the goats' hair are each drawn back a different length, so all four layers
 * show; at 2 all are gone and the frame stands bare.
 * `inside` (0–1): 0 under the sun in the court, 1 by lamplight within the tent.
 * `glory` (0–1): the light above the mercy seat. `night` (0–1): the cloud by day, fire by night.
 */
export type TempleStopId =
  | "approach"
  | "court"
  | "gate"
  | "altar"
  | "laver"
  | "tent"
  | "coverings"
  | "boards"
  | "holy"
  | "lampstand"
  | "table"
  | "incense"
  | "ark"
  | "cloud";

export type TempleStop = {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
  peel: number;
  inside: number;
  glory?: number;
  night?: number;
};

export const TEMPLE_STOPS: Record<TempleStopId, TempleStop> = {
  approach: { pos: [150, 30, 78], look: [-8, 3, 0], fov: 30, peel: 0, inside: 0 },
  court: { pos: [18, 118, 92], look: [0, 0, 4], fov: 36, peel: 0, inside: 0 },
  gate: { pos: [92, 4.2, 9], look: [30, 3.4, -1], fov: 38, peel: 0, inside: 0 },
  altar: { pos: [35.5, 5.2, 8.5], look: [25, 2.4, 0], fov: 42, peel: 0, inside: 0 },
  laver: { pos: [11, 3.1, 4.6], look: [3.5, 1.9, -0.3], fov: 42, peel: 0, inside: 0 },
  tent: { pos: [10, 9, 30], look: [-24, 5, 0], fov: 38, peel: 0, inside: 0 },
  coverings: { pos: [6, 19, 28], look: [-24, 7, 0], fov: 38, peel: 1, inside: 0 },
  boards: { pos: [0, 12, 25], look: [-24, 5, 0], fov: 38, peel: 2, inside: 0 },
  holy: { pos: [-11.2, 4.3, 0], look: [-30, 3.6, 0], fov: 64, peel: 0, inside: 1 },
  lampstand: { pos: [-17.2, 2.7, -0.6], look: [-21, 2.3, 3.4], fov: 50, peel: 0, inside: 1 },
  table: { pos: [-17.4, 2.5, 0.4], look: [-21, 1.5, -3.2], fov: 46, peel: 0, inside: 1 },
  incense: { pos: [-22.5, 3.3, 0.9], look: [-29.5, 3.6, -0.2], fov: 56, peel: 0, inside: 1 },
  ark: { pos: [-30.4, 2.9, 0.5], look: [-35, 1.7, 0], fov: 60, peel: 0, inside: 1, glory: 1 },
  cloud: { pos: [120, 22, -84], look: [-25, 34, 0], fov: 40, peel: 0, inside: 0, night: 1 },
};

export const TEMPLE_STOP_IDS = Object.keys(TEMPLE_STOPS) as TempleStopId[];
