import { useEffect, useState } from 'react';
import { audio } from './audio/AudioEngine';
import { Home } from './components/Home';
import { LessonView } from './components/LessonView';
import { Practice } from './components/Practice';
import { SettingsDrawer } from './components/SettingsDrawer';
import { VoiceBadge } from './components/VoiceBadge';
import { findLesson } from './data/curriculum';
import { store, useAppState } from './state/store';
import { tts } from './tts/TtsManager';

type View = { name: 'home' } | { name: 'lesson'; id: string } | { name: 'practice' };

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const settings = useAppState((s) => s.settings);
  const [view, setView] = useState<View>({ name: 'home' });
  const [drawer, setDrawer] = useState(false);
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', settings.theme === 'red' ? '#000000' : '#16130f');
  }, [settings.theme]);

  useEffect(() => {
    audio.setFrequency(settings.toneHz);
    audio.setSidetoneVolume(settings.sidetoneVolume);
    audio.setVoiceMuted(settings.voiceMuted);
    if (settings.voiceMuted) tts.stop();
  }, [settings.toneHz, settings.sidetoneVolume, settings.voiceMuted]);

  // Unlock the AudioContext on the very first user gesture (required on iOS/Android).
  useEffect(() => {
    const unlock = () => {
      void audio.unlock().then(() => {
        if (audio.isUnlocked) {
          window.removeEventListener('pointerdown', unlock, true);
          window.removeEventListener('keydown', unlock, true);
          window.removeEventListener('touchend', unlock, true);
        }
      });
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('touchend', unlock, true);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('touchend', unlock, true);
    };
  }, []);

  useEffect(() => {
    const s = store.get().settings;
    if (s.ttsEngine !== 'browser' && (s.autoLoadKokoro || tts.previouslyCached)) tts.loadKokoro();
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  const found = view.name === 'lesson' ? findLesson(view.id) : null;

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => setView({ name: 'home' })}>
          <span className="brand__led" data-online={online} />
          SILENT WATCH <small>BASE-01</small>
        </button>
        <div className="topbar__tools">
          <VoiceBadge />
          <button
            type="button"
            className="icon"
            aria-label={settings.voiceMuted ? 'Unmute voices' : 'Mute voices'}
            onClick={() => store.updateSettings({ voiceMuted: !settings.voiceMuted })}
          >
            {settings.voiceMuted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            className="icon"
            aria-label="Toggle night-vision red"
            onClick={() => store.updateSettings({ theme: settings.theme === 'red' ? 'amber' : 'red' })}
          >
            {settings.theme === 'red' ? 'NV' : '◐'}
          </button>
          <button type="button" className="icon" aria-label="Settings" onClick={() => setDrawer(true)}>
            ☰
          </button>
        </div>
      </header>

      {installEvt && (
        <div className="install">
          Install BASE-01 for offline field use.
          <button
            type="button"
            className="chip"
            onClick={async () => {
              await installEvt.prompt();
              setInstallEvt(null);
            }}
          >
            INSTALL
          </button>
          <button type="button" className="chip" onClick={() => setInstallEvt(null)}>
            ✕
          </button>
        </div>
      )}

      <main className="main">
        {view.name === 'home' && (
          <Home onOpenLesson={(id) => setView({ name: 'lesson', id })} onPractice={() => setView({ name: 'practice' })} />
        )}
        {view.name === 'practice' && <Practice onBack={() => setView({ name: 'home' })} />}
        {found && (
          <LessonView
            key={found.lesson.id}
            module={found.module}
            lesson={found.lesson}
            onBack={() => setView({ name: 'home' })}
            onOpenLesson={(id) => setView({ name: 'lesson', id })}
          />
        )}
      </main>

      {drawer && <SettingsDrawer onClose={() => setDrawer(false)} />}
    </div>
  );
}
