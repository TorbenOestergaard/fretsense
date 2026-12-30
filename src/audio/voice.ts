import clipIndex from './clips/voice.json';
import clipsUrl from './clips/voice.mp3?url';
import { mic } from './mic';

// Spoken prompts and feedback sounds, so a round can be played with your eyes on the fretboard.
//
// Speech is played from clips that ship with the app, made once by scripts/make-voice.py, so it
// sounds the same on every computer and nothing said leaves the browser. (The browser's own
// speechSynthesis was tried first: which voices exist, and how clear they are, differs per
// computer.) All clips are in one file, fetched the first time speech is needed.
//
// The microphone hears the laptop speaker. While something is being said the microphone is
// ducked (see mic.duck); the sounds played while the app is listening are noise bursts without a
// pitch, which the detector ignores by design.

export interface VoicePrefs {
  on: boolean;
  volume: number;
}

export interface VoiceState extends VoicePrefs {
  /** The browser can play sound, and the clips have not failed to load. */
  available: boolean;
  /** The clips failed to load. Switching voice on tries again. */
  failed: boolean;
}

interface SayOptions {
  /**
   * The last part has started to sound. Also called, with false, when it cannot be played, so
   * that a clock waiting for it always starts.
   */
  onTarget?: (heard: boolean) => void;
  onEnd?: () => void;
}

/** Kept apart from the practice record: it describes this computer, and is never synced. */
const PREFS_KEY = 'fretsense.voice.v1';
const DEFAULT_PREFS: VoicePrefs = { on: false, volume: 1 };
/** Phrase -> [start, length] in seconds. */
const CLIPS: Record<string, number[] | undefined> = clipIndex;
/** The clips' own sample rate: decoding at it halves the memory, playback resamples. */
const CLIP_RATE = 24000;
/** Pause between two parts. */
const PART_GAP_S = 0.09;
/** Played past a clip's end, into the silence: some browsers decode an MP3 slightly delayed. */
const DECODE_SLACK_S = 0.05;
/** A round does not wait longer than this for the clips to arrive. */
const LOAD_TIMEOUT_MS = 4000;
/** Fade when speech is cut off, so that it does not click. */
const CUT_FADE_S = 0.015;

export const hasClip = (phrase: string): boolean => CLIPS[phrase] !== undefined;

