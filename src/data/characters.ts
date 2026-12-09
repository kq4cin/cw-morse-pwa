export type CharacterId = 'miller' | 'elena' | 'vance' | 'jackson';

export interface Character {
  id: CharacterId;
  name: string;
  station: string;
  callsign: string;
  role: string;
  persona: string;
  defaultVoice: string;
  defaultRate: number;
  /** Used when falling back to browser speechSynthesis. */
  fallback: { pitch: number; rate: number; preferGender: 'male' | 'female' };
}

export const CHARACTERS: Record<CharacterId, Character> = {
  miller: {
    id: 'miller',
    name: 'SGT. MILLER',
    station: 'BASE-01 "Echo Ridge"',
    callsign: 'B01',
    role: 'Watch Commander',
    persona: 'Gruff, pragmatic, strict about clean spacing and discipline.',
    defaultVoice: 'am_fenrir',
    defaultRate: 0.95,
    fallback: { pitch: 0.7, rate: 0.95, preferGender: 'male' },
  },
  elena: {
    id: 'elena',
    name: 'ELENA',
    station: 'OUTPOST-4 "Crow\'s Nest"',
    callsign: 'OP4',
    role: 'Northern Ridge Scout',
    persona: 'Sharp, urgent situational reports.',
    defaultVoice: 'af_bella',
    defaultRate: 1.1,
    fallback: { pitch: 1.2, rate: 1.1, preferGender: 'female' },
  },
  vance: {
    id: 'vance',
    name: 'DOC VANCE',
    station: 'CAMP-7 "Valley Forge"',
    callsign: 'C7',
    role: 'Medical Officer',
    persona: 'Steady, methodical triage and supply requests.',
    defaultVoice: 'bm_george',
    defaultRate: 0.9,
    fallback: { pitch: 0.95, rate: 0.9, preferGender: 'male' },
  },
  jackson: {
    id: 'jackson',
    name: 'JACKSON',
    station: 'MOBILE-2 "Rover"',
    callsign: 'M2',
    role: 'Convoy Lead',
    persona: 'Tense field updates under interference and road threats.',
    defaultVoice: 'am_puck',
    defaultRate: 1.15,
    fallback: { pitch: 1.05, rate: 1.15, preferGender: 'male' },
  },
};

export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];

/** Kokoro-82M v1.0 voice IDs available in kokoro-js. */
export const KOKORO_VOICES = [
  'af_heart', 'af_alloy', 'af_aoede', 'af_bella', 'af_jessica', 'af_kore', 'af_nicole', 'af_nova',
  'af_river', 'af_sarah', 'af_sky', 'am_adam', 'am_echo', 'am_eric', 'am_fenrir', 'am_liam',
  'am_michael', 'am_onyx', 'am_puck', 'am_santa', 'bf_emma', 'bf_isabella', 'bf_alice', 'bf_lily',
  'bm_george', 'bm_lewis', 'bm_daniel', 'bm_fable',
] as const;
