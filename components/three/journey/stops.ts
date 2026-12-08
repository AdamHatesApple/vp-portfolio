/**
 * Camera stops for the ark journey. Coordinates are in cubits, in the model's
 * frame (three.js, Y up): x = length (bow at +x), y = height above the keel,
 * z = width (the door side is −z).
 *
 * `inside` (0–1) is how much the camera rides with the ark rather than the sea.
 * `cut` (0–1) opens the cutaway: the near side and the roof are sliced away.
 */
export type StopId = "sail" | "measure" | "door" | "decks" | "rooms" | "creatures" | "eight" | "window";

export const STOP_IDS: StopId[] = ["sail", "measure", "door", "decks", "rooms", "creatures", "eight", "window"];

export type Stop = {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
  inside: number;
  cut: number;
  door: number; // 0 open (lowered), 1 shut (Gen 7:16)
  hatch: number; // 0 shut, 1 open (Gen 8:6)
  sea: number; // how stormy the sea is
  lamp: number; // interior light (0 outside, 1 inside)
};

export const STOPS: Record<StopId, Stop> = {
  sail: { pos: [-290, 72, -320], look: [10, 14, 0], fov: 32, inside: 0, cut: 0, door: 1, hatch: 0, sea: 1, lamp: 0 },
  measure: { pos: [0, 120, -540], look: [0, 18, 0], fov: 36, inside: 0.6, cut: 0, door: 1, hatch: 0, sea: 0.7, lamp: 0 },
  door: { pos: [-122, 30, -66], look: [-90, 23, -25], fov: 40, inside: 0.85, cut: 0, door: 0, hatch: 0, sea: 0.5, lamp: 0.2 },
  decks: { pos: [-70, 24, -125], look: [-70, 14, 0], fov: 50, inside: 1, cut: 1, door: 0.6, hatch: 0, sea: 0.5, lamp: 0 },
  rooms: { pos: [-140, 5.5, 0], look: [-60, 3.5, 2], fov: 58, inside: 1, cut: 0, door: 1, hatch: 0, sea: 0.4, lamp: 1 },
  creatures: { pos: [-40, 15.5, 0], look: [30, 12.5, -8], fov: 58, inside: 1, cut: 0, door: 1, hatch: 0, sea: 0.4, lamp: 1 },
  eight: { pos: [40, 24.2, 2], look: [95, 22.5, -6], fov: 56, inside: 1, cut: 0, door: 1, hatch: 0, sea: 0.4, lamp: 1 },
  window: { pos: [-70, 120, -230], look: [0, 34, 0], fov: 40, inside: 0.5, cut: 0, door: 1, hatch: 1, sea: 0.15, lamp: 0 },
};

/** Waves shared by the sea shader and the ark's motion: [dirX, dirZ, amplitude, wavelength] in cubits. */
export const WAVES: Array<[number, number, number, number]> = [
  [1, 0.3, 3.4, 260],
  [0.7, 0.72, 2.1, 150],
  [0.2, 1, 1.2, 90],
  [1, -0.4, 0.7, 48],
];
