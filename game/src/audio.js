// Crash Yard — tiny sound effects with the Web Audio API. No audio files:
// short oscillator blips for firing, booms and scoring. Audio starts only
// after the player's first gesture, as browsers require.

let ctx = null;

function audio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip(freq, dur, type, vol, slideTo) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export function playEvent(type) {
  if (type === 'fire') blip(220, 0.25, 'square', 0.12, 60);
  else if (type === 'boom') blip(90, 0.5, 'sawtooth', 0.2, 30);
  else if (type === 'score') {
    blip(660, 0.12, 'sine', 0.15);
    setTimeout(() => blip(880, 0.18, 'sine', 0.15), 90);
  }
}

export function unlockAudio() {
  audio();
}
