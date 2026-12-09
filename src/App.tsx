import { useEffect, useState } from 'react';
import { audio } from './audio/AudioEngine';
import { Home } from './components/Home';
import { LessonView } from './components/LessonView';
import { Practice } from './components/Practice';
import { SettingsDrawer } from './components/SettingsDrawer';
import { VoiceBadge } from './components/VoiceBadge';
import { findLesson } from './data/curriculum';
import { isLessonIdUnlocked, store, useAppState } from './state/store';
import { tts } from './tts/TtsManager';

type View = { name: 'home' } | { name: 'lesson'; id: string } | { name: 'practice' };

function parseHash(hash: string): View {
  const [route, id] = hash.replace(/^#\/?/, '').split('/');
  if (route === 'practice') return { name: 'practice' };
  if (route === 'lesson' && id && findLesson(id) && isLessonIdUnlocked(store.get(), id)) return { name: 'lesson', id };
  return { name: 'home' };
}

const viewHash = (v: View) => (v.name === 'lesson' ? `#/lesson/${v.id}` : v.name === 'practice' ? '#/practice' : '#/');

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const settings = useAppState((s) => s.settings);
  const [view, setViewState] = useState<View>(() => parseHash(location.hash));
  const [drawer, setDrawer] = useState(false);
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [online, setOnline] = useState(navigator.onLine);

  // Views live in the URL hash so the phone's back button/gesture moves between screens instead
  // of leaving the app. History stays shallow: home ← one screen (← settings drawer). Hopping
  // lesson to lesson replaces the entry so a single "back" always returns to the ops board.
  const setView = (v: View) => {
    const hash = viewHash(v);
    if (hash === location.hash) return;
    if (v.name === 'home') {
      if (history.state?.screen) history.back();
      else {
        history.replaceState(null, '', hash);
        setViewState(v);
      }
      return;
    }
    if (view.name === 'home') history.pushState({ screen: true }, '', hash);
    else history.replaceState(history.state, '', hash);
    setViewState(v);
  };
  const openDrawer = () => {
    history.pushState({ ...history.state, drawer: true }, '', location.hash || '#/');
    setDrawer(true);
  };
  const closeDrawer = () => {
    if (history.state?.drawer) history.back();
    else setDrawer(false);
  };

  useEffect(() => {
    const v = parseHash(location.hash);
    if (viewHash(v) !== location.hash) history.replaceState(history.state, '', viewHash(v));
    const onPop = () => {
      setDrawer(!!history.state?.drawer);
      setViewState(parseHash(location.hash));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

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
  }, [view.name, view.name === 'lesson' ? view.id : null]);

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
          <button type="button" className="icon" aria-label="Settings" onClick={openDrawer}>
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
          <Home
            onOpenLesson={(id) => setView({ name: 'lesson', id })}
            onPractice={() => setView({ name: 'practice' })}
            onOpenSettings={openDrawer}
          />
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

      {drawer && <SettingsDrawer onClose={closeDrawer} />}
    </div>
  );
}
