export const NOTIFICATION_SOUND_SRC = '/notification_sound.mp3';
export const NOTIFICATION_SOUND_STORAGE_KEY = 'briefresolve_notification_sound_enabled';

const playedEventIds = new Set<string>();
let sharedAudio: HTMLAudioElement | null = null;
let lastPlayedAt = 0;
let unlocked = false;

export function isNotificationSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_SOUND_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setNotificationSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIFICATION_SOUND_STORAGE_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent('br-sound-pref-changed', { detail: enabled }));
  } catch {
    // Ignore storage quota errors
  }
}

function ensureAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedAudio) {
    sharedAudio = new Audio(NOTIFICATION_SOUND_SRC);
    sharedAudio.preload = 'auto';
    sharedAudio.volume = 0.65;
  }
  return sharedAudio;
}

/**
 * Unlocks audio playback on first user gesture so browser autoplay policies
 * allow subsequent Realtime notification chimes cleanly.
 */
export function registerNotificationAudioUnlock(): () => void {
  if (typeof window === 'undefined') return () => {};

  const unlock = () => {
    if (unlocked) return;
    const audio = ensureAudio();
    if (!audio) return;
    unlocked = true;
    // Prime quietly without disturbing the user
    const prevVol = audio.volume;
    audio.volume = 0;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.volume = prevVol;
      }).catch(() => {
        unlocked = false;
        audio.volume = prevVol;
      });
    } else {
      audio.volume = prevVol;
    }
  };

  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true, passive: true });

  return () => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
}

/**
 * Plays `/notification_sound.mp3` once per unique `eventKey`.
 * - Deduplicates repeated events.
 * - Prevents overlapping chimes (450ms cooldown).
 * - Fails silently if browser blocks autoplay.
 */
export function playNotificationSound(eventKey: string): void {
  if (typeof window === 'undefined') return;
  if (!isNotificationSoundEnabled()) return;
  if (!eventKey || playedEventIds.has(eventKey)) return;

  const now = Date.now();
  if (now - lastPlayedAt < 450) {
    playedEventIds.add(eventKey);
    return;
  }

  playedEventIds.add(eventKey);
  if (playedEventIds.size > 300) {
    const first = playedEventIds.values().next().value;
    if (first) playedEventIds.delete(first);
  }

  const audio = ensureAudio();
  if (!audio) return;

  try {
    lastPlayedAt = now;
    audio.pause();
    audio.currentTime = 0;
    const result = audio.play();
    if (result && typeof result.catch === 'function') {
      result.catch(() => {
        // Browser autoplay blocked — notification toast still renders normally
      });
    }
  } catch {
    // Non-fatal
  }
}

export function isNotificationAllowedForRole(
  role: 'client' | 'developer',
  notificationType: string | null | undefined
): boolean {
  if (role === 'client') {
    return notificationType === 'new_message' || notificationType === 'kickoff_blocker';
  }
  return (
    notificationType === 'new_message' ||
    notificationType === 'project_request' ||
    notificationType === 'kickoff_resolved'
  );
}
