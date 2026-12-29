// Tiny WebAudio synth: granite clacks, brush hiss, crowd swell. No assets.
let ctx = null;
let sweepNode = null;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  amp.gain.setValueAtTime(gain, ctx.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export function clack(impact) {
  const strength = Math.min(1, impact / 260);
  tone(1900 + strength * 900, 0.09, 'triangle', 0.05 + strength * 0.16, 700);
  tone(320, 0.07, 'sine', 0.04 + strength * 0.10, 140);
}

export function releaseWhoosh() {
  tone(240, 0.35, 'sine', 0.06, 90);
}

export function scoreChime(good) {
  const notes = good ? [523, 659, 784, 1047] : [392, 330, 262];
  notes.forEach((freq, i) => setTimeout(() => tone(freq, 0.32, 'triangle', 0.09), i * 110));
}

export function setSweeping(on) {
  if (!ctx) return;
  if (on && !sweepNode) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    const amp = ctx.createGain();
    amp.gain.value = 0.035;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start();
    sweepNode = { src, amp };
  } else if (!on && sweepNode) {
    sweepNode.amp.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
    const node = sweepNode;
    setTimeout(() => node.src.stop(), 120);
    sweepNode = null;
  }
}
