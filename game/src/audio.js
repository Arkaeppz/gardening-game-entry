// Sound: tiny synthesized WebAudio blips — plant, water, harvest, shoo, coin, festival.
// No audio files, no network; the first user gesture unlocks the context.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function blip(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), audio.currentTime + dur);
    gain.gain.setValueAtTime(vol, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    plant() { blip(320, 0.12, 'triangle', 0.1, 120); },
    water() { blip(700, 0.25, 'sine', 0.07, -350); },
    harvest() { blip(520, 0.1, 'triangle', 0.11, 180); blip(780, 0.14, 'triangle', 0.09, 120); },
    coin() { blip(990, 0.12, 'sine', 0.09, 220); },
    shoo() { blip(240, 0.2, 'square', 0.06, 260); },
    craft() { blip(440, 0.12, 'triangle', 0.1, 220); blip(660, 0.16, 'triangle', 0.09, 0); },
    pest() { blip(180, 0.25, 'sawtooth', 0.05, -60); },
    festival() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'triangle', 0.11, 0), i * 130));
    },
  };
}
