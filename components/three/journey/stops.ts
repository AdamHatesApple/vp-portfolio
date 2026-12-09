/**
 * Camera stops for the ark journey. Coordinates are in cubits, in the model's
 * frame (three.js, Y up): x = length (bow at +x), y = height above the keel,
 * z = width (the door side is −z).
 *
 * `inside` (0–1) is how much the camera rides with the ark rather than the sea.
 * `cut` (0–1) opens the cutaway: the near side and the roof are sliced away.
 * When the last chapter is `ararat`, the scroll runs on for OUTRO more screens: the
 * camera circles the ark until the sun is behind it and the rainbow is ahead (a rainbow
 * always stands opposite the sun), then pulls far back while the wordmark comes up.
 */
export type StopId = "sail" | "measure" | "door" | "decks" | "rooms" | "creatures" | "eight" | "window" | "ararat";

export const STOP_IDS: StopId[] = ["sail", "measure", "door", "decks", "rooms", "creatures", "eight", "window", "ararat"];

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
  day?: number; // 0 storm light – 1 clear day with the sun out
  land?: number; // 0 afloat – 1 aground on the mountain, the waters gone down (Gen 8:4–5)
};

export const STOPS: Record<StopId, Stop> = {
  sail: { pos: [-235, 52, -215], look: [15, 24, 0], fov: 32, inside: 0, cut: 0, door: 1, hatch: 0, sea: 1, lamp: 0 },
  measure: { pos: [0, 120, -560], look: [0, 22, 0], fov: 36, inside: 0.6, cut: 0, door: 1, hatch: 0, sea: 0.85, lamp: 0 },
  door: { pos: [-122, 30, -66], look: [-90, 23, -25], fov: 40, inside: 0.85, cut: 0, door: 0, hatch: 0, sea: 0.7, lamp: 0.2 },
  decks: { pos: [-70, 24, -125], look: [-70, 14, 0], fov: 50, inside: 1, cut: 1, door: 0.6, hatch: 0, sea: 0.6, lamp: 0 },
  rooms: { pos: [-110, 5.5, 0], look: [-40, 3.5, 2], fov: 58, inside: 1, cut: 0, door: 1, hatch: 0, sea: 0.6, lamp: 1 },
  creatures: { pos: [-40, 15.5, 0], look: [30, 12.5, -8], fov: 58, inside: 1, cut: 0, door: 1, hatch: 0, sea: 0.6, lamp: 1 },
  eight: { pos: [40, 24.2, 2], look: [95, 22.5, -6], fov: 56, inside: 1, cut: 0, door: 1, hatch: 0, sea: 0.6, lamp: 1 },
  window: { pos: [-90, 110, -240], look: [0, 36, 0], fov: 40, inside: 0.5, cut: 0, door: 1, hatch: 1, sea: 0.1, lamp: 0 },
  // resting on the mountains of Ararat, looking toward the sun (Gen 8:4); the outro turns round to the bow (Gen 9:13)
  ararat: { pos: [414, 40, 434], look: [0, 70, 0], fov: 55, inside: 0, cut: 0, door: 0, hatch: 1, sea: 0, lamp: 0, day: 1, land: 1 },
};

/** The camera pulls back from the last stop while the closing title comes up. */
export const OUTRO = 2.4;
