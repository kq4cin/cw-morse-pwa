import type { CharacterId } from './characters';
import { vigenereEncrypt } from '../morse/cipher';

export interface CopyItem {
  text: string;
  from?: CharacterId;
  /** Plain-language meaning revealed after scoring (cipher / Q-code drills). */
  reveal?: string;
}

export interface SendItem {
  target: string;
  /** English order to compress into CW brevity code (target hidden until hint). */
  prompt?: string;
  /** Vigenère order: user must encrypt `plain` with `key`; target is the ciphertext. */
  cipher?: { plain: string; key: string };
}

export interface Lesson {
  id: string;
  title: string;
  speaker: CharacterId;
  briefing: string;
  newChars: string[];
  /** Cumulative character set used for random Koch practice groups. */
  charset: string[];
  copyItems: CopyItem[];
  sendItems: SendItem[];
  /** Number of random Koch groups mixed into each copy round. */
  kochGroups: number;
  /** Show the dit/dah pattern of the target during Send (onboarding). */
  showPattern?: boolean;
  /** Simulated storm static (0..1) during copy playback and send drills. */
  qrn?: number;
  /** Advanced/exam lessons lock replay and the reference chart. */
  exam?: boolean;
}

export interface Module {
  id: number;
  code: string;
  title: string;
  summary: string;
  speaker: CharacterId;
  newChars: string[];
  lessons: Lesson[];
}

const L = (s: string) => s.split('');
const PROSIGN_SET = ['<AR>', '<SK>', '<BT>', '<KN>', '<SOS>', '?', '/'];

const M1 = L('KMRSU');
const M2 = [...M1, ...L('APTLO')];
const M3 = [...M2, ...L('WINDE')];
const M4 = [...M3, ...L('CGHBF')];
const M5 = [...M4, ...L('VJQXYZ')];
const M6 = [...M5, ...L('0123456789')];
const FULL = [...M6, ...PROSIGN_SET];

const CIPHER_KEY = 'EMBER';
const enc = (plain: string, key = CIPHER_KEY) => vigenereEncrypt(plain, key);

