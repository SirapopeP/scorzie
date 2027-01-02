import { CLAW_AUDIO_MUTE_KEY } from '@/lib/claw/lock-constants';

type OscType = OscillatorType;

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let musicTimer: number | null = null;
let moveOsc: OscillatorNode | null = null;
let moveGain: GainNode | null = null;
let muted = false;
let musicOn = false;

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioContext) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioContext = new Ctor();
    masterGain = audioContext.createGain();
    musicGain = audioContext.createGain();
    sfxGain = audioContext.createGain();
    musicGain.gain.value = 0.07;
    sfxGain.gain.value = 0.16;
    musicGain.connect(masterGain);
    sfxGain.connect(masterGain);
    masterGain.connect(audioContext.destination);
    applyMute();
  }
  return audioContext;
}

function applyMute() {
  if (!masterGain || !audioContext) return;
  masterGain.gain.setTargetAtTime(muted ? 0 : 1, audioContext.currentTime, 0.02);
}

export function readMutedPreference(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(CLAW_AUDIO_MUTE_KEY) === '1';
}

export function setClawMuted(next: boolean) {
  muted = next;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(CLAW_AUDIO_MUTE_KEY, next ? '1' : '0');
  }
  applyMute();
}

export async function unlockClawAudio(): Promise<void> {
  muted = readMutedPreference();
  const ctx = context();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
  applyMute();
}

function tone(options: {
  frequency: number;
  duration: number;
  type?: OscType;
  gain?: number;
  slideTo?: number;
  delay?: number;
}) {
  const ctx = context();
  if (!ctx || !sfxGain) return;
  const start = ctx.currentTime + (options.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = options.type ?? 'sine';
  osc.frequency.setValueAtTime(options.frequency, start);
  if (options.slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(options.slideTo, 40), start + options.duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(options.gain ?? 0.2, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + options.duration);
  osc.connect(gain);
  gain.connect(sfxGain);
  osc.start(start);
  osc.stop(start + options.duration + 0.02);
}

export function playDropSound() {
  tone({ frequency: 420, slideTo: 140, duration: 0.28, type: 'triangle', gain: 0.22 });
}

export function playGrabSound() {
  tone({ frequency: 180, duration: 0.08, type: 'square', gain: 0.12 });
  tone({ frequency: 140, duration: 0.1, type: 'square', gain: 0.1, delay: 0.07 });
}

export function playLiftSound() {
  tone({ frequency: 220, slideTo: 520, duration: 0.32, type: 'sine', gain: 0.16 });
}

export function playWinSound() {
  tone({ frequency: 523, duration: 0.12, type: 'triangle', gain: 0.18 });
  tone({ frequency: 659, duration: 0.12, type: 'triangle', gain: 0.18, delay: 0.12 });
  tone({ frequency: 784, duration: 0.22, type: 'triangle', gain: 0.2, delay: 0.24 });
}

export function playMissSound() {
  tone({ frequency: 330, slideTo: 160, duration: 0.28, type: 'sawtooth', gain: 0.1 });
}

export function setClawMoveSound(active: boolean) {
  const ctx = context();
  if (!ctx || !sfxGain) return;
  if (active) {
    if (moveOsc) return;
    moveOsc = ctx.createOscillator();
    moveGain = ctx.createGain();
    moveOsc.type = 'triangle';
    moveOsc.frequency.value = 92;
    moveGain.gain.value = 0.035;
    moveOsc.connect(moveGain);
    moveGain.connect(sfxGain);
    moveOsc.start();
    return;
  }
  if (moveOsc) {
    moveOsc.stop();
    moveOsc.disconnect();
    moveOsc = null;
  }
  if (moveGain) {
    moveGain.disconnect();
    moveGain = null;
  }
}

const MELODY = [392, 440, 494, 523, 494, 440, 392, 330];

function scheduleMusicBar() {
  const ctx = context();
  if (!ctx || !musicGain || !musicOn) return;
  const start = ctx.currentTime + 0.02;
  MELODY.forEach((frequency, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const t = start + index * 0.28;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(gain);
    gain.connect(musicGain!);
    osc.start(t);
    osc.stop(t + 0.26);
  });
}

export function startClawMusic() {
  musicOn = true;
  const ctx = context();
  if (!ctx) return;
  scheduleMusicBar();
  if (musicTimer != null) window.clearInterval(musicTimer);
  musicTimer = window.setInterval(scheduleMusicBar, MELODY.length * 280);
}

export function stopClawMusic() {
  musicOn = false;
  if (musicTimer != null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function stopAllClawAudio() {
  stopClawMusic();
  setClawMoveSound(false);
}
