let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

/**
 * Plays a gentle 3-note ascending chime (C5 -> E5 -> G5) using the Web Audio API.
 * Works 100% offline with zero external audio files.
 */
export async function playReminderChime(): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99]; // C5, E5, G5

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + idx * 0.16;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + 0.6);
  });
}

export async function triggerReminderAlert(options: {
  title: string;
  body: string;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  notificationsEnabled: boolean;
}): Promise<void> {
  if (options.soundEnabled) {
    await playReminderChime();
  }

  if (
    options.vibrationEnabled &&
    typeof navigator !== 'undefined' &&
    'vibrate' in navigator
  ) {
    try {
      navigator.vibrate([180, 90, 180]);
    } catch {
      // Ignore if vibration blocked
    }
  }

  if (
    options.notificationsEnabled &&
    typeof Notification !== 'undefined' &&
    Notification.permission === 'granted'
  ) {
    try {
      new Notification(options.title, {
        body: options.body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
      });
    } catch {
      // Some Android browsers require ServiceWorkerRegistration.showNotification
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.showNotification(options.title, {
          body: options.body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
        });
      }
    }
  }
}
