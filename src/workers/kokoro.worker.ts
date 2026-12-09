import { KokoroTTS, env } from 'kokoro-js';
import ortWasmUrl from '@transformers-dist/ort-wasm-simd-threaded.jsep.wasm?url';
import type { WorkerIn, WorkerOut } from './kokoro.protocol';

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';

interface WorkerScope {
  location: Location;
  postMessage(msg: WorkerOut, transfer: Transferable[]): void;
  onmessage: ((e: MessageEvent<WorkerIn>) => void) | null;
}
const ctx = self as unknown as WorkerScope;

// Serve the ONNX Runtime WASM binary from our own origin so it is cached by the
// service worker and works offline (instead of the default jsDelivr CDN).
env.wasmPaths = { wasm: new URL(ortWasmUrl, ctx.location.href).href };

let tts: KokoroTTS | null = null;
let loading: Promise<KokoroTTS> | null = null;
const cancelled = new Set<number>();
let queue: Promise<void> = Promise.resolve();

function post(msg: WorkerOut, transfer: Transferable[] = []) {
  ctx.postMessage(msg, transfer);
}

function load(): Promise<KokoroTTS> {
  if (tts) return Promise.resolve(tts);
  if (loading) return loading;
  const files = new Map<string, { loaded: number; total: number }>();
  loading = KokoroTTS.from_pretrained(MODEL_ID, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p) => {
      if (p.status === 'progress') {
        files.set(p.file, { loaded: p.loaded, total: p.total });
        let loaded = 0;
        let total = 0;
        files.forEach((f) => {
          loaded += f.loaded;
          total += f.total;
        });
        post({ type: 'status', status: 'loading', progress: total ? loaded / total : 0, detail: p.file });
      }
    },
  })
    .then((model) => {
      tts = model;
      post({ type: 'status', status: 'ready', device: 'wasm' });
      return model;
    })
    .catch((err: unknown) => {
      loading = null;
      post({ type: 'status', status: 'error', message: err instanceof Error ? err.message : String(err) });
      throw err;
    });
  post({ type: 'status', status: 'loading', progress: 0, detail: 'starting' });
  return loading;
}

async function speak(id: number, text: string, voice: string, speed: number) {
  try {
    const model = await load();
    // Stream sentence-by-sentence so the first line plays while the rest renders.
    for await (const { audio } of model.stream(text, { voice: voice as never, speed })) {
      if (cancelled.has(id)) break;
      const samples = new Float32Array(audio.audio);
      post({ type: 'chunk', id, samples, sampleRate: audio.sampling_rate }, [samples.buffer]);
    }
    post({ type: 'done', id });
  } catch (err) {
    post({ type: 'speak-error', id, message: err instanceof Error ? err.message : String(err) });
  } finally {
    cancelled.delete(id);
  }
}

ctx.onmessage = (e: MessageEvent<WorkerIn>) => {
  const msg = e.data;
  switch (msg.type) {
    case 'load':
      load().catch(() => undefined);
      break;
    case 'speak':
      queue = queue.then(() => {
        if (cancelled.delete(msg.id)) {
          post({ type: 'done', id: msg.id });
          return undefined;
        }
        return speak(msg.id, msg.text, msg.voice, msg.speed);
      });
      break;
    case 'cancel':
      cancelled.add(msg.id);
      break;
  }
};
