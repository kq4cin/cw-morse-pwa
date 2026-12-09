import { useState } from 'react';
import { findLesson, type Lesson, type Module } from '../data/curriculum';
import type { DrillMode } from '../state/store';
import { nextUnlockedLessonId, useAppState } from '../state/store';
import { Briefing } from './Briefing';
import { CopyDrill } from './CopyDrill';
import { RefChart } from './RefChart';
import type { LessonNav } from './RoundSummary';
import { SendDrill } from './SendDrill';

interface Props {
  module: Module;
  lesson: Lesson;
  onBack: () => void;
  onOpenLesson: (id: string) => void;
}

export function LessonView({ module, lesson, onBack, onOpenLesson }: Props) {
  const progress = useAppState((s) => s.progress[lesson.id]);
  const nextId = useAppState((s) => nextUnlockedLessonId(s, lesson.id));
  const [mode, setModeState] = useState<DrillMode>('copy');
  // The briefing auto-plays once per lesson visit, then stays collapsed so the drill sits higher.
  const [firstVisit, setFirstVisit] = useState(true);
  const [examToggle, setExamToggle] = useState(false);
  const exam = !!lesson.exam || examToggle;

  const setMode = (m: DrillMode) => {
    if (m === mode) return;
    setFirstVisit(false);
    setModeState(m);
  };

  const nextLesson = nextId ? findLesson(nextId)?.lesson : null;
  const nav: LessonNav = {
    onBack,
    next: nextLesson ? { title: nextLesson.title, go: () => onOpenLesson(nextLesson.id) } : null,
  };

  return (
    <div className={`lesson lesson--${mode}`}>
      <div className="lesson__nav">
        <button type="button" className="chip" onClick={onBack} aria-label="Back to ops board">
          ◀ OPS
        </button>
        <div className="lesson__title">
          <span className="dim">
            {module.code} · L{lesson.id}
          </span>
          <strong>{lesson.title}</strong>
        </div>
        <label
          className={`chip ${exam ? 'on' : ''}`}
          title={lesson.exam ? 'This lesson is always an exam' : 'Exam mode locks replay and the reference chart'}
        >
          <input
            type="checkbox"
            checked={exam}
            disabled={!!lesson.exam}
            onChange={(e) => setExamToggle(e.target.checked)}
          />
          EXAM
        </label>
      </div>

      {progress?.completed && (
        <div className="cleared">
          <span className="good">✓ LESSON CLEARED</span>
          {nextLesson ? (
            <button type="button" className="chip on" onClick={() => onOpenLesson(nextLesson.id)}>
              NEXT: {nextLesson.title} ▶
            </button>
          ) : (
            <button type="button" className="chip" onClick={onBack}>
              ◀ OPS BOARD
            </button>
          )}
        </div>
      )}

      {mode === 'copy' && (
        <>
          <Briefing who={lesson.speaker} text={lesson.briefing} autoPlay={firstVisit} defaultOpen={firstVisit} />
          {lesson.newChars.length > 0 && (
            <div className="newchars">
              <span className="dim">NEW THIS LESSON</span>
              <RefChart chars={lesson.newChars} highlight={lesson.newChars} />
            </div>
          )}
        </>
      )}

      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'copy'} className={mode === 'copy' ? 'on' : ''} onClick={() => setMode('copy')}>
          COPY (LISTEN) {progress?.copyPassed ? '✓' : progress ? `${progress.copyBest}%` : ''}
        </button>
        <button type="button" role="tab" aria-selected={mode === 'send'} className={mode === 'send' ? 'on' : ''} onClick={() => setMode('send')}>
          SEND (KEY) {progress?.sendPassed ? '✓' : progress ? `${progress.sendBest}%` : ''}
        </button>
      </div>

      {mode === 'copy' ? (
        <CopyDrill key={`copy-${lesson.id}`} lesson={lesson} exam={exam} onSwitchToSend={() => setMode('send')} nav={nav} />
      ) : (
        <SendDrill key={`send-${lesson.id}`} lesson={lesson} exam={exam} onSwitchToCopy={() => setMode('copy')} nav={nav} />
      )}
    </div>
  );
}
