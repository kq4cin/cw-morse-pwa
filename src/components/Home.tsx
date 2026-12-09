import { CHARACTERS } from '../data/characters';
import { ALL_LESSONS, MODULES } from '../data/curriculum';
import { isLessonUnlocked, isModuleComplete, isModuleUnlocked, store, useAppState } from '../state/store';

interface Props {
  onOpenLesson: (id: string) => void;
  onPractice: () => void;
}

export function Home({ onOpenLesson, onPractice }: Props) {
  // Subscribe to the whole state object (stable reference between commits).
  const state = useAppState((s) => s);
  const done = ALL_LESSONS.filter((l) => state.progress[l.id]?.completed).length;
  const recent = state.history.slice(-20);
  const avg = recent.length ? Math.round(recent.reduce((a, h) => a + h.accuracy, 0) / recent.length) : null;

  return (
    <div className="home">
      <section className="panel hero">
        <div className="hero__title">OPERATION SILENT WATCH</div>
        <div className="hero__sub">BASE-01 · ECHO RIDGE · CW SIGNALS TRAINING</div>
        <div className="stats">
          <div>
            <b>
              {done}/{ALL_LESSONS.length}
            </b>
            <span>LESSONS</span>
          </div>
          <div>
            <b>{avg === null ? '—' : `${avg}%`}</b>
            <span>RECENT ACC</span>
          </div>
          <div>
            <b>{state.settings.keyerMode === 'straight' ? 'SK' : `IAM-${state.settings.iambicMode}`}</b>
            <span>KEYER</span>
          </div>
        </div>
        <button type="button" className="primary" onClick={onPractice}>
          FREE PRACTICE KEYER ▶
        </button>
      </section>

      {MODULES.map((m) => {
        const unlocked = isModuleUnlocked(state, m.id);
        const complete = isModuleComplete(state, m.id);
        const count = m.lessons.filter((l) => state.progress[l.id]?.completed).length;
        return (
          <section key={m.id} className={`module ${unlocked ? '' : 'module--locked'} ${complete ? 'module--done' : ''}`}>
            <header className="module__head">
              <span className="module__code">{m.code}</span>
              <span className="module__title">{m.title}</span>
              <span className="module__state">{complete ? '✓ CLEARED' : unlocked ? `${count}/${m.lessons.length}` : '🔒'}</span>
            </header>
            <p className="module__summary">
              {m.summary} <span className="dim">· {CHARACTERS[m.speaker].name}</span>
            </p>
            <div className="progressbar">
              <span style={{ width: `${(count / m.lessons.length) * 100}%` }} />
            </div>
            {unlocked && (
              <ul className="lessons">
                {m.lessons.map((l, i) => {
                  const p = state.progress[l.id];
                  const open = isLessonUnlocked(state, m.id, i);
                  return (
                    <li key={l.id}>
                      <button type="button" disabled={!open} onClick={() => onOpenLesson(l.id)}>
                        <span className="lessons__id">{l.id}</span>
                        <span className="lessons__title">
                          {l.title}
                          {l.newChars.length > 0 && <em> {l.newChars.map((c) => c.replace(/[<>]/g, '')).join(' ')}</em>}
                        </span>
                        <span className="lessons__marks">
                          {!open ? '🔒' : (
                            <>
                              <i className={p?.copyPassed ? 'ok' : ''}>C</i>
                              <i className={p?.sendPassed ? 'ok' : ''}>S</i>
                            </>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      {!state.settings.unlockAll && (
        <p className="dim center small">
          Modules unlock in order. Pass COPY and SEND at 80%+ to clear a lesson.{' '}
          <button type="button" className="linklike" onClick={() => store.updateSettings({ unlockAll: true })}>
            Instructor override
          </button>
        </p>
      )}
    </div>
  );
}