export const MODULES: Module[] = [
  {
    id: 0,
    code: 'MOD-0',
    title: 'Keyer & Rhythm Calibration',
    summary: 'Zero-experience onboarding: dits, dahs, the 3:1 ratio, and spacing discipline.',
    speaker: 'miller',
    newChars: L('ETIMAN'),
    lessons: [
      {
        id: '0-1',
        title: 'Dits and Dahs',
        speaker: 'miller',
        briefing:
          "Listen up, recruit. Morse is rhythm, not dots on paper. A short tone is a dit. A long tone is a dah, and a dah is exactly three dits long. The letter E is one dit. The letter T is one dah. Pick your keyer, straight key or paddles, and give me clean E's and T's. Don't think. Feel the beat.",
        newChars: L('ET'),
        charset: L('ET'),
        copyItems: [{ text: 'E' }, { text: 'T' }, { text: 'E T' }, { text: 'T E' }, { text: 'T T E' }],
        sendItems: [{ target: 'E' }, { target: 'T' }, { target: 'E E' }, { target: 'T T' }, { target: 'E T' }],
        kochGroups: 1,
        showPattern: true,
      },
      {
        id: '0-2',
        title: 'The 3:1 Ratio',
        speaker: 'miller',
        briefing:
          "Now we stack elements. I is two dits. M is two dahs. A is dit dah. N is dah dit. Inside a letter, the gap between elements is one dit of silence. Keep your dahs three times your dits. If your dah sounds like a lazy dit, I will hear it from across the ridge.",
        newChars: L('IMAN'),
        charset: L('ETIMAN'),
        copyItems: [{ text: 'I' }, { text: 'M' }, { text: 'A' }, { text: 'N' }, { text: 'AN' }, { text: 'MA' }],
        sendItems: [{ target: 'I' }, { target: 'M' }, { target: 'A' }, { target: 'N' }, { target: 'NA' }],
        kochGroups: 1,
        showPattern: true,
      },
      {
        id: '0-3',
        title: 'Spacing Discipline',
        speaker: 'miller',
        briefing:
          "Spacing is where recruits get people killed. Between letters, wait three dits. Between words, wait seven. Rush it and TEAM turns into garbage. Key these words with clean gaps. If the decoder splits your letter, slow down and tighten up.",
        newChars: [],
        charset: L('ETIMAN'),
        copyItems: [{ text: 'TEAM' }, { text: 'TIME' }, { text: 'MEAN' }, { text: 'NINE' }, { text: 'AT TEN' }],
        sendItems: [{ target: 'TEAM' }, { target: 'MAN' }, { target: 'TIME' }, { target: 'AT TEN' }],
        kochGroups: 0,
        showPattern: true,
      },
    ],
  },
  {
    id: 1,
    code: 'MOD-1',
    title: 'First Contact',
    summary: 'Koch letters K M R S U. Station check-ins and callsign pings.',
    speaker: 'miller',
    newChars: M1,
    lessons: [
      {
        id: '1-1',
        title: 'Station Check-In',
        speaker: 'miller',
        briefing:
          "Calibration's done. Now we learn the Koch way: full speed letters, extra space between them. First three: K, dah dit dah, means go ahead. M, dah dah. R, dit dah dit, means received. Copy them by sound, not by counting.",
        newChars: L('KMR'),
        charset: L('KMR'),
        copyItems: [{ text: 'K' }, { text: 'M' }, { text: 'R' }, { text: 'KM' }, { text: 'MRK' }, { text: 'RK' }],
        sendItems: [{ target: 'K' }, { target: 'M' }, { target: 'R' }, { target: 'KM' }, { target: 'MRK' }],
        kochGroups: 2,
      },
      {
        id: '1-2',
        title: 'Callsign Pings',
        speaker: 'miller',
        briefing:
          "Two more for your kit. S is three dits. U is dit dit dah. Every station on this net pings in with short groups. Copy them, key them back, keep it tight.",
        newChars: L('SU'),
        charset: M1,
        copyItems: [{ text: 'SUM' }, { text: 'RSU' }, { text: 'US' }, { text: 'MUSK' }, { text: 'RUSK' }],
        sendItems: [{ target: 'RSU' }, { target: 'SUM' }, { target: 'US' }, { target: 'KM RSU' }],
        kochGroups: 2,
      },
      {
        id: '1-3',
        title: 'First Contact Net',
        speaker: 'miller',
        briefing:
          "The net is live. All five letters, mixed. You copy what comes in and acknowledge. No guessing. If you miss it, leave it blank and move on.",
        newChars: [],
        charset: M1,
        copyItems: [{ text: 'KM RSU' }, { text: 'SUM MRK' }, { text: 'RUSK SUM' }, { text: 'MUSK RK' }],
        sendItems: [{ target: 'RSU KM' }, { target: 'SUM' }, { target: 'MRK' }, { target: 'MUSK' }],
        kochGroups: 2,
      },
    ],
  },
  {
    id: 2,
    code: 'MOD-2',
    title: 'Perimeter & Movement',
    summary: 'Adds A P T L O (10 letters). Short tactical movement words.',
    speaker: 'miller',
    newChars: L('APTLO'),
    lessons: [
      {
        id: '2-1',
        title: 'Perimeter Letters',
        speaker: 'miller',
        briefing:
          "New letters. A, dit dah. P, dit dah dah dit. T, a single dah. Patrols move on these words. Learn them cold.",
        newChars: L('APT'),
        charset: [...M1, ...L('APT')],
        copyItems: [{ text: 'TAP' }, { text: 'MAP' }, { text: 'TRAP' }, { text: 'STAR' }, { text: 'PART' }, { text: 'SMART' }],
        sendItems: [{ target: 'MAP' }, { target: 'TRAP' }, { target: 'PART' }, { target: 'STAR' }],
        kochGroups: 2,
      },
      {
        id: '2-2',
        title: 'Movement Words',
        speaker: 'miller',
        briefing:
          "L is dit dah dit dit. O is three dahs, long and proud. Now you can send PATROL, POST, OUTPOST and STOP. These are the words that move people on the ridge.",
        newChars: L('LO'),
        charset: M2,
        copyItems: [{ text: 'POST' }, { text: 'STOP' }, { text: 'PATROL' }, { text: 'OUTPOST' }, { text: 'LOOK' }, { text: 'SLOT' }],
        sendItems: [{ target: 'PATROL' }, { target: 'POST' }, { target: 'OUTPOST' }, { target: 'STOP' }],
        kochGroups: 2,
      },
      {
        id: '2-3',
        title: 'Perimeter Sweep',
        speaker: 'miller',
        briefing:
          "Live sweep. Patrol orders come in short. Copy them, then key your own orders back to the outposts. Clean spacing between words or the patrol walks the wrong way.",
        newChars: [],
        charset: M2,
        copyItems: [{ text: 'PATROL OUT' }, { text: 'STOP AT POST' }, { text: 'OUTPOST ALL OK' }, { text: 'MARK SLOT' }],
        sendItems: [{ target: 'PATROL TO POST' }, { target: 'STOP' }, { target: 'OUTPOST OK' }, { target: 'LOOK OUT' }],
        kochGroups: 1,
      },
    ],
  },
  {
    id: 3,
    code: 'MOD-3',
    title: 'Supply & Weather',
    summary: 'Adds W I N D E (15 letters). Weather and status dispatches from Outpost-4.',
    speaker: 'elena',
    newChars: L('WIND'),
    lessons: [
      {
        id: '3-1',
        title: 'Ridge Weather',
        speaker: 'elena',
        briefing:
          "Base, this is Elena at Crow's Nest. Weather moves fast up here. W is dit dah dah. I is dit dit. N is dah dit. Copy my reports quick, I don't repeat twice.",
        newChars: L('WIN'),
        charset: [...M2, ...L('WIN')],
        copyItems: [{ text: 'WIN' }, { text: 'SNOW' }, { text: 'RAIN' }, { text: 'WAIT' }, { text: 'LINK' }, { text: 'TWIN' }],
        sendItems: [{ target: 'RAIN' }, { target: 'SNOW' }, { target: 'WAIT' }, { target: 'LINK' }],
        kochGroups: 2,
      },
      {
        id: '3-2',
        title: 'Status Dispatches',
        speaker: 'elena',
        briefing:
          "Last two for weather traffic. D is dah dit dit. E is a single dit, the shortest thing you'll ever send. Wind, water, lines down. That's my whole day.",
        newChars: L('DE'),
        charset: M3,
        copyItems: [{ text: 'WIND' }, { text: 'DOWN' }, { text: 'NEED' }, { text: 'WATER' }, { text: 'LINE' }, { text: 'WIDE' }],
        sendItems: [{ target: 'WIND' }, { target: 'DOWN' }, { target: 'NEED' }, { target: 'WATER' }, { target: 'LINE' }],
        kochGroups: 2,
      },
      {
        id: '3-3',
        title: "Crow's Nest Report",
        speaker: 'elena',
        briefing:
          "Storm front coming over the ridge. I'm sending full status lines. Copy everything, then acknowledge with your own status. Move.",
        newChars: [],
        charset: M3,
        copyItems: [
          { text: 'WIND NE', from: 'elena' },
          { text: 'RAIN DOWN', from: 'elena' },
          { text: 'NEED WATER', from: 'elena' },
          { text: 'LINE DOWN', from: 'elena' },
          { text: 'WATER LOW AT OUTPOST', from: 'elena' },
        ],
        sendItems: [{ target: 'WIND DOWN' }, { target: 'SEND WATER' }, { target: 'LINE OK' }, { target: 'STAND DOWN' }],
        kochGroups: 1,
      },
    ],
  },
  {
    id: 4,
    code: 'MOD-4',
    title: 'Medical & Camp Logistics',
    summary: 'Adds C G H B F (20 letters). Doc Vance supply requests.',
    speaker: 'vance',
    newChars: L('CGHBF'),
    lessons: [
      {
        id: '4-1',
        title: 'Camp Letters',
        speaker: 'vance',
        briefing:
          "Camp Seven, Doc Vance here. Let's take this methodically. C is dah dit dah dit. G is dah dah dit. H is four dits. Count them once, then never count again.",
        newChars: L('CGH'),
        charset: [...M3, ...L('CGH')],
        copyItems: [{ text: 'CAMP' }, { text: 'HIGH' }, { text: 'CHECK' }, { text: 'GATE' }, { text: 'HOLD' }, { text: 'MEDS' }],
        sendItems: [{ target: 'CAMP' }, { target: 'HIGH' }, { target: 'CHECK' }, { target: 'MEDS' }],
        kochGroups: 2,
      },
      {
        id: '4-2',
        title: 'Supply Letters',
        speaker: 'vance',
        briefing:
          "B is dah dit dit dit. F is dit dit dah dit. With these I can request food and report the bridge. Steady hands, steady rhythm.",
        newChars: L('BF'),
        charset: M4,
        copyItems: [{ text: 'FOOD' }, { text: 'FOG' }, { text: 'BRIDGE' }, { text: 'BAND' }, { text: 'FIRE' }],
        sendItems: [{ target: 'FOOD' }, { target: 'BRIDGE' }, { target: 'FOG' }, { target: 'FIRE' }],
        kochGroups: 2,
      },
      {
        id: '4-3',
        title: 'Triage Requests',
        speaker: 'vance',
        briefing:
          "I have patients and low stock. I'll send my requests; you copy them exactly. Then confirm supply runs back to me. A wrong letter here is a wrong dose.",
        newChars: [],
        charset: M4,
        copyItems: [
          { text: 'NEED MEDS', from: 'vance' },
          { text: 'FOOD LOW', from: 'vance' },
          { text: 'CAMP ON HIGH GROUND', from: 'vance' },
          { text: 'BRIDGE OUT', from: 'vance' },
          { text: 'FOG AT CAMP', from: 'vance' },
        ],
        sendItems: [{ target: 'MEDS SENT' }, { target: 'FOOD AT BRIDGE' }, { target: 'HOLD CAMP' }, { target: 'FOG HIGH' }],
        kochGroups: 1,
      },
    ],
  },
  {
    id: 5,
    code: 'MOD-5',
    title: 'Full Alphabet Mastery',
    summary: 'Adds V J Q X Y Z. All 26 letters including rare tactical letters.',
    speaker: 'jackson',
    newChars: L('VJQXYZ'),
    lessons: [
      {
        id: '5-1',
        title: 'Road Letters',
        speaker: 'jackson',
        briefing:
          "Rover here, on the move, so keep up. V is dit dit dit dah. J is dit dah dah dah. Q is dah dah dit dah. If they jam our freq, you need these.",
        newChars: L('VJQ'),
        charset: [...M4, ...L('VJQ')],
        copyItems: [{ text: 'FREQ' }, { text: 'JAM' }, { text: 'VAN' }, { text: 'QUIET' }, { text: 'JUMP' }, { text: 'VALVE' }],
        sendItems: [{ target: 'FREQ' }, { target: 'JAM' }, { target: 'VAN' }, { target: 'QUIET' }],
        kochGroups: 2,
      },
      {
        id: '5-2',
        title: 'Phonetic Letters',
        speaker: 'jackson',
        briefing:
          "Last three letters of the alphabet. X is dah dit dit dah. Y is dah dit dah dah. Z is dah dah dit dit. Zone, exit, x-ray, zulu. Convoy talk.",
        newChars: L('XYZ'),
        charset: M5,
        copyItems: [{ text: 'EXIT' }, { text: 'ZONE' }, { text: 'XRAY' }, { text: 'ZULU' }, { text: 'CONVOY' }, { text: 'BRAVO' }],
        sendItems: [{ target: 'CONVOY' }, { target: 'ZONE' }, { target: 'EXIT' }, { target: 'XRAY' }, { target: 'ZULU' }],
        kochGroups: 2,
      },
      {
        id: '5-3',
        title: 'Convoy Run',
        speaker: 'jackson',
        briefing:
          "We're rolling through bad country. Copy my updates, then key your orders back. And for the record, the full alphabet check is the quick brown fox. Every letter. Don't flinch.",
        newChars: [],
        charset: M5,
        copyItems: [
          { text: 'CONVOY AT EXIT', from: 'jackson' },
          { text: 'JAM ON FREQ', from: 'jackson' },
          { text: 'BRAVO ZONE CLEAR', from: 'jackson' },
          { text: 'XRAY ZULU', from: 'jackson' },
        ],
        sendItems: [
          { target: 'CONVOY HOLD' },
          { target: 'CHANGE FREQ' },
          { target: 'THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG' },
        ],
        kochGroups: 1,
      },
    ],
  },
  {
    id: 6,
    code: 'MOD-6',
    title: 'Coordinates, Doses & Time Groups',
    summary: 'Numbers 0-9. Grids, casualty counts, battery levels, 24-hour times.',
    speaker: 'vance',
    newChars: L('0123456789'),
    lessons: [
      {
        id: '6-1',
        title: 'Numbers 1-4',
        speaker: 'miller',
        briefing:
          "Numbers follow a pattern, recruit. One is dit and four dahs. Two is two dits, three dahs. Three is three dits, two dahs. Four is four dits and a dah. Dits count up, dahs fill to five.",
        newChars: L('1234'),
        charset: [...M5, ...L('1234')],
        copyItems: [{ text: '1' }, { text: '12' }, { text: '34' }, { text: '4 MEN' }, { text: 'GRID 1234' }],
        sendItems: [{ target: '1' }, { target: '23' }, { target: '4 MEN' }, { target: 'GRID 4321' }],
        kochGroups: 2,
      },
      {
        id: '6-2',
        title: 'Numbers 5-7',
        speaker: 'vance',
        briefing:
          "Five is five dits. Six is a dah and four dits. Seven is two dahs, three dits. Battery levels and doses. Precision matters.",
        newChars: L('567'),
        charset: [...M5, ...L('1234567')],
        copyItems: [{ text: '567' }, { text: 'BATT 75' }, { text: 'RT 17' }, { text: '6 UNITS' }, { text: 'DOSE 25' }],
        sendItems: [{ target: 'BATT 75' }, { target: 'RT 17' }, { target: '6 UNITS' }, { target: 'DOSE 5' }],
        kochGroups: 2,
      },
      {
        id: '6-3',
        title: 'Numbers 8, 9, 0',
        speaker: 'vance',
        briefing:
          "Eight is three dahs, two dits. Nine is four dahs, one dit. Zero is five dahs. Now every time, every grid, every count is possible.",
        newChars: L('890'),
        charset: M6,
        copyItems: [{ text: '890' }, { text: 'ETA 1830' }, { text: '40 UNITS' }, { text: 'GRID 4928' }, { text: 'TIME 0600' }],
        sendItems: [{ target: 'ETA 1830' }, { target: '40 UNITS' }, { target: 'GRID 4928' }, { target: '90 PCT' }],
        kochGroups: 2,
      },
      {
        id: '6-4',
        title: 'Grid & Time Traffic',
        speaker: 'vance',
        briefing:
          "Full numeric traffic from my camp and the outposts. Casualty counts, grids, and times. Copy them exactly. Then send my supply confirmation back.",
        newChars: [],
        charset: M6,
        copyItems: [
          { text: '2 CASUALTIES GRID 4928', from: 'vance' },
          { text: 'ETA 1830', from: 'jackson' },
          { text: 'BATT 15 PCT', from: 'elena' },
          { text: 'NEED 40 UNITS', from: 'vance' },
        ],
        sendItems: [{ target: 'GRID 4928 ETA 1830' }, { target: '40 UNITS SENT' }, { target: 'BATT 75' }, { target: 'TIME 2200' }],
        kochGroups: 1,
      },
    ],
  },
  {
    id: 7,
    code: 'MOD-7',
    title: 'Prosigns & Tactical Q-Codes',
    summary: 'AR, K, R, DE, QTH, QRM, QRT, SOS. Brevity drills.',
    speaker: 'miller',
    newChars: ['<AR>', 'DE', 'QTH', 'QRM', 'QRT', '<SOS>'],
    lessons: [
      {
        id: '7-1',
        title: 'Procedure Signals',
        speaker: 'miller',
        briefing:
          "Procedure is discipline. DE means 'this is'. K means 'go ahead'. R means 'received'. AR, sent as one run-together character dit dah dit dah dit, means end of message. SK means end of contact. Your call comes first, then DE, then mine.",
        newChars: ['<AR>', '<SK>'],
        charset: FULL,
        copyItems: [
          { text: 'B01 DE OP4 K', reveal: 'Base-01, this is Outpost-4, go ahead.' },
          { text: 'R <AR>', reveal: 'Received. End of message.' },
          { text: 'C7 DE B01 K', reveal: 'Camp-7, this is Base-01, go ahead.' },
          { text: 'R R <SK>', reveal: 'Received, received. End of contact.' },
        ],
        sendItems: [{ target: 'OP4 DE B01 K' }, { target: 'R <AR>' }, { target: 'M2 DE B01 K' }, { target: 'R <SK>' }],
        kochGroups: 0,
      },
      {
        id: '7-2',
        title: 'Tactical Q-Codes',
        speaker: 'elena',
        briefing:
          "Q-codes save seconds, and seconds matter. QTH is location. QRM is man-made interference. QRN is static. QRT is shutting down. Add a question mark and it becomes a question.",
        newChars: ['QTH', 'QRM', 'QRT', '?'],
        charset: FULL,
        copyItems: [
          { text: 'QTH?', reveal: 'What is your location?', from: 'elena' },
          { text: 'QRM ON FREQ', reveal: 'Interference on this frequency.', from: 'jackson' },
          { text: 'QTH RIDGE', reveal: 'My location is the ridge.', from: 'elena' },
          { text: 'QRT 2200', reveal: 'Closing station at 2200.', from: 'vance' },
        ],
        sendItems: [{ target: 'QTH?' }, { target: 'QRM' }, { target: 'QRT' }, { target: 'QTH B01' }],
        kochGroups: 0,
      },
      {
        id: '7-3',
        title: 'Brevity Drill',
        speaker: 'miller',
        briefing:
          "Nobody sends paragraphs on my net. I'll give you an order in plain English. You compress it into CW brevity code and key it. Use HINT only if you're lost. And SOS, dit dit dit dah dah dah dit dit dit, run together, is for when it's all going wrong.",
        newChars: ['<SOS>'],
        charset: FULL,
        copyItems: [
          { text: '<SOS> <SOS>', reveal: 'Distress! Distress!' },
          { text: 'QRM QRT', reveal: 'Heavy interference, shutting down.' },
          { text: 'OP4 QTH? K', reveal: 'Outpost-4, what is your location? Go ahead.' },
        ],
        sendItems: [
          { target: 'QTH? K', prompt: 'What is your location? Over.' },
          { target: 'R <SK>', prompt: 'Message received. Out.' },
          { target: 'QRM', prompt: 'There is heavy interference on this channel.' },
          { target: 'QRT', prompt: 'I am shutting this station down now.' },
          { target: '<SOS> <SOS>', prompt: 'Mayday, mayday! We need immediate assistance!' },
          { target: 'OP4 DE B01 K', prompt: 'Outpost-4, this is Base-01 calling. Go ahead.' },
        ],
        kochGroups: 0,
      },
    ],
  },
  {
    id: 8,
    code: 'MOD-8',
    title: 'Field Simulation: The Night Watch',
    summary: 'Multi-station emergency. Copy distress traffic under storm QRN; key the extraction warning.',
    speaker: 'miller',
    newChars: [],
    lessons: [
      {
        id: '8-1',
        title: "Crow's Nest Contact",
        speaker: 'elena',
        briefing:
          "Base! Base! This is Crow's Nest! Movement on the south road, a lot of them. I'm going to key it, storm's on top of me, copy through the static!",
        newChars: [],
        charset: FULL,
        copyItems: [
          { text: 'B01 DE OP4 <SOS>', from: 'elena' },
          { text: '12 HOSTILES MOVING SOUTH ON RT17', from: 'elena' },
          { text: 'QRN HVY <AR>', from: 'elena', reveal: 'Heavy static. End of message.' },
        ],
        sendItems: [{ target: 'OP4 DE B01 R' }, { target: 'QTH?' }],
        kochGroups: 0,
        qrn: 0.35,
        exam: true,
      },
      {
        id: '8-2',
        title: 'Rover Down',
        speaker: 'jackson',
        briefing:
          "Base, Rover. We hit something in the dark. Axle's gone. We're sitting ducks on seventeen. Sending position now, copy it fast.",
        newChars: [],
        charset: FULL,
        copyItems: [
          { text: 'B01 DE M2 <SOS>', from: 'jackson' },
          { text: 'AXLE BROKEN QTH RT17 MILE 4', from: 'jackson' },
          { text: '3 MEN 1 HURT', from: 'jackson' },
        ],
        sendItems: [{ target: 'M2 DE B01 R' }, { target: 'HOSTILES ON RT17' }],
        kochGroups: 0,
        qrn: 0.5,
        exam: true,
      },
      {
        id: '8-3',
        title: 'Abandon Rig',
        speaker: 'miller',
        briefing:
          "Listen to me. Twelve hostiles moving south on Route Seventeen, and Rover is broken down at mile four, right in their path. You key the warning. Abandon the rig. Extract on foot to Camp Seven. The storm is screaming. You key it clean anyway.",
        newChars: [],
        charset: FULL,
        copyItems: [{ text: 'C7 DE M2 R', from: 'jackson' }],
        sendItems: [
          { target: 'M2 DE B01 ABANDON RIG' },
          { target: 'EXTRACT ON FOOT TO C7' },
          { target: '12 HOSTILES SOUTH ON RT17 <AR>' },
          { target: 'OP4 QRT FALL BACK <SK>' },
        ],
        kochGroups: 0,
        qrn: 0.6,
        exam: true,
      },
    ],
  },
  {
    id: 9,
    code: 'MOD-9',
    title: 'Encrypted Black-Ops Traffic',
    summary: 'Vigenère keyword cipher (key EMBER) + CW. Encrypt orders and key ciphertext in 4-letter groups.',
    speaker: 'miller',
    newChars: [],
    lessons: [
      {
        id: '9-1',
        title: 'Cipher Primer',
        speaker: 'miller',
        briefing:
          "Anyone can listen to Morse. So we encrypt. Vigenère cipher, keyword EMBER. Write the key under your message, repeating it. Shift each letter forward by the key letter, A is zero, E is four, M is twelve. MOVE AT DAWN becomes Q A W I R X P B A E. We send it in groups of four. Use the worksheet until you can do it in your head.",
        newChars: [],
        charset: M5,
        copyItems: [
          { text: enc('MOVE AT DAWN'), reveal: 'MOVE AT DAWN' },
          { text: enc('HOLD RIDGE'), reveal: 'HOLD RIDGE' },
          { text: enc('NO FIRE'), reveal: 'NO FIRE' },
        ],
        sendItems: [
          { target: enc('MOVE AT DAWN'), cipher: { plain: 'MOVE AT DAWN', key: CIPHER_KEY } },
          { target: enc('HOLD RIDGE'), cipher: { plain: 'HOLD RIDGE', key: CIPHER_KEY } },
          { target: enc('SEND MEDS'), cipher: { plain: 'SEND MEDS', key: CIPHER_KEY } },
        ],
        kochGroups: 0,
        exam: true,
      },
      {
        id: '9-2',
        title: 'Black-Ops Net',
        speaker: 'miller',
        briefing:
          "Live black traffic. Copy the cipher groups exactly, a single wrong letter breaks the whole order. Then encrypt my orders with EMBER and key them. No worksheet on the real net, but I'll let it slide tonight.",
        newChars: [],
        charset: M5,
        copyItems: [
          { text: enc('BURN THE BRIDGE'), reveal: 'BURN THE BRIDGE', from: 'elena' },
          { text: enc('CONVOY AT DUSK'), reveal: 'CONVOY AT DUSK', from: 'jackson' },
          { text: enc('RADIO SILENCE'), reveal: 'RADIO SILENCE', from: 'vance' },
        ],
        sendItems: [
          { target: enc('BURN THE BRIDGE'), cipher: { plain: 'BURN THE BRIDGE', key: CIPHER_KEY } },
          { target: enc('EXTRACT AT DAWN'), cipher: { plain: 'EXTRACT AT DAWN', key: CIPHER_KEY } },
          { target: enc('HOLD FIRE'), cipher: { plain: 'HOLD FIRE', key: CIPHER_KEY } },
        ],
        kochGroups: 0,
        exam: true,
      },
    ],
  },
];

