export type WorkerIn =
  | { type: 'load' }
  | { type: 'speak'; id: number; text: string; voice: string; speed: number }
  | { type: 'cancel'; id: number };

export type WorkerOut =
  | { type: 'status'; status: 'loading'; progress: number; detail: string }
  | { type: 'status'; status: 'ready'; device: string }
  | { type: 'status'; status: 'error'; message: string }
  | { type: 'chunk'; id: number; samples: Float32Array; sampleRate: number }
  | { type: 'done'; id: number }
  | { type: 'speak-error'; id: number; message: string };
