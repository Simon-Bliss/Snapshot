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
  detune = 0,
  decayExp = 4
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

function playNoise(duration: number, gainVal: number, bandFreq = 1000) {
  try {
    const ctx = getCtx();
    const bufLen = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = bandFreq;
    filter.Q.value = 0.5;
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
    playTone(320, "sawtooth", 0.12, 0.25);
    playTone(180, "square", 0.08, 0.15, -200);
    playNoise(0.06, 0.08, 3000);
  },

  recall() {
    const ctx = getCtx();
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(600, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.25);
    } catch {
    }
  },

  eliminate() {
    playTone(100, "sawtooth", 0.3, 0.35);
    playTone(60, "square", 0.4, 0.25, -100);
    playNoise(0.2, 0.3, 200);
    setTimeout(() => playTone(440, "sine", 0.15, 0.12), 100);
  },

  wallHit() {
    playNoise(0.08, 0.12, 1500);
    playTone(200, "square", 0.06, 0.1, 300);
  },

  roundWin() {
    [0, 100, 200].forEach((delay) => {
      setTimeout(() => playTone(660 + delay * 2, "sine", 0.3, 0.2), delay);
    });
  },

  roundLose() {
    [0, 150, 300].forEach((delay, i) => {
      setTimeout(() => playTone(300 - i * 60, "square", 0.3, 0.15), delay);
    });
  },
};
