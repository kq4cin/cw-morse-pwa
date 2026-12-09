import { useEffect, useState } from 'react';
import { CHARACTERS, type CharacterId } from '../data/characters';
import { tts, useTts } from '../tts/TtsManager';

interface Props {
  who: CharacterId;
  text: string;
  autoPlay?: boolean;
  title?: string;
  defaultOpen?: boolean;
}

export function Briefing({ who, text, autoPlay, title, defaultOpen = true }: Props) {
  const c = CHARACTERS[who];
  const [open, setOpen] = useState(defaultOpen);
  const { speaking } = useTts();
  const isSpeaking = speaking === who;

  useEffect(() => {
    if (autoPlay) void tts.speak(who, text);
    return () => tts.stop();
  }, [autoPlay, who, text]);

  return (
    <article className={`briefing briefing--${who}`}>
      <header className="briefing__head">
        <div className={`avatar ${isSpeaking ? 'avatar--talking' : ''}`} aria-hidden="true">
          {c.callsign}
        </div>
        <button
          type="button"
          className="briefing__who"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? 'Collapse briefing' : 'Read briefing'}
        >
          <strong>{c.name}</strong>
          <span>
            {c.role} · {c.station}
            {open ? '' : ' · ▾ read'}
          </span>
        </button>
        <button
          type="button"
          className="chip"
          onClick={() => (isSpeaking ? tts.stop() : void tts.speak(who, text))}
          aria-label={isSpeaking ? 'Stop briefing' : 'Play briefing'}
        >
          {isSpeaking ? '■ STOP' : '▶ BRIEF'}
        </button>
      </header>
      {open && (
        <>
          {title && <h3 className="briefing__title">{title}</h3>}
          <p className="briefing__text">{text}</p>
        </>
      )}
    </article>
  );
}
