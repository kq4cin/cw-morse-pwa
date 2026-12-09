import { useState } from 'react';
import { MODULES, type Lesson, type Module } from '../data/curriculum';
import type { DrillMode } from '../state/store';
import { useAppState } from '../state/store';
import { Briefing } from './Briefing';
import { CopyDrill } from './CopyDrill';
import { RefChart } from './RefChart';
import { SendDrill } from './SendDrill';

interface Props {
  module: Module;
  lesson: Lesson;
  onBack: () => void;
  onOpenLesson: (id: string) => void;
}

export function LessonView({ module, lesson, onBack, onOpenLesson }: Props) {
  const progress = useAppState((s) => s.progress[lesson.id]);
  const [mode, setMode] = useState<DrillMode>('copy');
  const [examToggle, setExamToggle] = useState(false);
  const exam = !!lesson.exam || examToggle;

  const all = MODULES.flatMap((m) => m.lessons);
  const nextLesson = all[all.findIndex((l) => l.id === lesson.id) + 1];

  return (
    <div className="lesson">
      <div className="lesson__nav">
        <button type="button" className="chip" onClick={onBack}>
          ◀ OPS
        </button>
        <div className="lesson__title">
          <span className="dim">
            {module.code} · L{lesson.id}
          </span>
          <strong>{lesson.title}</strong>
        </div>
        <label className={`chip ${exam ? 'on' : ''}`} title="Exam mode locks replay and the reference chart">
          <input
            type="checkbox"
            checked={exam}
            disabled={!!lesson.exam}
            onChange={(e) => setExamToggle(e.target.checked)}
          />
          EXAM
        </label>
      </div>

      {mode === 'copy' && (
        <>
          <Briefing who={lesson.speaker} text={lesson.briefing} autoPlay />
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
        <CopyDrill key={`copy-${lesson.id}`} lesson={lesson} exam={exam} onSwitchToSend={() => setMode('send')} />
      ) : (
        <SendDrill key={`send-${lesson.id}`} lesson={lesson} exam={exam} onSwitchToCopy={() => setMode('copy')} />
      )}

      {progress?.completed && nextLesson && mode === 'copy' && (
        <button type="button" className="primary next-lesson" onClick={() => onOpenLesson(nextLesson.id)}>
          LESSON COMPLETE · NEXT: {nextLesson.title} ▶
        </button>
      )}
    </div>
  );
}
