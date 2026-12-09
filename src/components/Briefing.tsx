import { useEffect } from 'react';
import { CHARACTERS, type CharacterId } from '../data/characters';
import { tts, useTts } from '../tts/TtsManager';

interface Props {
  who: CharacterId;
  text: string;
  autoPlay?: boolean;
  title?: string;
}

export function Briefing({ who, text, autoPlay, title }: Props) {
  const c = CHARACTERS[who];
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
        <div className="briefing__who">
          <strong>{c.name}</strong>
          <span>
            {c.role} · {c.station}
          </span>
        </div>
        <button
          type="button"
          className="chip"
          onClick={() => (isSpeaking ? tts.stop() : void tts.speak(who, text))}
          aria-label={isSpeaking ? 'Stop briefing' : 'Play briefing'}
        >
          {isSpeaking ? '■ STOP' : '▶ BRIEF'}
        </button>
      </header>
      {title && <h3 className="briefing__title">{title}</h3>}
      <p className="briefing__text">{text}</p>
    </article>
  );
}