export const ALL_LESSONS: Lesson[] = MODULES.flatMap((m) => m.lessons);

export function findLesson(id: string): { module: Module; lesson: Lesson } | null {
  for (const module of MODULES) {
    const lesson = module.lessons.find((l) => l.id === id);
    if (lesson) return { module, lesson };
  }
  return null;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Random Koch group weighted toward the lesson's newly introduced characters. */
export function kochGroup(lesson: Lesson, len = 4): string {
  const singles = lesson.charset.filter((c) => c.length === 1);
  const fresh = lesson.newChars.filter((c) => c.length === 1);
  let s = '';
  for (let i = 0; i < len; i++) {
    const pool = fresh.length && Math.random() < 0.5 ? fresh : singles;
    s += pool[Math.floor(Math.random() * pool.length)];
  }
  return s;
}

export function buildCopyRound(lesson: Lesson): CopyItem[] {
  const fixed = lesson.kochGroups > 0 ? shuffle(lesson.copyItems).slice(0, 4) : lesson.copyItems;
  const groups: CopyItem[] = Array.from({ length: lesson.kochGroups }, () => ({
    text: kochGroup(lesson, lesson.charset.length <= 3 ? 3 : 4),
  }));
  return lesson.kochGroups > 0 ? shuffle([...fixed, ...groups]) : fixed;
}

export function buildSendRound(lesson: Lesson): SendItem[] {
  return lesson.sendItems;
}

export const PASS_MARK = 80;
