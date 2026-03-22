let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext();
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  type: OscillatorType,
  duration: number,
  gainVal: number,
  detune = 0
) {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (detune) osc.detune.setValueAtTime(detune, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch {
  }
}

function playToneGlide(
  freqStart: number,
  freqEnd: number,
  type: OscillatorType,
  duration: number,
  gainVal: number
) {
  try {
    const ctx = getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(freqEnd, ctx.currentTime + duration);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  } catch {
  }
}

function playNoise(duration: number, gainVal: number, bandFreq = 1000, q = 0.5) {
  try {
    const ctx = getCtx();
    const bufLen = Math.ceil(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = bandFreq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(ctx.currentTime);
  } catch {
  }
}

export const audio = {
  shoot() {
    playTone(320, "sawtooth", 0.12, 0.22);
    playTone(180, "square", 0.08, 0.12, -200);
    playNoise(0.06, 0.08, 3000);
  },

  recall() {
    // Sharp upward whoosh — feels fast and dangerous
    playToneGlide(180, 900, "sawtooth", 0.18, 0.3);
    playToneGlide(120, 600, "square", 0.14, 0.18);
    playNoise(0.1, 0.15, 4000, 1.5);
    // Impact punch at peak
    setTimeout(() => {
      playTone(440, "sine", 0.08, 0.12);
    }, 100);
  },

  eliminate() {
    // Layer 1: deep thump
    playTone(60, "sine", 0.35, 0.45);
    // Layer 2: mid crunch
    playTone(120, "sawtooth", 0.25, 0.3);
    // Layer 3: noise burst
    playNoise(0.18, 0.35, 300, 0.8);
    // Layer 4: high crack
    playNoise(0.08, 0.2, 6000, 2.0);
    // Pitch drop for weight
    playToneGlide(280, 60, "square", 0.3, 0.2);
    // Musical note for satisfaction
    setTimeout(() => playTone(880, "sine", 0.12, 0.08), 60);
    setTimeout(() => playTone(440, "sine", 0.18, 0.1), 100);
  },

  wallHit() {
    playNoise(0.08, 0.12, 1500);
    playTone(200, "square", 0.06, 0.1, 300);
  },

  roundWin() {
    [0, 100, 200].forEach((delay, i) => {
      setTimeout(() => playTone(660 + i * 110, "sine", 0.3, 0.18), delay);
    });
  },

  roundLose() {
    [0, 150, 300].forEach((delay, i) => {
      setTimeout(() => playTone(300 - i * 60, "square", 0.3, 0.13), delay);
    });
  },
};
