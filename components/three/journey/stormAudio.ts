/**
 * The sound of the storm: a typhoon of wind and rain with a slow, heavy score under it,
 * and with every lightning strike one of ten thunders, never the same one twice in a row.
 *
 * Browsers keep a page silent until the visitor presses something, so nothing is loaded
 * or played before the first press or key. The files live in /public/sounds/storm.
 */
const DIR = "/sounds/storm";
const THUNDERS = 9;
const KEY = "bttb-sound";
// the mix, as set by ear on the live site: the score in front, rain and thunder a little under it
const MIX = { storm: 0.6, thunder: 0.9, music: 1 };

type Level = { storm: number; outside: number; visible: boolean; gust: number };

export function createStormAudio() {
  let presence = 1;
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
  /**
   * Folds the tail of a recording into its head with an equal-power crossfade, so that it
   * loops with no seam (an mp3 also carries a few ms of silence at both ends, cut here).
   */
  const seamless = (buffer: AudioBuffer, fade = 2.5) => {
    if (!ctx) return buffer;
    const rate = buffer.sampleRate;
    const trim = Math.floor(0.06 * rate);
    const total = buffer.length - trim * 2;
    const x = Math.min(Math.floor(fade * rate), Math.floor(total / 3));
    if (total <= 0 || x <= 0) return buffer;
    const out = ctx.createBuffer(buffer.numberOfChannels, total - x, rate);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const src = buffer.getChannelData(c);
      const dst = out.getChannelData(c);
      for (let i = 0; i < dst.length; i++) dst[i] = src[trim + i];
      const tail = trim + total - x;
      for (let i = 0; i < x; i++) {
        const a = (i / x) * Math.PI * 0.5;
        dst[i] = src[trim + i] * Math.sin(a) + src[tail + i] * Math.cos(a);
      }
    }
    return out;
  };
  /** Loops a recording. `at` (0..1) is where in the recording it starts. */
  const loop = (buffer: AudioBuffer | null, into: AudioNode, at = 0, fade = 2.5) => {
    if (!ctx || !buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = seamless(buffer, fade);
    src.loop = true;
    src.connect(into);
    src.start(0, at * src.buffer.duration);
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
    // two layers of wind and rain, the second started half a loop later: where one comes
    // round to its beginning the other is in mid-flow, so the turn of the loop is never heard
    void load("storm").then((b) => stormGain && loop(b, stormGain, 0));
    void load("storm-heavy").then((b) => stormGain && loop(b, stormGain, 0.5));
    void load("music").then((b) => musicGain && loop(b, musicGain, 0, 4));
    for (let i = 0; i < THUNDERS; i++) void load(`thunder-${String(i + 1).padStart(2, "0")}`).then((b) => (thunders[i] = b));
    apply(0.6);
    listeners.forEach((f) => f(muted));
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
    master.gain.setTargetAtTime(muted || !visible ? 0 : presence, t, ease);
    // inside the ark the storm is heard through the timber: quieter and dull
    stormGain.gain.setTargetAtTime(MIX.storm * storm * (0.16 + 0.74 * outside) * (0.85 + 0.3 * gust), t, ease);
    stormTone.frequency.setTargetAtTime(450 + 17500 * outside * outside, t, ease);
    // the score stays under the storm, and stays on quietly inside the ark
    musicGain.gain.setTargetAtTime(MIX.music * (0.35 + 0.65 * storm), t, ease * 4);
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
      const loud = MIX.thunder * (0.35 + 0.65 * level.outside) * Math.max(level.storm, 0.35);
      play(nextThunder(), 0.15 + Math.random() * 0.9, loud);
    },
    /** True once the visitor has pressed something and the browser lets sound play. */
    /** How much of the screen the scene still holds (1 = all of it, 0 = scrolled away): the sound fades with it. */
    setPresence(value: number) {
      if (Math.abs(value - presence) < 0.01 && value !== 0 && value !== 1) return;
      presence = value;
      apply(0.45);
    },
    get started() {
      return ctx !== null;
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
