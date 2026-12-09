import { useEffect, useMemo, useRef, useState } from 'react';
import { audio, type PlaybackHandle } from '../audio/AudioEngine';
import { buildSendRound, PASS_MARK, type Lesson } from '../data/curriculum';
import { useKeyer } from '../hooks/useKeyer';
import { vigenereWorksheet } from '../morse/cipher';
import { prettyPattern, textToPatterns, tokenize, patternOf } from '../morse/code';
import { scoreCopy, type ScoreResult } from '../morse/scoring';
import { farnsworthTiming } from '../morse/timing';
import { store, useAppState } from '../state/store';
import { tts } from '../tts/TtsManager';
import { KeyerPanel } from './KeyerPanel';
import { RefChart } from './RefChart';
import { RoundSummary, type LessonNav } from './RoundSummary';
import { ScoreDiff } from './ScoreDiff';

interface Props {
  lesson: Lesson;
  exam: boolean;
  onSwitchToCopy: () => void;
  nav: LessonNav;
}

export function SendDrill({ lesson, exam, onSwitchToCopy, nav }: Props) {
  const settings = useAppState((s) => s.settings);
  const round = useMemo(() => buildSendRound(lesson), [lesson]);
  const [idx, setIdx] = useState(0);
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [sent, setSent] = useState('');
  const [scores, setScores] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  const [worksheet, setWorksheet] = useState(false);
  const [chart, setChart] = useState(false);
  const [finished, setFinished] = useState<number | null>(null);
  const handle = useRef<PlaybackHandle | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const item = round[idx];
  const targetHidden = (!!item?.prompt || !!item?.cipher) && !hint;

  const transmit = () => {
    if (result) {
      next();
      return;
    }
    const text = keyer.flush();
    if (!text.trim()) return;
    const r = scoreCopy(item.target, text);
    setSent(text);
    setResult(r);
    setScores((s) => [...s, r.accuracy]);
  };

  const keyer = useKeyer(() => transmit());

  // Storm static runs for the whole drill on QRN lessons.
  useEffect(() => {
    if (!lesson.qrn) return;
    const stop = audio.startStatic(lesson.qrn);
    return stop;
  }, [lesson.qrn]);

  useEffect(() => () => handle.current?.stop(), []);

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [result]);

  const next = () => {
    if (idx + 1 >= round.length) {
      const avg = Math.round(scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length));
      store.recordResult(lesson.id, 'send', avg);
      setFinished(avg);
      void tts.speak(
        lesson.speaker,
        avg >= PASS_MARK
          ? `Transmission accuracy ${avg} percent. Clean fist. Lesson logged.`
          : `${avg} percent. Your fist is sloppy. Again, and watch your spacing.`,
      );
      return;
    }
    setIdx((i) => i + 1);
    setResult(null);
    setSent('');
    setHint(false);
    setWorksheet(false);
    keyer.clear();
  };

  const restart = () => {
    setIdx(0);
    setResult(null);
    setSent('');
    setScores([]);
    setHint(false);
    setWorksheet(false);
    setFinished(null);
    keyer.clear();
  };

  const listen = () => {
    tts.stop();
    handle.current = audio.playMorse(item.target, farnsworthTiming(settings.charWpm, settings.effWpm));
  };

  if (finished !== null) {
    return (
      <RoundSummary
        lessonId={lesson.id}
        mode="send"
        score={finished}
        onRetry={restart}
        onSwitchMode={onSwitchToCopy}
        nav={nav}
      />
    );
  }

  const tokens = tokenize(item.target);

  return (
    <div className="drill drill--send">
      <div className="drill__top">
        <div className="drill__status">
          <span>
            TX {idx + 1}/{round.length}
          </span>
          {lesson.qrn ? <span className="tag warn">QRN {Math.round(lesson.qrn * 100)}%</span> : null}
          {exam && <span className="tag">EXAM</span>}
        </div>

        <div className="target">
          {item.prompt && <div className="target__prompt">ORDER: “{item.prompt}”</div>}
          {item.cipher && (
            <div className="target__prompt">
              ENCRYPT: <strong>{item.cipher.plain}</strong> · KEY <strong>{item.cipher.key}</strong> · groups of 4
            </div>
          )}
          <div className="target__text" aria-label="Target">
            {targetHidden ? '— — —' : item.target.replace(/[<>]/g, '')}
          </div>
          {lesson.showPattern && !targetHidden && (
            <div className="target__patterns">
              {tokens.map((t, i) =>
                t === ' ' ? (
                  <span key={i} className="gap">
                    /
                  </span>
                ) : (
                  <span key={i}>
                    <b>{t.replace(/[<>]/g, '')}</b> {prettyPattern(patternOf(t))}
                  </span>
                ),
              )}
            </div>
          )}
          <div className="row">
            {(item.prompt || item.cipher) && (
              <button type="button" className="chip" onClick={() => setHint((h) => !h)}>
                {hint ? 'HIDE' : 'HINT'}
              </button>
            )}
            {item.cipher && (
              <button type="button" className={`chip ${worksheet ? 'on' : ''}`} onClick={() => setWorksheet((w) => !w)}>
                WORKSHEET
              </button>
            )}
            {!exam && !targetHidden && (
              <button type="button" className="chip" onClick={listen}>
                ♪ LISTEN
              </button>
            )}
            <button
              type="button"
              className={`chip ${chart ? 'on' : ''}`}
              disabled={exam}
              onClick={() => setChart((c) => !c)}
            >
              {exam ? '🔒 CHART' : 'CHART'}
            </button>
          </div>
          {worksheet && item.cipher && <CipherWorksheet plain={item.cipher.plain} keyword={item.cipher.key} />}
          {chart && !exam && <RefChart chars={lesson.charset} highlight={lesson.newChars} />}
        </div>

        {result && (
          <div className="panel result" ref={resultRef}>
            <ScoreDiff result={result} />
            <div className="answer">
              <div>
                YOU SENT: <strong>{sent.replace(/[<>]/g, '')}</strong>
              </div>
              <div>
                TARGET: <strong>{item.target.replace(/[<>]/g, '')}</strong>
              </div>
              <div className="mono dim">{prettyPattern(textToPatterns(item.target))}</div>
            </div>
            <button type="button" className="primary" onClick={next}>
              {idx + 1 >= round.length ? 'FINISH' : 'NEXT ▶'}
            </button>
          </div>
        )}
      </div>

      <KeyerPanel
        keyer={keyer}
        onTransmit={transmit}
        transmitLabel={result ? (idx + 1 >= round.length ? 'FINISH ▶' : 'NEXT ▶') : undefined}
      />
    </div>
  );
}

