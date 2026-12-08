// Pure WebAudio synthesis — zero external audio assets or network fetches.
// Unlocked on first keyboard or pointer gesture; silent during headless screenshot staging.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.52;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone({ frequency, endFrequency, duration, type = 'sine', gain = 0.2, attack = 0.008, when = 0, tremolo = 0 }) {
    if (!ensure() || muted) return;
    try {
      const start = context.currentTime + when;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(1, frequency), start);
      if (endFrequency !== undefined) {
        oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
      }
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(gain, start + attack);
      envelope.gain.exponentialRampToValueAtTime(0.0008, start + duration);

      if (tremolo > 0) {
        const lfo = context.createOscillator();
        const lfoGain = context.createGain();
        lfo.frequency.setValueAtTime(tremolo, start);
        lfoGain.gain.setValueAtTime(gain * 0.35, start);
        lfo.connect(lfoGain);
        lfoGain.connect(envelope.gain);
        lfo.start(start);
        lfo.stop(start + duration + 0.04);
      }

      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.05);
    } catch {
      // Audio failure must never interrupt play.
    }
  }

  function noise({ duration, gain, filterFrequency, endFilterFrequency, q = 0.9, filterType = 'bandpass', attack = 0.02, when = 0 }) {
    if (!ensure() || muted) return;
    try {
      const start = context.currentTime + when;
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFrequency, start);
      if (endFilterFrequency !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFilterFrequency), start + duration);
      }
      filter.Q.value = q;
      const envelope = context.createGain();
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(gain, start + attack);
      envelope.gain.exponentialRampToValueAtTime(0.0008, start + duration);
      source.connect(filter);
      filter.connect(envelope);
      envelope.connect(master);
      source.start(start);
      source.stop(start + duration + 0.05);
    } catch {
      // Audio failure must never interrupt play.
    }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** Leather ball impact: crisp snap + low punch, plus air whoosh on full-power strikes. */
    kick(hard, power = 0.6) {
      const punch = hard ? 0.85 + power * 0.2 : 0.52;
      tone({ frequency: hard ? 195 : 150, endFrequency: 54, duration: hard ? 0.14 : 0.11, type: 'sine', gain: punch, attack: 0.004 });
      tone({ frequency: hard ? 340 : 250, endFrequency: 90, duration: 0.05, type: 'triangle', gain: punch * 0.35, attack: 0.003 });
      noise({ duration: hard ? 0.07 : 0.045, gain: hard ? 0.3 : 0.18, filterFrequency: hard ? 1250 : 880, attack: 0.003 });
      if (hard && power > 0.55) {
        noise({ duration: 0.18, gain: 0.16 * power, filterFrequency: 1800, endFilterFrequency: 520, q: 1.4, attack: 0.02, when: 0.02 });
      }
    },
    /** Turf slide / shoulder challenge swoosh. */
    tackle() {
      noise({ duration: 0.15, gain: 0.24, filterFrequency: 720, endFilterFrequency: 280, q: 0.8, attack: 0.01 });
      tone({ frequency: 120, endFrequency: 52, duration: 0.09, type: 'sine', gain: 0.38, attack: 0.005 });
    },
    /** Keeper glove parry + brief stadium reaction swell. */
    save() {
      tone({ frequency: 230, endFrequency: 85, duration: 0.1, type: 'triangle', gain: 0.5, attack: 0.004 });
      noise({ duration: 0.08, gain: 0.32, filterFrequency: 1350, q: 1.2, attack: 0.004 });
      noise({ duration: 0.65, gain: 0.18, filterFrequency: 780, endFilterFrequency: 520, attack: 0.08, when: 0.05 });
    },
    /** Referee pea-whistle with realistic 30 Hz trill modulation. */
    whistle(blasts) {
      for (let index = 0; index < blasts; index += 1) {
        const dur = blasts === 3 && index === 2 ? 0.48 : 0.26;
        const offset = index * 0.34;
        tone({ frequency: 2680, endFrequency: 2590, duration: dur, type: 'sine', gain: 0.22, attack: 0.012, when: offset, tremolo: 32 });
        tone({ frequency: 2830, endFrequency: 2740, duration: dur, type: 'triangle', gain: 0.12, attack: 0.012, when: offset, tremolo: 32 });
        noise({ duration: dur * 0.85, gain: 0.05, filterFrequency: 3200, q: 2.2, attack: 0.015, when: offset });
      }
    },
    /** Stadium eruption when the ball ripples the net: multi-band crowd roar + harbour horn chord. */
    cheer() {
      noise({ duration: 2.1, gain: 0.46, filterFrequency: 620, endFilterFrequency: 880, q: 0.65, attack: 0.08 });
      noise({ duration: 1.7, gain: 0.3, filterFrequency: 1450, endFilterFrequency: 1100, q: 0.85, attack: 0.12, when: 0.06 });
      noise({ duration: 1.2, gain: 0.16, filterFrequency: 2600, q: 1.1, attack: 0.15, when: 0.1 });
      tone({ frequency: 220, endFrequency: 222, duration: 0.9, type: 'sawtooth', gain: 0.06, attack: 0.12, when: 0.08 });
      tone({ frequency: 330, endFrequency: 332, duration: 0.95, type: 'triangle', gain: 0.07, attack: 0.14, when: 0.12 });
    },
    /** Crowd gasp on woodwork strikes. */
    gasp() {
      noise({ duration: 0.75, gain: 0.2, filterFrequency: 950, endFilterFrequency: 520, q: 1.0, attack: 0.07, when: 0.04 });
    },
    /** Crisp menu / player-switch confirmation click. */
    click() {
      tone({ frequency: 740, endFrequency: 920, duration: 0.055, type: 'triangle', gain: 0.18, attack: 0.004 });
    },
    /** Tubular steel ring when a shot clangs off the post or crossbar. */
    post() {
      tone({ frequency: 1240, endFrequency: 1190, duration: 0.36, type: 'triangle', gain: 0.34, attack: 0.003 });
      tone({ frequency: 1860, endFrequency: 1810, duration: 0.24, type: 'sine', gain: 0.18, attack: 0.003 });
      tone({ frequency: 620, endFrequency: 580, duration: 0.2, type: 'sine', gain: 0.22, attack: 0.004 });
    },
  };
}
