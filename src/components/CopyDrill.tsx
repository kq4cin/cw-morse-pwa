import { useEffect, useMemo, useRef, useState } from 'react';
import { audio, type PlaybackHandle } from '../audio/AudioEngine';
import { CHARACTERS } from '../data/characters';
import { buildCopyRound, PASS_MARK, type Lesson } from '../data/curriculum';
import { textToPatterns, prettyPattern } from '../morse/code';
import { scoreCopy, type ScoreResult } from '../morse/scoring';
import { farnsworthTiming } from '../morse/timing';
import { store, useAppState } from '../state/store';
import { tts } from '../tts/TtsManager';
import { RefChart } from './RefChart';
import { RoundSummary, type LessonNav } from './RoundSummary';
import { ScoreDiff } from './ScoreDiff';

interface Props {
  lesson: Lesson;
  exam: boolean;
  onSwitchToSend: () => void;
  nav: LessonNav;
}

const finePointer = () => window.matchMedia?.('(pointer: fine)').matches ?? true;

export function CopyDrill({ lesson, exam, onSwitchToSend, nav }: Props) {
  const settings = useAppState((s) => s.settings);
  const [round, setRound] = useState(() => buildCopyRound(lesson));
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [plays, setPlays] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const [chart, setChart] = useState(false);
  const [finished, setFinished] = useState<number | null>(null);
  const handle = useRef<PlaybackHandle | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const item = round[idx];
  const timing = useMemo(() => farnsworthTiming(settings.charWpm, settings.effWpm), [settings.charWpm, settings.effWpm]);
  const canReplay = !exam || plays === 0;
  const padChars = useMemo(
    () => [...new Set(lesson.charset.filter((c) => c.length === 1 || c.startsWith('<')))],
    [lesson.charset],
  );

  useEffect(() => () => handle.current?.stop(), []);

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [result]);

  const play = () => {
    if (!item || !canReplay) return;
    tts.stop();
    setPlays((p) => p + 1);
    setPlaying(true);
    const h = audio.playMorse(item.text, timing, { qrn: lesson.qrn });
    handle.current = h;
    void h.done.then(() => {
      if (handle.current === h) setPlaying(false);
    });
  };

  const submit = () => {
    if (!item || result) return;
    handle.current?.stop();
    const r = scoreCopy(item.text, answer);
    setResult(r);
    setScores((s) => [...s, r.accuracy]);
  };

  const next = () => {
    if (idx + 1 >= round.length) {
      const all = scores;
      const avg = Math.round(all.reduce((a, b) => a + b, 0) / Math.max(1, all.length));
      store.recordResult(lesson.id, 'copy', avg);
      setFinished(avg);
      void tts.speak(
        lesson.speaker,
        avg >= PASS_MARK
          ? `Copy round complete. ${avg} percent. Good copy. Move to send.`
          : `${avg} percent. Not good enough. Run it again.`,
      );
      return;
    }
    setIdx((i) => i + 1);
    setAnswer('');
    setPlays(0);
    setResult(null);
    // Focusing on touch devices pops the on-screen keyboard over the letter pad.
    if (finePointer()) inputRef.current?.focus();
  };

  const restart = () => {
    setRound(buildCopyRound(lesson));
    setIdx(0);
    setAnswer('');
    setPlays(0);
    setResult(null);
    setScores([]);
    setFinished(null);
  };

  const tap = (c: string) => {
    if (result) return;
    setAnswer((a) => (c === 'BKSP' ? a.replace(/(<[A-Z]+>|.)$/, '') : a + c));
  };

  if (finished !== null) {
    return (
      <RoundSummary
        lessonId={lesson.id}
        mode="copy"
        score={finished}
        onRetry={restart}
        onSwitchMode={onSwitchToSend}
        nav={nav}
      />
    );
  }

  return (
    <div className="drill">
      <div className="drill__status">
        <span>
          ITEM {idx + 1}/{round.length}
        </span>
        <span>
          {settings.charWpm}/{settings.effWpm} WPM{lesson.qrn ? ` · QRN ${Math.round(lesson.qrn * 100)}%` : ''}
        </span>
        {exam && <span className="tag">EXAM</span>}
      </div>

      {item.from && (
        <div className="incoming">
          ⚡ INCOMING · {CHARACTERS[item.from].name} ({CHARACTERS[item.from].callsign})
        </div>
      )}

      <div className="row">
        <button type="button" className="primary big" onClick={play} disabled={playing || !canReplay}>
          {plays === 0 ? '▶ RECEIVE' : canReplay ? '↻ REPLAY AUDIO' : 'REPLAY LOCKED'}
        </button>
        {playing && (
          <button type="button" onClick={() => handle.current?.stop()}>
            ■
          </button>
        )}
        <button
          type="button"
          className={`chip ${chart ? 'on' : ''}`}
          onClick={() => setChart((c) => !c)}
          disabled={exam}
          title={exam ? 'Reference chart locked in exam mode' : 'Show reference chart'}
        >
          {exam ? '🔒 CHART' : 'CHART'}
        </button>
      </div>

      {chart && !exam && <RefChart chars={lesson.charset} highlight={lesson.newChars} />}

      <form
        className="copy-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (result) next();
          else submit();
        }}
      >
        <input
          ref={inputRef}
          className="copy-input"
          value={answer}
          onChange={(e) => setAnswer(e.target.value.toUpperCase())}
          placeholder="TYPE OR TAP WHAT YOU HEAR"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          readOnly={!!result}
          inputMode="text"
          aria-label="Your copy"
        />
        {!result ? (
          <button type="submit" className="primary" disabled={plays === 0}>
            SUBMIT
          </button>
        ) : (
          <button type="submit" className="primary">
            {idx + 1 >= round.length ? 'FINISH' : 'NEXT ▶'}
          </button>
        )}
      </form>

      {!result && (
        <div className="letterpad" aria-label="Letter pad">
          {padChars.map((c) => (
            <button type="button" key={c} onClick={() => tap(c)}>
              {c.replace(/[<>]/g, '')}
            </button>
          ))}
          <button type="button" className="wide" onClick={() => tap(' ')}>
            SPACE
          </button>
          <button type="button" onClick={() => tap('BKSP')}>
            ⌫
          </button>
        </div>
      )}

      {result && (
        <div className="panel result" ref={resultRef}>
          <ScoreDiff result={result} />
          <div className="answer">
            <div>
              SENT: <strong>{item.text.replace(/[<>]/g, '')}</strong>
            </div>
            <div className="mono dim">{prettyPattern(textToPatterns(item.text))}</div>
            {item.reveal && <div className="reveal">MEANING: {item.reveal}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
