/**
 * The sound of the storm: a typhoon of wind and rain with a slow, heavy score under it,
 * and with every lightning strike one of ten thunders, never the same one twice in a row.
 *
 * Browsers keep a page silent until the visitor presses something, so nothing is loaded
 * or played before the first press or key. The files live in /public/sounds/storm.
 */
const DIR = "/sounds/storm";
const THUNDERS = 10;
const KEY = "bttb-sound";

type Level = { storm: number; outside: number; visible: boolean; gust: number };

export function createStormAudio() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let stormGain: GainNode | null = null;
  let musicGain: GainNode | null = null;
  let stormTone: BiquadFilterNode | null = null;
  const thunders: (AudioBuffer | null)[] = [];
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
  const loop = (buffer: AudioBuffer | null, into: AudioNode, anywhere = true) => {
    if (!ctx || !buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(into);
    src.start(0, anywhere ? Math.random() * buffer.duration : 0);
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
    stormGain = ctx.createGain();
    musicGain = ctx.createGain();
    stormGain.gain.value = musicGain.gain.value = 0;
    stormTone = ctx.createBiquadFilter();
    stormTone.type = "lowpass";
    stormTone.frequency.value = 18000;
    stormGain.connect(stormTone).connect(master);
    musicGain.connect(master);
    void load("storm").then((b) => stormGain && loop(b, stormGain));
    // a second, heavier layer under the first; the two start at different points so the mix never repeats the same way
    void load("storm-heavy").then((b) => stormGain && loop(b, stormGain));
    void load("music").then((b) => musicGain && loop(b, musicGain, false));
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
    if (!ctx || !master || !stormGain || !musicGain || !stormTone) return;
    const t = ctx.currentTime;
    const { storm, outside, visible, gust } = level;
    master.gain.setTargetAtTime(muted || !visible ? 0 : 1, t, ease);
    // inside the ark the storm is heard through the timber: quieter and dull
    stormGain.gain.setTargetAtTime(storm * (0.16 + 0.74 * outside) * (0.85 + 0.3 * gust), t, ease);
    stormTone.frequency.setTargetAtTime(450 + 17500 * outside * outside, t, ease);
    // the score stays under the storm, and stays on quietly inside the ark
    musicGain.gain.setTargetAtTime(0.5 * (0.35 + 0.65 * storm), t, ease * 4);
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
    /** A lightning strike: its thunder comes a moment after the flash (light is faster than sound). */
    strike() {
      if (!ctx || muted || !level.visible) return;
      const loud = (0.35 + 0.65 * level.outside) * Math.max(level.storm, 0.35);
      play(nextThunder(), 0.15 + Math.random() * 0.9, loud);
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
