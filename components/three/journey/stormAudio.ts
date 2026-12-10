/**
 * The sound of the storm: wind and rain that follow the scene, a crack with every
 * lightning strike, and one of ten thunders after it, never the same one twice in a row.
 *
 * Browsers keep a page silent until the visitor presses something, so nothing is loaded
 * or played before the first press or key. The files live in /public/sounds/storm.
 */
const DIR = "/sounds/storm";
const THUNDERS = 10;
const CRACKS = 3;
const KEY = "bttb-sound";

type Level = { storm: number; outside: number; visible: boolean; gust: number };

export function createStormAudio() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let windGain: GainNode | null = null;
  let rainGain: GainNode | null = null;
  let rainTone: BiquadFilterNode | null = null;
  let windTone: BiquadFilterNode | null = null;
  const thunders: (AudioBuffer | null)[] = [];
  const cracks: (AudioBuffer | null)[] = [];
  let bag: number[] = [];
  let lastThunder = -1;
  let muted = false;
  let disposed = false;
  let level: Level = { storm: 0, outside: 1, visible: true, gust: 0 };
  const listeners = new Set<(muted: boolean) => void>();
  try {
    muted = window.localStorage.getItem(KEY) === "off";
  } catch {}

  const load = async (name: string) => {
    if (!ctx) return null;
    try {
      const res = await fetch(`${DIR}/${name}.mp3`);
      if (!res.ok) return null;
      return await ctx.decodeAudioData(await res.arrayBuffer());
    } catch {
      return null;
    }
  };
  const loop = (buffer: AudioBuffer | null, into: AudioNode) => {
    if (!ctx || !buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(into);
    src.start(0, Math.random() * buffer.duration);
  };

  const start = () => {
    if (ctx || disposed) return;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0;
    const limit = ctx.createDynamicsCompressor(); // thunder over full rain must not clip
    master.connect(limit).connect(ctx.destination);
    windGain = ctx.createGain();
    rainGain = ctx.createGain();
    windGain.gain.value = rainGain.gain.value = 0;
    rainTone = ctx.createBiquadFilter();
    windTone = ctx.createBiquadFilter();
    rainTone.type = windTone.type = "lowpass";
    rainTone.frequency.value = windTone.frequency.value = 18000;
    rainGain.connect(rainTone).connect(master);
    windGain.connect(windTone).connect(master);
    void load("rain").then((b) => rainGain && loop(b, rainGain));
    void load("wind").then((b) => windGain && loop(b, windGain));
    for (let i = 0; i < CRACKS; i++) void load(`lightning-${String(i + 1).padStart(2, "0")}`).then((b) => (cracks[i] = b));
    for (let i = 0; i < THUNDERS; i++) void load(`thunder-${String(i + 1).padStart(2, "0")}`).then((b) => (thunders[i] = b));
    apply(0.6);
  };
  const wake = () => {
    start();
    if (ctx?.state === "suspended") void ctx.resume();
  };
  window.addEventListener("pointerdown", wake, { passive: true });
  window.addEventListener("keydown", wake);
  const onHide = () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  };
  document.addEventListener("visibilitychange", onHide);

  const apply = (ease = 0.25) => {
    if (!ctx || !master || !windGain || !rainGain || !rainTone || !windTone) return;
    const t = ctx.currentTime;
    const { storm, outside, visible, gust } = level;
    master.gain.setTargetAtTime(muted || !visible ? 0 : 1, t, ease);
    // inside the ark the storm is heard through the timber: quieter and dull
    rainGain.gain.setTargetAtTime(storm * (0.18 + 0.72 * outside), t, ease);
    windGain.gain.setTargetAtTime(storm * (0.08 + 0.55 * outside) * (0.7 + 0.6 * gust), t, ease);
    rainTone.frequency.setTargetAtTime(500 + 17500 * outside * outside, t, ease);
    windTone.frequency.setTargetAtTime(350 + 17500 * outside * outside, t, ease);
  };

  const play = (buffer: AudioBuffer | null | undefined, delay: number, gain: number) => {
    if (!ctx || !master || !buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = 0.94 + Math.random() * 0.12;
    const g = ctx.createGain();
    g.gain.value = gain;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 500 + 17500 * level.outside * level.outside;
    src.connect(tone).connect(g).connect(master);
    src.start(ctx.currentTime + delay);
  };
  /** Ten thunders dealt like cards: all ten come up before any returns, and never one twice running. */
  const nextThunder = () => {
    const ready = thunders.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
    if (!ready.length) return null;
    bag = bag.filter((i) => ready.includes(i));
    if (!bag.length) {
      bag = [...ready];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.length > 1 && bag[bag.length - 1] === lastThunder) bag.unshift(bag.pop() as number);
    }
    lastThunder = bag.pop() as number;
    return thunders[lastThunder];
  };

  return {
    /** Called every frame with how hard the storm blows, how far outside the camera is, and whether the scene is on screen. */
    set(next: Level) {
      level = next;
      apply();
    },
    /** A lightning strike: the crack at once, the thunder a moment later (light is faster than sound). */
    strike() {
      if (!ctx || muted || !level.visible) return;
      const loud = (0.35 + 0.65 * level.outside) * Math.max(level.storm, 0.35);
      const ready = cracks.filter(Boolean);
      play(ready[Math.floor(Math.random() * ready.length)], 0, 0.8 * loud);
      play(nextThunder(), 0.25 + Math.random() * 1.1, loud);
    },
    get muted() {
      return muted;
    },
    setMuted(value: boolean) {
      muted = value;
      try {
        window.localStorage.setItem(KEY, value ? "off" : "on");
      } catch {}
      if (!value) wake();
      apply(0.15);
      listeners.forEach((f) => f(muted));
    },
    onMuted(f: (muted: boolean) => void) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    dispose() {
      disposed = true;
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      document.removeEventListener("visibilitychange", onHide);
      listeners.clear();
      void ctx?.close();
      ctx = null;
    },
  };
}

export type StormAudio = ReturnType<typeof createStormAudio>;