function loadPrefs(): VoicePrefs {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(PREFS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<VoicePrefs>) : {};
    return {
      on: parsed.on === true,
      volume: typeof parsed.volume === 'number' ? Math.min(1, Math.max(0, parsed.volume)) : DEFAULT_PREFS.volume,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export interface Burst {
  type: BiquadFilterType;
  frequency: number;
  q: number;
  attack: number;
  seconds: number;
  gain: number;
}

/**
 * Right: a soft tap, like a knuckle on wood. Both sounds are noise, so the detector hears no
 * note in them. They fade in over a few milliseconds and hold nothing above the midrange: a
 * burst of bright noise, however short, is piercing on a laptop speaker.
 */
export const TAP: Burst = { type: 'bandpass', frequency: 700, q: 1, attack: 0.004, seconds: 0.07, gain: 0.35 };
/** Wrong: a low thud. */
export const THUD: Burst = { type: 'lowpass', frequency: 260, q: 0.5, attack: 0.004, seconds: 0.13, gain: 0.9 };

/** Plays a burst of the given noise into `out`, starting now. */
export function playBurst(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, burst: Burst, volume: number) {
  const now = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = burst.type;
  filter.frequency.value = burst.frequency;
  filter.Q.value = burst.q;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, now);
  env.gain.linearRampToValueAtTime(burst.gain * volume, now + burst.attack);
  env.gain.setTargetAtTime(0, now + burst.attack, burst.seconds / 5);
  source.connect(filter).connect(env).connect(out);
  source.start(now);
  source.stop(now + burst.seconds * 1.6);
}

class VoiceEngine {
  private prefs = loadPrefs();
  private failed = false;
  private state: VoiceState = this.makeState();
  private listeners = new Set<() => void>();
  private clips: AudioBuffer | null = null;
  private loading: Promise<AudioBuffer | null> | null = null;
  /** Identifies the current say(); callbacks of an earlier, cancelled one are ignored. */
  private job = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private playing: { ctx: AudioContext; out: GainNode; sources: AudioBufferSourceNode[] } | null = null;
  private ownCtx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;

  getState = (): VoiceState => this.state;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  /** Prompts are spoken: switched on, and the clips can be played. */
  get active(): boolean {
    return this.state.on && this.state.available;
  }

  setPrefs(patch: Partial<VoicePrefs>) {
    this.prefs = { ...this.prefs, ...patch };
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs));
    } catch {
      // Storage unavailable: the choice lasts until the page is closed.
    }
    if (this.prefs.on) void this.load();
    else this.cancel();
    this.publish();
  }

  /**
   * Says the parts one after another. Anything still being said is cut off first. The microphone
   * is ducked from now until the last part has ended.
   */
  say(parts: string[], options: SayOptions = {}) {
    this.cancel();
    const job = ++this.job;
    let targetDone = false;
    const target = (heard: boolean) => {
      if (targetDone) return;
      targetDone = true;
      options.onTarget?.(heard);
    };
    const finish = () => {
      if (job !== this.job) return;
      this.job++;
      this.clearTimers();
      this.playing = null;
      target(false);
      mic.unduck();
      options.onEnd?.();
    };
    mic.duck();
    const play = (clips: AudioBuffer | null) => {
      if (job !== this.job) return;
      this.clearTimers();
      const ctx = this.audioContext();
      const known = parts.flatMap((part) => CLIPS[part] ?? []).length === parts.length * 2;
      if (!clips || !ctx || !known || parts.length === 0) {
        finish();
        return;
      }
      const out = ctx.createGain();
      out.gain.value = this.prefs.volume;
      out.connect(ctx.destination);
      const begin = ctx.currentTime + 0.02;
      let at = begin;
      let lastAt = begin;
      const sources = parts.map((part) => {
        const [start, length] = CLIPS[part]!;
        const source = ctx.createBufferSource();
        source.buffer = clips;
        source.connect(out);
        source.start(at, start, length + DECODE_SLACK_S);
        lastAt = at;
        at += length + PART_GAP_S;
        return source;
      });
      this.playing = { ctx, out, sources };
      // What is scheduled now is heard this much later (large on Bluetooth headphones).
      const latency = ctx.outputLatency || ctx.baseLatency || 0;
      const msUntil = (t: number) => (t - ctx.currentTime + latency) * 1000;
      this.timers.push(setTimeout(() => target(ctx.state === 'running'), msUntil(lastAt)));
      this.timers.push(setTimeout(finish, msUntil(at - PART_GAP_S)));
    };
    if (this.clips) play(this.clips);
    else {
      this.timers.push(setTimeout(finish, LOAD_TIMEOUT_MS));
      void this.load().then(play);
    }
  }

  /** Stops speaking without calling back, and opens the microphone again. */
  cancel() {
    this.job++;
    this.clearTimers();
    if (this.playing) {
      const { ctx, out, sources } = this.playing;
      this.playing = null;
      // A context that was closed in the meantime has already gone silent.
      if (ctx.state !== 'closed') {
        const now = ctx.currentTime;
        out.gain.setValueAtTime(this.prefs.volume, now);
        out.gain.linearRampToValueAtTime(0, now + CUT_FADE_S);
        sources.forEach((source) => source.stop(now + CUT_FADE_S));
      }
    }
    mic.unduck();
  }

  /** Right. */
  tap() {
    this.burst(TAP);
  }

  /** Wrong. */
  thud() {
    this.burst(THUD);
  }

  private burst(burst: Burst) {
    const ctx = this.audioContext();
    if (!ctx) return;
    if (!this.noise || this.noise.sampleRate !== ctx.sampleRate) {
      this.noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.25), ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    playBurst(ctx, ctx.destination, this.noise, burst, this.prefs.volume);
  }

  /** The microphone's context when it is running, else one of our own (click-to-answer rounds). */
  private audioContext(): AudioContext | null {
    if (mic.context) return mic.context;
    if (typeof AudioContext === 'undefined') return null;
    if (!this.ownCtx || this.ownCtx.state === 'closed') this.ownCtx = new AudioContext();
    if (this.ownCtx.state === 'suspended') void this.ownCtx.resume().catch(() => {});
    return this.ownCtx;
  }

  /** Fetches and decodes the clips, once. A failure is tried again when voice is next switched on. */
  private load(): Promise<AudioBuffer | null> {
    this.loading ??= (async () => {
      try {
        const response = await fetch(clipsUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const decoder = new OfflineAudioContext(1, 1, CLIP_RATE);
        this.clips = await decoder.decodeAudioData(await response.arrayBuffer());
        this.failed = false;
      } catch {
        this.loading = null;
        this.failed = true;
      }
      this.publish();
      return this.clips;
    })();
    return this.loading;
  }

  private clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }

  private makeState(): VoiceState {
    return { ...this.prefs, available: typeof AudioContext !== 'undefined' && !this.failed, failed: this.failed };
  }

  private publish() {
    this.state = this.makeState();
    this.listeners.forEach((fn) => fn());
  }
}

export const voice = new VoiceEngine();
