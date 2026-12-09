import { useEffect, useState, type ReactNode } from 'react';
import { audio } from '../audio/AudioEngine';
import { CHARACTERS, CHARACTER_IDS, KOKORO_VOICES } from '../data/characters';
import { ALL_LESSONS } from '../data/curriculum';
import { DEFAULT_SETTINGS, store, useAppState, type TtsEngine } from '../state/store';
import { tts, useTts } from '../tts/TtsManager';
import { farnsworthTiming } from '../morse/timing';

function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="field">
      <span>
        {props.label} <b>{props.value}{props.unit ?? ''}</b>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
    </label>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="drawer__section">
      <h4>{title}</h4>
      {children}
    </section>
  );
}

export function SettingsDrawer({ onClose }: { onClose: () => void }) {
  const s = useAppState((st) => st.settings);
  const history = useAppState((st) => st.history);
  const t = useTts();
  const [confirmReset, setConfirmReset] = useState(false);
  const up = store.updateSettings;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Settings" role="dialog" aria-modal="true">
        <header className="drawer__head">
          <strong>FIELD SETTINGS</strong>
          <button type="button" className="chip" onClick={onClose} autoFocus>
            ✕ DONE
          </button>
        </header>

        <Section title="DISPLAY">
          <div className="seg">
            <button type="button" className={s.theme === 'amber' ? 'on' : ''} onClick={() => up({ theme: 'amber' })}>
              AMBER / CHARCOAL
            </button>
            <button type="button" className={s.theme === 'red' ? 'on' : ''} onClick={() => up({ theme: 'red' })}>
              NIGHT-VISION RED
            </button>
          </div>
        </Section>

        <Section title="KEYER">
          <div className="seg">
            <button type="button" className={s.keyerMode === 'straight' ? 'on' : ''} onClick={() => up({ keyerMode: 'straight' })}>
              STRAIGHT KEY
            </button>
            <button type="button" className={s.keyerMode === 'iambic' ? 'on' : ''} onClick={() => up({ keyerMode: 'iambic' })}>
              IAMBIC PADDLES
            </button>
          </div>
          <div className="seg">
            <button type="button" className={!s.paddleSwap ? 'on' : ''} onClick={() => up({ paddleSwap: false })}>
              DIT L / DAH R
            </button>
            <button type="button" className={s.paddleSwap ? 'on' : ''} onClick={() => up({ paddleSwap: true })}>
              DAH L / DIT R
            </button>
          </div>
          <div className="seg">
            <button type="button" className={s.iambicMode === 'A' ? 'on' : ''} onClick={() => up({ iambicMode: 'A' })}>
              IAMBIC A
            </button>
            <button type="button" className={s.iambicMode === 'B' ? 'on' : ''} onClick={() => up({ iambicMode: 'B' })}>
              IAMBIC B
            </button>
          </div>
          <p className="hint">
            Mode A stops when both paddles are released. Mode B adds one extra opposite element after a squeeze release.
            Both modes keep element memory for fast rolls.
          </p>
          <Slider label="KEYER SPEED" value={s.keyerWpm} min={5} max={35} unit=" WPM" onChange={(v) => up({ keyerWpm: v })} />
          <Slider
            label="TIMING FORGIVENESS"
            value={s.tolerance}
            min={1}
            max={3}
            step={0.1}
            unit="×"
            onChange={(v) => up({ tolerance: v })}
          />
          <label className="check">
            <input type="checkbox" checked={s.adaptive} onChange={(e) => up({ adaptive: e.target.checked })} />
            Adaptive straight-key timing (learns your fist)
          </label>
        </Section>

        <Section title="SIDETONE">
          <Slider
            label="PITCH"
            value={s.toneHz}
            min={400}
            max={1000}
            step={10}
            unit=" Hz"
            onChange={(v) => {
              up({ toneHz: v });
              audio.setFrequency(v);
            }}
          />
          <Slider
            label="VOLUME"
            value={Math.round(s.sidetoneVolume * 100)}
            min={0}
            max={100}
            unit="%"
            onChange={(v) => up({ sidetoneVolume: v / 100 })}
          />
          <button type="button" className="chip" onClick={() => audio.playMorse('PARIS', farnsworthTiming(s.charWpm, s.charWpm))}>
            ♪ TEST TONE (PARIS)
          </button>
        </Section>

        <Section title="RECEIVE SPEED (KOCH / FARNSWORTH)">
          <Slider
            label="CHARACTER SPEED"
            value={s.charWpm}
            min={10}
            max={35}
            unit=" WPM"
            onChange={(v) => up({ charWpm: v, effWpm: Math.min(s.effWpm, v) })}
          />
          <Slider
            label="EFFECTIVE (FARNSWORTH)"
            value={s.effWpm}
            min={3}
            max={s.charWpm}
            unit=" WPM"
            onChange={(v) => up({ effWpm: v })}
          />
          <p className="hint">Characters play at full speed; extra space between them gives you time to think.</p>
        </Section>

        <Section title="VOICE COMMS">
          <label className="check">
            <input type="checkbox" checked={s.voiceMuted} onChange={(e) => up({ voiceMuted: e.target.checked })} />
            Mute character voices
          </label>
          <label className="field">
            <span>VOICE ENGINE</span>
            <select value={s.ttsEngine} onChange={(e) => up({ ttsEngine: e.target.value as TtsEngine })}>
              <option value="auto">AUTO (Kokoro when ready, else browser)</option>
              <option value="kokoro">KOKORO (download on demand)</option>
              <option value="browser">BROWSER speechSynthesis only</option>
            </select>
          </label>
          <div className="kokoro-status">
            Kokoro-82M:{' '}
            <b>
              {t.kokoro === 'loading' ? `downloading ${Math.round(t.progress * 100)}%` : t.kokoro.toUpperCase()}
            </b>
            {(t.kokoro === 'idle' || t.kokoro === 'error') && (
              <button
                type="button"
                className="chip"
                onClick={() => {
                  up({ autoLoadKokoro: true });
                  tts.loadKokoro();
                }}
              >
                ⤓ DOWNLOAD (~90 MB)
              </button>
            )}
            {t.error && <div className="hint err">{t.error}</div>}
          </div>
          <label className="check">
            <input type="checkbox" checked={s.autoLoadKokoro} onChange={(e) => up({ autoLoadKokoro: e.target.checked })} />
            Load Kokoro automatically at startup
          </label>

          {CHARACTER_IDS.map((id) => {
            const c = CHARACTERS[id];
            const v = s.voices[id];
            return (
              <div key={id} className="voice-row">
                <div>
                  <strong>{c.name}</strong> <span className="dim small">{c.station}</span>
                </div>
                <div className="voice-row__controls">
                  <select value={v.voice} onChange={(e) => store.setVoice(id, { voice: e.target.value })} aria-label={`${c.name} voice`}>
                    {KOKORO_VOICES.map((vid) => (
                      <option key={vid} value={vid}>
                        {vid}
                      </option>
                    ))}
                  </select>
                  <input
                    type="range"
                    min={0.6}
                    max={1.5}
                    step={0.05}
                    value={v.rate}
                    onChange={(e) => store.setVoice(id, { rate: Number(e.target.value) })}
                    aria-label={`${c.name} speech rate`}
                  />
                  <span className="mono small">{v.rate.toFixed(2)}×</span>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => void tts.speak(id, `${c.name}, ${c.role}. Radio check. How copy?`)}
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    className="chip"
                    title="Reset to default"
                    onClick={() => store.setVoice(id, { voice: c.defaultVoice, rate: c.defaultRate })}
                  >
                    ↺
                  </button>
                </div>
              </div>
            );
          })}
        </Section>

        <Section title="TRAINING RECORD">
          <label className="check">
            <input type="checkbox" checked={s.unlockAll} onChange={(e) => up({ unlockAll: e.target.checked })} />
            Instructor override: unlock all modules
          </label>
          <div className="history">
            {history.length === 0 && <div className="dim">No drills logged yet.</div>}
            {[...history]
              .reverse()
              .slice(0, 25)
              .map((h) => (
                <div key={h.ts + h.lessonId + h.mode} className="history__row">
                  <span className="dim">{new Date(h.ts).toLocaleString([], { hour12: false })}</span>
                  <span>
                    L{h.lessonId} {ALL_LESSONS.find((l) => l.id === h.lessonId)?.title ?? ''}
                  </span>
                  <span>{h.mode.toUpperCase()}</span>
                  <b className={h.accuracy >= 80 ? 'good' : 'bad'}>{h.accuracy}%</b>
                </div>
              ))}
          </div>
          {!confirmReset ? (
            <button type="button" className="danger" onClick={() => setConfirmReset(true)}>
              RESET PROGRESS
            </button>
          ) : (
            <div className="row">
              <button
                type="button"
                className="danger"
                onClick={() => {
                  store.resetProgress();
                  setConfirmReset(false);
                }}
              >
                CONFIRM WIPE
              </button>
              <button type="button" onClick={() => setConfirmReset(false)}>
                CANCEL
              </button>
            </div>
          )}
          <button type="button" className="chip" onClick={() => up({ ...DEFAULT_SETTINGS, voices: s.voices })}>
            RESTORE DEFAULT SETTINGS
          </button>
        </Section>
      </aside>
    </div>
  );
}
