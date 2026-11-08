// Synthesizes punchy, deterministic 16-bit PCM WAV audio:
// 1. Kick thump (sub-bass sine drop)
// 2. Whoosh riser (filtered noise sweep)
// 3. UI pop / tick (snappy ping)
// 4. Cyberpunk / synthwave backing loop (120 BPM driving pulse + arpeggiated bassline)

const fs = require("fs");
const path = require("path");

const SAMPLE_RATE = 44100;

function createWavBuffer(samples) {
  const byteRate = SAMPLE_RATE * 2;
  const blockAlign = 2;
  const dataSize = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF chunk
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);

  // fmt subchunk
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // subchunk1size (16 for PCM)
  buffer.writeUInt16LE(1, 20); // audio format (1 = PCM)
  buffer.writeUInt16LE(1, 22); // num channels (1 = mono)
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34); // bits per sample

  // data subchunk
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    const val = s < 0 ? s * 0x8000 : s * 0x7FFF;
    buffer.writeInt16LE(Math.round(val), 44 + i * 2);
  }

  return buffer;
}

const sfxDir = path.join(__dirname, "..", "public", "sfx");
if (!fs.existsSync(sfxDir)) {
  fs.mkdirSync(sfxDir, { recursive: true });
}

// 1. KICK (Sub-bass drop)
const kickLen = Math.floor(SAMPLE_RATE * 0.45);
const kickSamples = new Float32Array(kickLen);
for (let i = 0; i < kickLen; i++) {
  const t = i / SAMPLE_RATE;
  const freq = 140 * Math.exp(-t * 22) + 40;
  const env = Math.exp(-t * 9);
  kickSamples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.95;
}
fs.writeFileSync(path.join(sfxDir, "kick.wav"), createWavBuffer(kickSamples));

// 2. WHOOSH (Noise sweep + lowpass rise)
const whooshLen = Math.floor(SAMPLE_RATE * 0.6);
const whooshSamples = new Float32Array(whooshLen);
let prev = 0;
for (let i = 0; i < whooshLen; i++) {
  const t = i / SAMPLE_RATE;
  const progress = t / 0.6;
  const white = Math.random() * 2 - 1;
  const alpha = 0.05 + progress * 0.45;
  prev = prev + alpha * (white - prev);
  const env = Math.sin(Math.PI * progress);
  whooshSamples[i] = prev * env * 0.8;
}
fs.writeFileSync(path.join(sfxDir, "whoosh.wav"), createWavBuffer(whooshSamples));

// 3. UI POP / PING
const popLen = Math.floor(SAMPLE_RATE * 0.2);
const popSamples = new Float32Array(popLen);
for (let i = 0; i < popLen; i++) {
  const t = i / SAMPLE_RATE;
  const freq = 880 + 440 * Math.exp(-t * 40);
  const env = Math.exp(-t * 25);
  popSamples[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.5;
}
fs.writeFileSync(path.join(sfxDir, "pop.wav"), createWavBuffer(popSamples));

// 4. MUSIC SOUNDTRACK — Driving 120 BPM Cyberpunk Track (20 seconds)
const durationSec = 20.0;
const totalSamples = Math.floor(SAMPLE_RATE * durationSec);
const musicSamples = new Float32Array(totalSamples);
const bpm = 120;
const beatSec = 60 / bpm; // 0.5 sec per beat
const eighthSec = beatSec / 2; // 0.25 sec

// Bass frequencies (Fm -> Db -> Ab -> Eb)
const chordProg = [
  43.65, 43.65, 43.65, 43.65, // F1
  34.65, 34.65, 34.65, 34.65, // Db1
  51.91, 51.91, 51.91, 51.91, // Ab1
  38.89, 38.89, 38.89, 38.89, // Eb1
];

// Arp lead notes
const arpNotes = [174.61, 220.0, 261.63, 349.23, 440.0, 523.25, 440.0, 349.23];

for (let i = 0; i < totalSamples; i++) {
  const t = i / SAMPLE_RATE;
  const beatIndex = Math.floor(t / beatSec);
  const beatTime = t % beatSec;
  const barIndex = Math.floor(beatIndex / 4) % chordProg.length;
  const eighthIndex = Math.floor(t / eighthSec);
  const eighthTime = t % eighthSec;

  // 1. Kick on every beat
  const kickEnv = Math.exp(-beatTime * 14);
  const kickFreq = 120 * Math.exp(-beatTime * 25) + 45;
  const kick = Math.sin(2 * Math.PI * kickFreq * beatTime) * kickEnv * 0.7;

  // 2. Offbeat Hi-Hat
  let hihat = 0;
  if (t % beatSec > beatSec * 0.45 && t % beatSec < beatSec * 0.75) {
    const hatTime = (t % beatSec) - beatSec * 0.5;
    if (hatTime > 0) {
      const hatEnv = Math.exp(-hatTime * 35);
      hihat = (Math.random() * 2 - 1) * hatEnv * 0.25;
    }
  }

  // 3. Sawtooth-like driving bassline (arpeggiated 16th rhythm)
  const rootFreq = chordProg[barIndex];
  const bassEnv = Math.exp(-eighthTime * 6);
  const bassPhase = (t * rootFreq) % 1;
  const bassSaw = (bassPhase * 2 - 1) * 0.4;
  const bassSub = Math.sin(2 * Math.PI * rootFreq * t) * 0.4;
  const bass = (bassSaw + bassSub) * bassEnv * 0.5;

  // 4. Shimmering Arp synth
  const arpNote = arpNotes[eighthIndex % arpNotes.length];
  const arpEnv = Math.exp(-eighthTime * 8);
  const arpPhase = (t * arpNote) % 1;
  const arp = (Math.sin(2 * Math.PI * arpNote * t) + 0.5 * Math.sin(2 * Math.PI * arpNote * 2 * t)) * arpEnv * 0.25;

  // 5. Intro fade in and outro fade out
  const fadeIn = Math.min(1, t / 0.8);
  const fadeOut = Math.min(1, (durationSec - t) / 1.2);

  musicSamples[i] = (kick + hihat + bass + arp) * fadeIn * fadeOut * 0.75;
}

fs.writeFileSync(path.join(sfxDir, "music.wav"), createWavBuffer(musicSamples));

console.log("[Audio] Successfully generated kick.wav, whoosh.wav, pop.wav, and music.wav");
