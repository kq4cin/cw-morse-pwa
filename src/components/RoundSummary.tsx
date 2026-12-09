import { PASS_MARK } from '../data/curriculum';
import type { DrillMode } from '../state/store';
import { useAppState } from '../state/store';

export interface LessonNav {
  onBack: () => void;
  /** Next lesson in the curriculum, when it is unlocked. */
  next: { title: string; go: () => void } | null;
}

interface Props {
  lessonId: string;
  mode: DrillMode;
  score: number;
  onRetry: () => void;
  onSwitchMode: () => void;
  nav: LessonNav;
}

/** End-of-round card: always offers the most useful next step first, never a dead end. */
export function RoundSummary({ lessonId, mode, score, onRetry, onSwitchMode, nav }: Props) {
  const progress = useAppState((s) => s.progress[lessonId]);
  const passed = score >= PASS_MARK;
  const otherPassed = mode === 'copy' ? progress?.sendPassed : progress?.copyPassed;
  const complete = !!progress?.completed;
  const other = mode === 'copy' ? 'SEND' : 'COPY';

  let message: string;
  if (!passed && complete) message = `Below ${PASS_MARK}% this run — lesson was already cleared.`;
  else if (!passed) message = `Need ${PASS_MARK}% to qualify. Run it again.`;
  else if (complete) message = 'Copy and send qualified — lesson cleared.';
  else message = `${mode === 'copy' ? 'Copy' : 'Transmit'} qualified. Now pass ${other} to clear the lesson.`;

  const retry = (
    <button type="button" onClick={onRetry} className={!passed && !complete ? 'primary' : ''}>
      ↻ {passed ? 'RUN AGAIN' : 'TRY AGAIN'}
    </button>
  );
  const switchMode = (
    <button type="button" onClick={onSwitchMode} className={passed && !otherPassed ? 'primary' : ''}>
      {other} DRILL ▶
    </button>
  );

  return (
    <div className="panel summary">
      <h3>{mode === 'copy' ? 'COPY' : 'SEND'} ROUND COMPLETE</h3>
      <div className={`summary__score ${passed ? 'good' : 'bad'}`}>{score}%</div>
      <p>{message}</p>
      <div className="summary__actions">
        {complete ? (
          <>
            {nav.next ? (
              <button type="button" className="primary" onClick={nav.next.go}>
                NEXT LESSON: {nav.next.title} ▶
              </button>
            ) : (
              <button type="button" className="primary" onClick={nav.onBack}>
                ◀ BACK TO OPS
              </button>
            )}
            {retry}
          </>
        ) : passed && !otherPassed ? (
          <>
            {switchMode}
            {retry}
          </>
        ) : (
          <>
            {retry}
            {switchMode}
          </>
        )}
        {(!complete || nav.next) && (
          <button type="button" className="linklike summary__ops" onClick={nav.onBack}>
            ◀ Back to ops board
          </button>
        )}
      </div>
    </div>
  );
}