function CipherWorksheet({ plain, keyword }: { plain: string; keyword: string }) {
  const rows = vigenereWorksheet(plain, keyword);
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="worksheet">
      <table>
        <tbody>
          <tr>
            <th>PLAIN</th>
            {rows.map((r, i) => (
              <td key={i}>{r.plain}</td>
            ))}
          </tr>
          <tr>
            <th>KEY</th>
            {rows.map((r, i) => (
              <td key={i}>{r.key}</td>
            ))}
          </tr>
          <tr>
            <th>+SHIFT</th>
            {rows.map((r, i) => (
              <td key={i}>{r.shift}</td>
            ))}
          </tr>
          <tr>
            <th>CIPHER</th>
            {rows.map((r, i) => (
              <td key={i} className={revealed ? '' : 'blank'}>
                {revealed ? r.cipher : '?'}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <div className="worksheet__alpha mono">
        A0 B1 C2 D3 E4 F5 G6 H7 I8 J9 K10 L11 M12 N13 O14 P15 Q16 R17 S18 T19 U20 V21 W22 X23 Y24 Z25
      </div>
      <button type="button" className="chip" onClick={() => setRevealed((r) => !r)}>
        {revealed ? 'HIDE CIPHER ROW' : 'REVEAL CIPHER ROW'}
      </button>
    </div>
  );
}
