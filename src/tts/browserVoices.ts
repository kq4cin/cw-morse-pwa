import { CHARACTERS, CHARACTER_IDS, type CharacterId } from '../data/characters';

export type Gender = 'male' | 'female' | 'unknown';

/** Minimal shape of SpeechSynthesisVoice used for selection (keeps this module testable in Node). */
export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI: string;
  localService?: boolean;
}

// Word boundaries matter: a bare /male/ also matches "Female".
const FEMALE_HINT =
  /\b(female|woman|zira|samantha|karen|victoria|susan|kate|moira|tessa|fiona|serena|allison|ava|emma|hazel|libby|sonia|aria|jenny|michelle|natasha|clara|neerja|molly|emily|maisie|sara|catherine|shelley|sandy|flo|grandma|nicky|zoe|kathy|martha|joanna|salli|kimberly|ivy|kendra|amy|olivia|ana|heera|veena|linda|heather)\b/i;
const MALE_HINT =
  /\b(male|man|david|daniel|alex|fred|george|guy|mark|james|tom|aaron|arthur|rishi|gordon|lee|oliver|ryan|christopher|eric|roger|steffan|andrew|brian|william|liam|thomas|connor|mitchell|prabhat|ravi|evan|nathan|reed|rocko|ralph|albert|junior|grandpa|matthew|joey|justin|kevin|russell|richard|sean)\b/i;
// Android / ChromeOS Google TTS voice codes (e.g. "en-us-x-iom-local").
const ANDROID_MALE = /-x-(iol|iom|tpd|gbb|gbd|rjs|aub|aud|end|enm)-/i;
const ANDROID_FEMALE = /-x-(sfg|iob|iog|tpc|tpf|gba|gbc|gbg|afh|aua|auc|ena|enc|ene|ahp)-/i;
// Chrome desktop's "Google US English" is female but has no gendered word in its name.
const KNOWN_FEMALE = /^Google US English$/i;

export function voiceGender(v: VoiceLike): Gender {
  const id = `${v.name} ${v.voiceURI}`;
  if (FEMALE_HINT.test(id) || ANDROID_FEMALE.test(id) || KNOWN_FEMALE.test(v.name)) return 'female';
  if (MALE_HINT.test(id) || ANDROID_MALE.test(id)) return 'male';
  return 'unknown';
}

/**
 * Assigns each character a browser voice, matching the preferred gender and
 * avoiding giving two characters the same voice whenever enough voices exist.
 */
export function assignBrowserVoices<V extends VoiceLike>(all: readonly V[]): Partial<Record<CharacterId, V>> {
  const voices = all.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const out: Partial<Record<CharacterId, V>> = {};
  if (!voices.length) return out;
  const used = new Set<V>();
  const byGender = (g: Gender) => voices.filter((v) => voiceGender(v) === g);
  const male = byGender('male');
  const female = byGender('female');
  const unknown = byGender('unknown');

  for (const id of CHARACTER_IDS) {
    const want = CHARACTERS[id].fallback.preferGender;
    const preferred = want === 'male' ? male : female;
    const pick =
      preferred.find((v) => !used.has(v)) ??
      unknown.find((v) => !used.has(v)) ??
      voices.find((v) => !used.has(v)) ??
      preferred[CHARACTER_IDS.indexOf(id) % Math.max(1, preferred.length)] ??
      voices[CHARACTER_IDS.indexOf(id) % voices.length];
    out[id] = pick;
    used.add(pick);
  }
  return out;
}
