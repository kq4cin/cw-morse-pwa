import { useSyncExternalStore } from 'react';
import { audio } from '../audio/AudioEngine';
import { CHARACTERS, type CharacterId } from '../data/characters';
import { store } from '../state/store';
import { assignBrowserVoices } from './browserVoices';
import type { WorkerIn, WorkerOut } from '../workers/kokoro.protocol';

export type KokoroStatus = 'idle' | 'loading' | 'ready' | 'error' | 'unsupported';

export interface TtsState {
  kokoro: KokoroStatus;
  progress: number;
  error: string | null;
  speaking: CharacterId | null;
  engineInUse: 'kokoro' | 'browser' | null;
}

const VOICES_WAIT_MS = 1500;
const READY_FLAG = 'osw-base01:kokoro-cached';

class TtsManager {
  private worker: Worker | null = null;
  private nextId = 1;
  private activeId: number | null = null;
  private pending = new Map<number, { resolve: () => void; chain: Promise<void>; stops: (() => void)[] }>();
  private listeners = new Set<() => void>();
  private state: TtsState = {
    kokoro: typeof Worker !== 'undefined' && typeof WebAssembly === 'object' ? 'idle' : 'unsupported',
    progress: 0,
    error: null,
    speaking: null,
    engineInUse: null,
  };

  getState = () => this.state;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private set(patch: Partial<TtsState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  /** True once the model has been fully downloaded at least once on this device. */
  get previouslyCached(): boolean {
    return localStorage.getItem(READY_FLAG) === '1';
  }

  loadKokoro() {
    if (this.state.kokoro === 'unsupported' || this.state.kokoro === 'ready' || this.state.kokoro === 'loading') return;
    if (!this.worker) {
      try {
        this.worker = new Worker(new URL('../workers/kokoro.worker.ts', import.meta.url), { type: 'module' });
      } catch (err) {
        this.set({ kokoro: 'unsupported', error: err instanceof Error ? err.message : String(err) });
        return;
      }
      this.worker.onmessage = (e: MessageEvent<WorkerOut>) => this.onWorker(e.data);
      this.worker.onerror = (e) => {
        this.set({ kokoro: 'error', error: e.message || 'Worker failed to start' });
      };
    }
    this.set({ kokoro: 'loading', progress: 0, error: null });
    this.post({ type: 'load' });
  }

  private post(msg: WorkerIn) {
    this.worker?.postMessage(msg);
  }

  private onWorker(msg: WorkerOut) {
    switch (msg.type) {
      case 'status':
        if (msg.status === 'loading') this.set({ kokoro: 'loading', progress: msg.progress });
        else if (msg.status === 'ready') {
          localStorage.setItem(READY_FLAG, '1');
          this.set({ kokoro: 'ready', progress: 1, error: null });
        } else this.set({ kokoro: 'error', error: msg.message });
        break;
      case 'chunk': {
        const p = this.pending.get(msg.id);
        if (!p || this.activeId !== msg.id) return;
        p.chain = p.chain.then(() => {
          if (this.activeId !== msg.id) return;
          const h = audio.playPcm(msg.samples, msg.sampleRate);
          p.stops.push(h.stop);
          return h.done;
        });
        break;
      }
      case 'done':
      case 'speak-error': {
        const p = this.pending.get(msg.id);
        if (!p) return;
        if (msg.type === 'speak-error') console.warn('[kokoro] synthesis failed:', msg.message);
        p.chain.then(() => this.finish(msg.id));
        break;
      }
    }
  }

  private finish(id: number) {
    const p = this.pending.get(id);
    if (!p) return;
    this.pending.delete(id);
    p.resolve();
    if (this.activeId === id) {
      this.activeId = null;
      this.set({ speaking: null, engineInUse: null });
    }
  }

  stop() {
    if (this.activeId !== null) {
      const id = this.activeId;
      this.post({ type: 'cancel', id });
      this.pending.get(id)?.stops.forEach((s) => s());
      this.activeId = null;
      this.finish(id);
    }
    this.browserSeq++;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.set({ speaking: null, engineInUse: null });
  }

  private browserVoices: Partial<Record<CharacterId, SpeechSynthesisVoice>> | null = null;
  private voicesListening = false;
  private browserSeq = 0;

  /** Chrome populates getVoices() asynchronously; wait (briefly) for the list before picking. */
  private loadBrowserVoices(): Promise<Partial<Record<CharacterId, SpeechSynthesisVoice>>> {
    const synth = window.speechSynthesis;
    if (!this.voicesListening) {
      this.voicesListening = true;
      synth.addEventListener?.('voiceschanged', () => {
        this.browserVoices = null;
      });
    }
    if (this.browserVoices) return Promise.resolve(this.browserVoices);
    const build = () => (this.browserVoices = assignBrowserVoices(synth.getVoices()));
    if (synth.getVoices().length) return Promise.resolve(build());
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        synth.removeEventListener?.('voiceschanged', done);
        resolve(build());
      };
      const timer = setTimeout(done, VOICES_WAIT_MS);
      synth.addEventListener?.('voiceschanged', done);
    });
  }

  private async speakBrowser(who: CharacterId, text: string): Promise<void> {
    if (!('speechSynthesis' in window)) return;
    const token = ++this.browserSeq;
    this.set({ speaking: who, engineInUse: 'browser' });
    const voice = (await this.loadBrowserVoices())[who] ?? null;
    if (token !== this.browserSeq) return; // stopped or superseded while voices loaded
    await new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      const cfg = store.get().settings.voices[who];
      const fb = CHARACTERS[who].fallback;
      u.voice = voice;
      if (voice) u.lang = voice.lang;
      u.pitch = fb.pitch;
      u.rate = Math.min(2, Math.max(0.5, cfg.rate));
      u.onend = () => resolve();
      u.onerror = () => resolve();
      this.set({ speaking: who, engineInUse: 'browser' });
      window.speechSynthesis.speak(u);
    }).then(() => {
      if (token === this.browserSeq && this.activeId === null) this.set({ speaking: null, engineInUse: null });
    });
  }

  /** Speak a line as a character. Resolves when playback ends (or immediately when muted). */
  speak(who: CharacterId, text: string, voiceOverride?: { voice: string; rate: number }): Promise<void> {
    this.stop();
    const settings = store.get().settings;
    if (settings.voiceMuted) return Promise.resolve();
    const cfg = voiceOverride ?? settings.voices[who];

    if (settings.ttsEngine === 'kokoro' && this.state.kokoro === 'idle') this.loadKokoro();
    const useKokoro = settings.ttsEngine !== 'browser' && this.state.kokoro === 'ready';
    if (!useKokoro) return this.speakBrowser(who, text);

    const id = this.nextId++;
    this.activeId = id;
    this.set({ speaking: who, engineInUse: 'kokoro' });
    return new Promise<void>((resolve) => {
      this.pending.set(id, { resolve, chain: Promise.resolve(), stops: [] });
      this.post({ type: 'speak', id, text, voice: cfg.voice, speed: cfg.rate });
    });
  }
}

export const tts = new TtsManager();

export function useTts(): TtsState {
  return useSyncExternalStore(tts.subscribe, tts.getState);
}
