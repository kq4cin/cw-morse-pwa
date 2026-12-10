import { tokenize, patternOf } from '../morse/code';
import type { MorseTiming } from '../morse/timing';

const RAMP = 0.005; // 5 ms attack/release envelope to prevent key clicks

export interface PlaybackOptions {
  frequency?: number;
  /** 0..1 amount of simulated atmospheric static (QRN). */
  qrn?: number;
  /** Called at the moment each token starts sounding (index into tokenize(text)). */
  onToken?: (index: number, token: string) => void;
}

export interface PlaybackHandle {
  durationMs: number;
  done: Promise<void>;
  stop: () => void;
}

type Listener = () => void;

/** Builds a short silent 8-bit mono WAV as a blob URL. */
function silentWavUrl(seconds = 1, sampleRate = 8000): string {
  const n = Math.floor(seconds * sampleRate);
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  str(36, 'data');
  v.setUint32(40, n, true);
  new Uint8Array(buf, 44).fill(128); // 8-bit PCM silence is the midpoint
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private sidetoneBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private liveOsc: OscillatorNode | null = null;
  private liveGain: GainNode | null = null;
  private frequency = 650;
  private sidetoneVolume = 0.5;
  private voiceMuted = false;
  private unlocked = false;
  private listeners = new Set<Listener>();
  private activePlayback: PlaybackHandle | null = null;
  private keepAlive: HTMLAudioElement | null = null;

  get isUnlocked() {
    return this.unlocked && this.ctx?.state === 'running';
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  private ensure(): AudioContext {
    if (this.ctx) return this.ctx;
    const Ctor: typeof AudioContext =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor({ latencyHint: 'interactive' });
    this.ctx = ctx;

    this.sidetoneBus = ctx.createGain();
    this.sidetoneBus.gain.value = this.sidetoneVolume;
    this.sidetoneBus.connect(ctx.destination);

    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = this.voiceMuted ? 0 : 1;
    this.voiceBus.connect(ctx.destination);

    // A single always-running oscillator gated by a gain envelope gives the lowest
    // possible latency for live keying (no node creation on key down).
    this.liveOsc = ctx.createOscillator();
    this.liveOsc.type = 'sine';
    this.liveOsc.frequency.value = this.frequency;
    this.liveGain = ctx.createGain();
    this.liveGain.gain.value = 0;
    this.liveOsc.connect(this.liveGain).connect(this.sidetoneBus);
    this.liveOsc.start();

    ctx.addEventListener('statechange', () => {
      if (ctx.state !== 'running') this.unlocked = false;
      this.emit();
    });

    // Output route changes (plugging into a car via USB/CarPlay/Android Auto, Bluetooth,
    // headphones) can suspend or interrupt the context; try to bring it back.
    const revive = () => {
      if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', revive);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') revive();
    });
    return ctx;
  }

  /**
   * Make the page a real media-playback app so car head units carry its audio.
   * - Android / Android Auto: Chrome never requests audio focus for Web Audio, and Android
   *   Auto only streams audio from the app holding media focus. A playing <audio> element
   *   does request focus, but Chrome ignores media shorter than 5 s, hence the long clip.
   * - iOS / CarPlay: Web Audio defaults to the "ambient" session (muted by the silent
   *   switch, not routed to the car). Request "playback" (Safari 17+); the media element
   *   covers older iOS.
   */
  private claimPlaybackSession() {
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session && session.type !== 'playback') {
      try {
        session.type = 'playback';
      } catch {
        /* unsupported */
      }
    }
    if (!this.keepAlive) {
      const el = new Audio(silentWavUrl(10));
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.setAttribute('x-webkit-airplay', 'deny');
      el.addEventListener('pause', () => this.setMediaSessionState('paused'));
      el.addEventListener('playing', () => this.setMediaSessionState('playing'));
      this.keepAlive = el;
      this.initMediaSession();
    }
    if (this.keepAlive.paused) this.keepAlive.play().catch(() => {});
  }

  private initMediaSession() {
    const ms = navigator.mediaSession;
    if (!ms || typeof MediaMetadata === 'undefined') return;
    const base = import.meta.env.BASE_URL;
    ms.metadata = new MediaMetadata({
      title: 'CW Morse Trainer',
      artist: 'Operation Silent Watch',
      artwork: [
        { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
        { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
      ],
    });
    const resume = () => {
      void this.keepAlive?.play().catch(() => {});
      if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    };
    const pause = () => {
      this.stopPlayback();
      this.keepAlive?.pause();
    };
    try {
      ms.setActionHandler('play', resume);
      ms.setActionHandler('pause', pause);
      ms.setActionHandler('stop', pause);
    } catch {
      /* action not supported */
    }
  }

  private setMediaSessionState(state: MediaSessionPlaybackState) {
    if (navigator.mediaSession) navigator.mediaSession.playbackState = state;
  }

  /** Must be called from within a user gesture; safe to call on every gesture. */
  async unlock(): Promise<void> {
    const ctx = this.ensure();
    this.claimPlaybackSession();
    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch {
        /* resume can reject if not in a gesture; next gesture will retry */
      }
    }
    if (!this.unlocked) {
      // Playing a silent buffer inside the gesture is required on older iOS Safari.
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    }
    this.unlocked = ctx.state === 'running';
    this.emit();
  }

  setFrequency(hz: number) {
    this.frequency = hz;
    if (this.liveOsc && this.ctx) this.liveOsc.frequency.setValueAtTime(hz, this.ctx.currentTime);
  }

  setSidetoneVolume(v: number) {
    this.sidetoneVolume = v;
    if (this.sidetoneBus && this.ctx) this.sidetoneBus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01);
  }

  setVoiceMuted(m: boolean) {
    this.voiceMuted = m;
    if (this.voiceBus && this.ctx) this.voiceBus.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.01);
  }

  get now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** Straight key: open the sidetone gate. */
  keyDown() {
    const ctx = this.ensure();
    if (ctx.state !== 'running') void ctx.resume();
    const g = this.liveGain!.gain;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(1, t + RAMP);
  }

  /** Straight key: close the sidetone gate. */
  keyUp() {
    if (!this.ctx || !this.liveGain) return;
    const g = this.liveGain.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + RAMP);
  }

  /** Iambic keyer: schedule one element on the audio clock so its length is sample-accurate. */
  toneFor(durationMs: number) {
    const ctx = this.ensure();
    if (ctx.state !== 'running') void ctx.resume();
    const g = this.liveGain!.gain;
    const t = ctx.currentTime;
    const end = t + durationMs / 1000;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(1, t + RAMP);
    g.setValueAtTime(1, Math.max(t + RAMP, end - RAMP));
    g.linearRampToValueAtTime(0, end);
  }

  silence() {
    this.keyUp();
  }

  private makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.ceil(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Simple pinking filter for a softer "band noise" bed.
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      const s = b0 + b1 + white * 0.05;
      // Sparse lightning crashes characteristic of QRN.
      if (Math.random() < 0.00004) {
        const crash = Math.floor(ctx.sampleRate * (0.02 + Math.random() * 0.08));
        for (let k = 0; k < crash && i + k < len; k++) {
          d[i + k] = (Math.random() * 2 - 1) * (1 - k / crash) * 0.9;
        }
        i += crash;
        continue;
      }
      d[i] = s;
    }
    return buf;
  }

  /** Continuous storm static bed for send drills. Returns a stop function. */
  startStatic(level: number): () => void {
    const ctx = this.ensure();
    const src = ctx.createBufferSource();
    src.buffer = this.makeNoise(ctx, 6);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = this.frequency * 1.1;
    bp.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(bp).connect(g).connect(this.sidetoneBus!);
    // Static sits under the sidetone so the operator can still hear their own fist.
    g.gain.setTargetAtTime(0.15 + level * 0.5, ctx.currentTime, 0.3);
    src.start();
    return () => {
      const now = ctx.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0, now, 0.05);
      try {
        src.stop(now + 0.3);
      } catch {
        /* already stopped */
      }
    };
  }

  /** Stop any Morse playback currently in progress. */
  stopPlayback() {
    this.activePlayback?.stop();
    this.activePlayback = null;
  }

  /** Schedules a full Morse message on the audio clock. */
  playMorse(text: string, timing: MorseTiming, opts: PlaybackOptions = {}): PlaybackHandle {
    this.stopPlayback();
    const ctx = this.ensure();
    if (ctx.state !== 'running') void ctx.resume();
    // Re-take media focus if another app (e.g. Android Auto navigation) took it.
    if (this.keepAlive?.paused) this.keepAlive.play().catch(() => {});

    const lead = 0.12;
    const start = ctx.currentTime + lead;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = opts.frequency ?? this.frequency;
    const gate = ctx.createGain();
    gate.gain.value = 0;
    osc.connect(gate).connect(this.sidetoneBus!);

    const tokens = tokenize(text);
    const timers: number[] = [];
    let t = 0; // ms from start
    tokens.forEach((tok, idx) => {
      if (tok === ' ') {
        // Word gap replaces the preceding character gap.
        t += timing.wordGap - timing.charGap;
        return;
      }
      if (opts.onToken) {
        const at = t;
        timers.push(window.setTimeout(() => opts.onToken?.(idx, tok), lead * 1000 + at));
      }
      const pat = patternOf(tok);
      [...pat].forEach((el, i) => {
        const len = el === '.' ? timing.dit : timing.dah;
        const s = start + t / 1000;
        const e = s + len / 1000;
        gate.gain.setValueAtTime(0, s);
        gate.gain.linearRampToValueAtTime(1, s + RAMP);
        gate.gain.setValueAtTime(1, e - RAMP);
        gate.gain.linearRampToValueAtTime(0, e);
        t += len;
        if (i < pat.length - 1) t += timing.intra;
      });
      t += timing.charGap;
    });
    const totalMs = t;
    osc.start(start);
    osc.stop(start + totalMs / 1000 + 0.05);

    let noiseSrc: AudioBufferSourceNode | null = null;
    let noiseGain: GainNode | null = null;
    const qrn = opts.qrn ?? 0;
    if (qrn > 0) {
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.makeNoise(ctx, 4);
      noiseSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = (opts.frequency ?? this.frequency) * 1.1;
      bp.Q.value = 0.6;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noiseSrc.connect(bp).connect(noiseGain).connect(this.sidetoneBus!);
      const base = 0.25 + qrn * 0.9;
      noiseGain.gain.setValueAtTime(0, ctx.currentTime);
      noiseGain.gain.linearRampToValueAtTime(base, ctx.currentTime + lead);
      // Slow fading (QSB) of the static bed.
      for (let s = 0; s < totalMs / 1000 + 1; s += 0.5) {
        noiseGain.gain.linearRampToValueAtTime(base * (0.6 + Math.random() * 0.6), start + s);
      }
      noiseSrc.start();
      noiseSrc.stop(start + totalMs / 1000 + 0.6);
    }

    let resolveDone!: () => void;
    const done = new Promise<void>((r) => (resolveDone = r));
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach((id) => clearTimeout(id));
      resolveDone();
      if (this.activePlayback === handle) this.activePlayback = null;
    };
    osc.onended = finish;

    const handle: PlaybackHandle = {
      durationMs: totalMs + lead * 1000,
      done,
      stop: () => {
        const now = ctx.currentTime;
        gate.gain.cancelScheduledValues(now);
        gate.gain.setValueAtTime(gate.gain.value, now);
        gate.gain.linearRampToValueAtTime(0, now + RAMP);
        try {
          osc.stop(now + 0.02);
        } catch {
          /* already stopped */
        }
        if (noiseSrc && noiseGain) {
          noiseGain.gain.cancelScheduledValues(now);
          noiseGain.gain.setValueAtTime(noiseGain.gain.value, now);
          noiseGain.gain.linearRampToValueAtTime(0, now + 0.05);
          try {
            noiseSrc.stop(now + 0.06);
          } catch {
            /* already stopped */
          }
        }
        finish();
      },
    };
    this.activePlayback = handle;
    return handle;
  }

  /** Plays PCM audio (from the Kokoro worker) through the voice bus. */
  playPcm(samples: Float32Array, sampleRate: number): { done: Promise<void>; stop: () => void } {
    const ctx = this.ensure();
    if (ctx.state !== 'running') void ctx.resume();
    if (this.keepAlive?.paused) this.keepAlive.play().catch(() => {});
    const buf = ctx.createBuffer(1, samples.length, sampleRate);
    buf.getChannelData(0).set(samples);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.voiceBus!);
    let resolve!: () => void;
    const done = new Promise<void>((r) => (resolve = r));
    src.onended = () => resolve();
    src.start();
    return {
      done,
      stop: () => {
        try {
          src.stop();
        } catch {
          /* already stopped */
        }
        resolve();
      },
    };
  }
}

export const audio = new AudioEngine();
