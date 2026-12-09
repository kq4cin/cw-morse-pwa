import { store, useAppState } from '../state/store';
import { tts, useTts } from '../tts/TtsManager';

export function VoiceBadge() {
  const t = useTts();
  const engine = useAppState((s) => s.settings.ttsEngine);
  let label: string;
  let cls = '';
  let action: (() => void) | undefined;
  let title: string;

  if (engine === 'browser') {
    label = 'VOX: BROWSER';
    title = 'Using browser speech synthesis (change in settings)';
  } else if (t.kokoro === 'ready') {
    label = 'VOX: KOKORO ●';
    cls = 'badge--ok';
    title = 'Kokoro neural voices ready (offline)';
  } else if (t.kokoro === 'loading') {
    label = `VOX: DL ${Math.round(t.progress * 100)}%`;
    cls = 'badge--busy';
    title = 'Downloading Kokoro voice model (~90 MB, cached for offline use). Browser voice is used meanwhile.';
  } else if (t.kokoro === 'error') {
    label = 'VOX: ERR ↻';
    cls = 'badge--err';
    title = `Kokoro failed: ${t.error ?? 'unknown'} — tap to retry. Browser voice in use.`;
    action = () => tts.loadKokoro();
  } else if (t.kokoro === 'unsupported') {
    label = 'VOX: BROWSER';
    title = 'Kokoro not supported on this device; using browser speech';
  } else {
    label = 'VOX: ⤓ KOKORO';
    title = 'Tap to download Kokoro neural voices (~90 MB). Browser voice is used until ready.';
    action = () => {
      store.updateSettings({ autoLoadKokoro: true });
      tts.loadKokoro();
    };
  }

  return (
    <button type="button" className={`badge ${cls}`} title={title} onClick={action} disabled={!action}>
      {label}
    </button>
  );
}
