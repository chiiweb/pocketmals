import { MALS, MAL_LIST, MOVES, ITEMS, TMS, MAPS, TYPE_COLORS, EVOLUTIONS, effectiveness, NAME_ALIASES, ABILITY_INFO, ABILITY_EFFECTS } from './data.js';
import { music, MAL_CRY_PROFILES, musicLayers } from './audio-data.js?v=20261224.3';
import { MAL_SPRITE_MANIFEST } from './sprite-manifest.js';
const STARTER_NAMES = ['Lizrout', 'Kangol', 'Bubbish'];
const STARTER_PROFILES = Object.freeze({
  Lovlittle: {
    personality: 'gentle',
    label: 'GENTLE',
    cardTag: 'GENTLE  DEF +10%',
    description: 'Lovlittle is soft-hearted and attentive. Its gentle nature improves Defence while it takes its time preparing a hit.',
    statText: 'DEFENCE +10%  /  ATTACK -10%',
  },
  Malittle: {
    personality: 'curious',
    label: 'CURIOUS',
    cardTag: 'CURIOUS  SPD +10%',
    description: 'Malittle is curious and mischievous, always peeking around the next corner. Its curious nature improves Speed, though it is less sturdy.',
    statText: 'SPEED +10%  /  DEFENCE -10%',
  },
  Lizrout: {
    personality: 'gentle',
    label: 'GENTLE',
    cardTag: 'GENTLE  DEF +10%',
    description: 'Lizrout is a small, determined gecko. Its gentle nature helps it stay steady while protecting its friends.',
    statText: 'DEFENCE +10%  /  ATTACK -10%',
  },
  Kangol: {
    personality: 'brave',
    label: 'BRAVE',
    cardTag: 'BRAVE  ATK +10%',
    description: 'Kangol is bold and energetic. Its brave nature boosts its attacks, but it is less quick.',
    statText: 'ATTACK +10%  /  SPEED -10%',
  },
  Bubbish: {
    personality: 'curious',
    label: 'CURIOUS',
    cardTag: 'CURIOUS  SPD +10%',
    description: 'Bubbish is curious and playful, drifting after anything that catches its eye. Its curious nature improves its speed.',
    statText: 'SPEED +10%  /  DEFENCE -10%',
  },
});
const PERSONALITY_MODIFIERS = Object.freeze({
  brave: { atk: 1.10, spd: 0.90 },
  gentle: { atk: 0.90, def: 1.10 },
  curious: { def: 0.90, spd: 1.10 },
});
const RIVAL_STARTERS = {
  Lovlittle: 'Malittle', Malittle: 'Lovlittle',
  Lizrout: 'Kangol', Kangol: 'Bubbish', Bubbish: 'Lizrout',
};

// Storage wrapper: keep the game playable when browser storage is unavailable.
const safeStorage = {
  getItem(key) {
    try { return window.localStorage.getItem(key); }
    catch (error) { console.warn('Pocketmals storage unavailable; using session defaults.', error); return null; }
  },
  setItem(key, value) {
    try { window.localStorage.setItem(key, value); return true; }
    catch (error) { console.warn('Pocketmals could not persist this save/settings change.', error); return false; }
  },
  removeItem(key) {
    try { window.localStorage.removeItem(key); return true; }
    catch (error) { console.warn('Pocketmals could not clear invalid stored data.', error); return false; }
  }
};
const SETTINGS_KEY = 'pocketmals-options';
const gameSettings = { textSpeed: 1, frameStyle: 0, soundEffects: true, musicMuted: false };
const savedSettingsRaw = safeStorage.getItem(SETTINGS_KEY);
if (savedSettingsRaw) {
  try {
    const savedSettings = JSON.parse(savedSettingsRaw);
    if (savedSettings && typeof savedSettings === 'object' && !Array.isArray(savedSettings)) {
      if ([0, 1, 2].includes(savedSettings.textSpeed)) gameSettings.textSpeed = savedSettings.textSpeed;
      if ([0, 1, 2].includes(savedSettings.frameStyle)) gameSettings.frameStyle = savedSettings.frameStyle;
      if (typeof savedSettings.soundEffects === 'boolean') gameSettings.soundEffects = savedSettings.soundEffects;
      if (typeof savedSettings.musicMuted === 'boolean') gameSettings.musicMuted = savedSettings.musicMuted;
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    console.warn('Could not read saved Pocketmals options; using defaults.', error);
    safeStorage.removeItem(SETTINGS_KEY);
  }
}
function saveSettings() {
  safeStorage.setItem(SETTINGS_KEY, JSON.stringify(gameSettings));
}

const shellColorPicker = document.getElementById('shell-color');
const savedShellColor = safeStorage.getItem('pocketmals-ds-shell-color');
if (savedShellColor && /^#[\da-f]{6}$/i.test(savedShellColor)) {
  shellColorPicker.value = savedShellColor;
}
function updateShellTheme(color) {
  document.documentElement.style.setProperty('--ds-shell-color', color);
  document.documentElement.style.setProperty('--ds-trim-color', `color-mix(in srgb, ${color}, #8995a2 22%)`);
  const hex = color.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  document.documentElement.style.setProperty('--button-ink', luminance < 0.48 ? '#ffffff' : '#171b22');
}
updateShellTheme(shellColorPicker.value);
shellColorPicker.addEventListener('input', () => {
  updateShellTheme(shellColorPicker.value);
  safeStorage.setItem('pocketmals-ds-shell-color', shellColorPicker.value);
});


const canvas = document.getElementById('c');
let ctx = canvas.getContext('2d');
const groundCanvas = document.getElementById('ground-2d');
const groundCtx = groundCanvas.getContext('2d');
const world3DCanvas = null;
const world3D = null;
const world3DReady = false;
const lowerCanvas = document.getElementById('lower-screen');
const lowerCtx = lowerCanvas.getContext('2d');
const W = 320, H = 240, TS = 16;
const CANVAS_DENSITY = 1; // native 320x240 resolution: crisp DS-style pixel art
for (const screen of [canvas, lowerCanvas]) {
  screen.width = W * CANVAS_DENSITY;
  screen.height = H * CANVAS_DENSITY;
}
ctx.scale(CANVAS_DENSITY, CANVAS_DENSITY);
lowerCtx.scale(CANVAS_DENSITY, CANVAS_DENSITY);
ctx.imageSmoothingEnabled = false;
lowerCtx.imageSmoothingEnabled = false;
const topBezel = document.querySelector('.top-bezel');
const bottomBezel = document.querySelector('.bottom-bezel');
const gameStage = document.querySelector('.game-stage');
const controlPanel = document.querySelector('.controls');
const hinge = document.querySelector('.hinge');
function fit() {
  // Fit both 320x240 screens together without forcing a minimum that can crop.
  const styles = getComputedStyle(gameStage);
  const px = value => parseFloat(value) || 0;
  const topBounds = topBezel.getBoundingClientRect();
  const bottomBounds = bottomBezel.getBoundingClientRect();
  const topScreen = canvas.getBoundingClientRect();
  const bottomScreen = lowerCanvas.getBoundingClientRect();
  const horizontalChrome = px(styles.paddingLeft) + px(styles.paddingRight)
    + Math.max(0, topBounds.width - topScreen.width)
    + Math.max(0, bottomBounds.width - bottomScreen.width);
  const verticalChrome = px(styles.paddingTop) + px(styles.paddingBottom)
    + Math.max(0, topBounds.height - topScreen.height)
    + Math.max(0, bottomBounds.height - bottomScreen.height)
    + controlPanel.offsetHeight + hinge.offsetHeight + px(styles.rowGap) * 3;
  const availableWidth = Math.max(1, gameStage.clientWidth - horizontalChrome);
  const availableHeight = Math.max(1, gameStage.clientHeight - verticalChrome);
  const scale = Math.max(0.05, Math.min(availableWidth / W, availableHeight / (H * 2)));
  for (const screen of [canvas, lowerCanvas]) {
    screen.style.width = Math.floor(W * scale) + 'px';
    screen.style.height = Math.floor(H * scale) + 'px';
  }
  for (const layer of [groundCanvas]) {
    if (!layer) continue;
    layer.style.width = canvas.style.width;
    layer.style.height = canvas.style.height;
  }
}
addEventListener('resize', fit);
const layoutObserver = new ResizeObserver(fit);
layoutObserver.observe(gameStage);
layoutObserver.observe(controlPanel);
fit();

// ---------- Audio (original procedural chiptune, no external assets) ----------
let actx = null;
let muted = gameSettings.musicMuted;
let musicTrack = '';
let battleMusicTrack = 'wildBattle';
let dialogueMusicTrack = '';
let musicStep = 0;
let nextMusicNote = 0;
const AudioContextClass = window.AudioContext || window.webkitAudioContext;


let sf2Synth = null;
let sf2Output = null;
let sf2ModulePromise = null;
let sf2ProcessorPromise = null;
let sf2RestoreStarted = false;
let sf2ActiveTrack = '';
let sf2LoadToken = 0;
let sf2SoundFontLabel = 'built-in SoundFont';
const SF2_DB_NAME = 'pocketmals-audio';
const SF2_STORE_NAME = 'soundfonts';
const SF2_DEFAULT_URL = './Arachno_DS-Style.sf2';

function openSoundFontDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB is unavailable'));
    const request = indexedDB.open(SF2_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SF2_STORE_NAME)) db.createObjectStore(SF2_STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open audio storage'));
  });
}
async function storeSoundFont(buffer, label = 'Custom SF2') {
  const db = await openSoundFontDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(SF2_STORE_NAME, 'readwrite');
    tx.objectStore(SF2_STORE_NAME).put({ buffer, label }, 'active');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('Could not save SoundFont'));
  });
  db.close();
}
async function readStoredSoundFont() {
  const db = await openSoundFontDb();
  const result = await new Promise((resolve, reject) => {
    const tx = db.transaction(SF2_STORE_NAME, 'readonly');
    const request = tx.objectStore(SF2_STORE_NAME).get('active');
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('Could not read saved SoundFont'));
  });
  db.close();
  return result;
}
async function initializeSoundFont(buffer, persist = false, label = 'Custom SF2') {
  const loadToken = ++sf2LoadToken;
  if (!actx) startAudio();
  if (!actx) throw new Error('The browser audio system is unavailable');
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 12) {
    throw new Error('The SoundFont file is empty or could not be read.');
  }
  const header = new DataView(buffer);
  if (header.getUint32(0, false) !== 0x52494646 || header.getUint32(8, false) !== 0x7366626b) {
    throw new Error('The selected file is not a valid SF2 SoundFont.');
  }
  if (!sf2ModulePromise) {
    sf2ModulePromise = import('https://esm.sh/spessasynth_lib@4.4.13?bundle')
      .catch(error => { sf2ModulePromise = null; throw error; });
  }
  const { WorkletSynthesizer } = await sf2ModulePromise;
  if (!actx.audioWorklet) throw new Error('This browser does not support AudioWorklet.');
  if (!sf2ProcessorPromise) {
    sf2ProcessorPromise = actx.audioWorklet.addModule(
      'https://cdn.jsdelivr.net/npm/spessasynth_lib@4.4.13/dist/spessasynth_processor.min.js'
    ).catch(error => { sf2ProcessorPromise = null; throw error; });
  }
  await sf2ProcessorPromise;
  const synth = new WorkletSynthesizer(actx);
  await synth.soundBankManager.addSoundBank(buffer.slice(0), 'pocketmals');
  await synth.isReady;
  // If a later file selection finished loading first, discard this stale load.
  if (loadToken !== sf2LoadToken) {
    try { synth.destroy(); } catch (_) {}
    return false;
  }
  const output = actx.createGain();
  output.gain.value = 0.34;
  synth.connect(output);
  output.connect(actx.destination);
  if (sf2Synth) {
    try { sf2Synth.destroy(); } catch (_) { try { sf2Synth.disconnect(); } catch (_) {} }
  }
  if (sf2Output) {
    try { sf2Output.disconnect(); } catch (_) {}
  }
  sf2Synth = synth;
  sf2Output = output;
  sf2SoundFontLabel = label;
  sf2ActiveTrack = '';
  if (typeof applySF2Programs === 'function') applySF2Programs(musicTrack || 'title');
  if (persist) await storeSoundFont(buffer.slice(0), label);
  return true;
}
async function restoreSavedSoundFont() {
  const button = document.getElementById('soundfont-toggle');
  try {
    let saved = null;
    try { saved = await readStoredSoundFont(); }
    catch (storageError) {
      console.warn('Pocketmals could not read the saved SoundFont cache; trying the bundled file instead.', storageError);
    }
    let savedBuffer = saved;
    let savedLabel = 'built-in SoundFont';
    // New records keep the selected filename; older ArrayBuffer-only records
    // remain readable so existing saved SoundFonts are not discarded.
    if (saved && !(saved instanceof ArrayBuffer) && saved.buffer instanceof ArrayBuffer) {
      savedBuffer = saved.buffer;
      savedLabel = typeof saved.label === 'string' ? saved.label : 'Custom SF2';
    }
    if (!savedBuffer) {
      const response = await fetch(SF2_DEFAULT_URL, { cache: 'force-cache' });
      if (!response.ok) throw new Error('The bundled SoundFont could not be downloaded (' + response.status + ').');
      savedBuffer = await response.arrayBuffer();
    }
    if (savedBuffer && !sf2Synth) {
      await initializeSoundFont(savedBuffer, false, savedLabel);
      if (button) button.textContent = savedLabel.toLowerCase().includes('black and white 2') ? 'B/W2: Ready' : 'SF2: Ready';
    }
  } catch (error) {
    console.warn('Pocketmals SoundFont could not be restored; using the built-in fallback audio.', error);
    if (button) button.textContent = 'SF2: Retry';
  }
}
function startAudio() {
  if (!AudioContextClass) return;
  try {
    // Recover if a browser has closed an earlier context, and never let audio
    // initialization prevent a menu action or battle from continuing.
    if (!actx || actx.state === 'closed') {
      actx = new AudioContextClass();
      sf2ProcessorPromise = null;
    }
    if (actx.state === 'suspended') {
      const resume = actx.resume();
      if (resume && typeof resume.catch === 'function') {
        resume.catch((error) => console.warn('Pocketmals audio could not resume; gameplay will continue.', error));
      }
    }
    if (!sf2RestoreStarted) {
      sf2RestoreStarted = true;
      restoreSavedSoundFont();
    }
  } catch (error) {
    actx = null;
    console.warn('Pocketmals audio is unavailable in this browser; gameplay will continue without sound.', error);
  }
}
function beep(freq, dur = 0.08, type = 'square', vol = 0.04, when = actx && actx.currentTime) {
  if (!actx || !gameSettings.soundEffects || !freq) return;
  if (sf2Synth) {
    const midi = Math.max(24, Math.min(108, Math.round(69 + 12 * Math.log2(freq / 440))));
    // Give effects their own channels so overlapping menu tones never
    // change the instrument of a note that is still ringing.
    const program = type === 'triangle' ? 9 : type === 'sawtooth' ? 81 : type === 'sine' ? 11 : 80;
    const channel = program === 80 ? 7 : program === 81 ? 8 : program === 9 ? 10 : 11;
    const velocity = Math.max(24, Math.min(112, Math.round(48 + vol * 1500)));
    const synth = sf2Synth;
    const delay = Math.max(0, (when - actx.currentTime) * 1000);
    setTimeout(() => {
      if (sf2Synth !== synth) return;
      try {
        synth.programChange(channel, program);
        synth.noteOn(channel, midi, velocity);
        setTimeout(() => {
          try { synth.noteOff(channel, midi); } catch (_) {}
        }, Math.max(35, dur * 1000));
      } catch (error) {
        console.warn('SoundFont note could not play; built-in effects remain available.', error);
      }
    }, delay);
    return;
  }
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, when);
  g.gain.setValueAtTime(vol, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + dur);
  o.connect(g).connect(actx.destination);
  o.start(when);
  o.stop(when + dur);
}


// Deterministic procedural audio helpers. A species ID always produces the
// same subtle noise texture, so a Pocketmal's cry remains recognisable.
function pocketmalSeed(value) {
  let seed = 2166136261;
  for (const char of String(value)) {
    seed ^= char.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }
  return seed >>> 0;
}
function pocketmalRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Original Pocketmal cries ----------
// Each creature has its own short melodic contour, register, timbre and texture.
// These are generated locally with Web Audio; no copyrighted voice clips are used.


let cryAnimation = null;
function playMalCry(name, variant = 'normal') {
  cryAnimation = { name, startedAt: frame, duration: variant === 'preview' ? 48 : 40, variant };
  if (!gameSettings.soundEffects || !AudioContextClass) return;
  startAudio();
  if (!actx) return;
  if (variant === 'sendout') sfx.release();

  const profile = MAL_CRY_PROFILES[name];
  if (!profile) return;

  const now = actx.currentTime + 0.025;
  const pitchScale = variant === 'faint' ? 0.78 : variant === 'evolve' ? 1.08 : variant === 'caught' ? 1.04 : 1;
  const loudness = variant === 'preview' ? 0.78 : 1;

  const seededNoise = pocketmalRandom(pocketmalSeed(name));
  for (const [noteIndex, [offset, from, to, duration]] of profile.notes.entries()) {
    const start = now + offset;
    const end = start + duration;
    const base = profile.pitch * pitchScale;

    // Main vocal tone with a species-specific pitch glide and gentle vibrato.
    const voice = actx.createOscillator();
    const voiceFilter = actx.createBiquadFilter();
    const voiceGain = actx.createGain();
    voice.type = profile.wave;
    voice.frequency.setValueAtTime(base * from, start);
    voice.frequency.exponentialRampToValueAtTime(base * to, end);
    voiceFilter.type = 'lowpass';
    voiceFilter.frequency.setValueAtTime(profile.cutoff, start);
    voiceFilter.Q.value = 1.1;
    const peak = 0.041 * loudness;
    voiceGain.gain.setValueAtTime(0.0001, start);
    voiceGain.gain.linearRampToValueAtTime(peak, start + Math.min(0.012, duration * 0.22));
    voiceGain.gain.setValueAtTime(peak * 0.72, start + duration * 0.56);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, end);
    voice.connect(voiceFilter).connect(voiceGain).connect(actx.destination);
    voice.start(start);
    voice.stop(end + 0.015);

    const vibrato = actx.createOscillator();
    const vibratoDepth = actx.createGain();
    vibrato.type = 'sine';
    // A tiny species-specific variation avoids identical mechanical trills.
    const noteWobble = profile.wobble * (0.92 + seededNoise() * 0.16);
    vibrato.frequency.setValueAtTime(profile.vibrato * (0.96 + seededNoise() * 0.08), start);
    vibratoDepth.gain.setValueAtTime(noteWobble, start);
    vibrato.connect(vibratoDepth).connect(voice.frequency);
    vibrato.start(start);
    vibrato.stop(end + 0.01);

    // A quiet upper partial gives the cry a more voiced, rounded quality.
    const overtone = actx.createOscillator();
    const overtoneFilter = actx.createBiquadFilter();
    const overtoneGain = actx.createGain();
    overtone.type = profile.wave === 'sawtooth' ? 'triangle' : 'sine';
    overtone.frequency.setValueAtTime(base * from * 2.01, start);
    overtone.frequency.exponentialRampToValueAtTime(base * to * 2.01, end);
    overtoneFilter.type = 'lowpass';
    overtoneFilter.frequency.setValueAtTime(profile.cutoff * 1.25, start);
    overtoneGain.gain.setValueAtTime(0.0001, start);
    overtoneGain.gain.linearRampToValueAtTime(0.010 * loudness, start + Math.min(0.01, duration * 0.2));
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, end);
    overtone.connect(overtoneFilter).connect(overtoneGain).connect(actx.destination);
    overtone.start(start);
    overtone.stop(end + 0.015);

    // A tiny filtered breath/noise layer varies the texture between species.
    if (profile.air > 0) {
      const noiseLength = Math.max(1, Math.floor(actx.sampleRate * Math.min(0.055, duration * 0.5)));
      const noiseBuffer = actx.createBuffer(1, noiseLength, actx.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < noiseLength; i++) samples[i] = seededNoise() * 2 - 1;
      const noise = actx.createBufferSource();
      const noiseFilter = actx.createBiquadFilter();
      const noiseGain = actx.createGain();
      noise.buffer = noiseBuffer;
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(profile.cutoff * 0.68, start);
      noiseFilter.Q.value = 0.8;
      noiseGain.gain.setValueAtTime(0.0001, start);
      noiseGain.gain.linearRampToValueAtTime(profile.air * loudness, start + 0.006);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + noiseLength / actx.sampleRate);
      noise.connect(noiseFilter).connect(noiseGain).connect(actx.destination);
      noise.start(start);
      noise.stop(start + noiseLength / actx.sampleRate + 0.008);
    }
  }
}
function drawCryIndicator(g, name, centerX, centerY, size) {
  if (!cryAnimation || cryAnimation.name !== name) return;
  const elapsed = frame - cryAnimation.startedAt;
  if (elapsed < 0 || elapsed >= cryAnimation.duration) return;
  const progress = elapsed / cryAnimation.duration;
  const alpha = Math.max(0, 1 - progress);
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = '#fff1b7';
  g.lineWidth = 1.35;
  for (const side of [-1, 1]) {
    const spread = size * (0.37 + progress * 0.19);
    const radius = size * (0.13 + progress * 0.10);
    g.beginPath();
    g.arc(centerX + side * spread, centerY, radius, side < 0 ? -Math.PI / 2 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI * 1.5);
    g.stroke();
    g.beginPath();
    g.arc(centerX + side * (spread + size * 0.11), centerY, radius * 0.72, side < 0 ? -Math.PI / 2 : Math.PI / 2, side < 0 ? Math.PI / 2 : Math.PI * 1.5);
    g.stroke();
  }
  g.restore();
}

function scheduleSF2Note(freq, dur, channel, volume, when) {
  if (!sf2Synth || !freq) return;
  const synth = sf2Synth;
  const midi = Math.max(24, Math.min(108, Math.round(69 + 12 * Math.log2(freq / 440))));
  const velocity = Math.max(18, Math.min(112, Math.round(46 + (volume || 0.01) * 1900)));
  const delay = Math.max(0, (when - actx.currentTime) * 1000);
  setTimeout(() => {
    if (sf2Synth !== synth) return;
    try {
      synth.noteOn(channel, midi, velocity);
      setTimeout(() => {
        if (sf2Synth === synth) {
          try { synth.noteOff(channel, midi); } catch (_) {}
        }
      }, Math.max(45, dur * 1000));
    } catch (error) {
      console.warn('Pocketmals sampled note failed; the oscillator fallback remains available.', error);
    }
  }, delay);
}
function playMusicTone(freq, dur, waveform, volume, when, steel = false, sf2Channel = 0) {
  if (!actx || muted || !freq) return;
  volume = (volume || 0.05) * 0.72;
  if (sf2Synth) {
    scheduleSF2Note(freq, dur, sf2Channel, volume, when);
    return;
  }
  const osc = actx.createOscillator();
  const gain = actx.createGain();
  const filter = actx.createBiquadFilter();
  osc.type = waveform;
  osc.frequency.setValueAtTime(freq, when);
  if (steel) {
    osc.frequency.setValueAtTime(freq * 1.035, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freq * 0.985), when + dur * 0.72);
    osc.detune.setValueAtTime(-3, when);
  }
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(steel ? 5200 : 7200, when);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(volume, when + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(filter).connect(gain).connect(actx.destination);
  osc.start(when);
  osc.stop(when + dur + 0.012);
}

function playMusicDrum(kind, when) {
  if (!actx || muted || !kind) return;
  if (sf2Synth) {
    const drumNotes = { kick: 36, snare: 38, hat: 42 };
    const midi = drumNotes[kind];
    if (midi !== undefined) {
      const synth = sf2Synth;
      const delay = Math.max(0, (when - actx.currentTime) * 1000);
      setTimeout(() => {
        if (sf2Synth !== synth) return;
        try {
          synth.noteOn(9, midi, kind === 'hat' ? 42 : 74);
          setTimeout(() => { if (sf2Synth === synth) synth.noteOff(9, midi); }, kind === 'hat' ? 45 : 105);
        } catch (_) {}
      }, delay);
      return;
    }
  }
  if (kind === 'kick') {
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, when);
    osc.frequency.exponentialRampToValueAtTime(47, when + 0.12);
    gain.gain.setValueAtTime(0.045, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
    osc.connect(gain).connect(actx.destination);
    osc.start(when);
    osc.stop(when + 0.15);
    return;
  }
  const duration = kind === 'hat' ? 0.035 : 0.085;
  const length = Math.max(1, Math.floor(actx.sampleRate * duration));
  const buffer = actx.createBuffer(1, length, actx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const source = actx.createBufferSource();
  const filter = actx.createBiquadFilter();
  const gain = actx.createGain();
  source.buffer = buffer;
  filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
  filter.frequency.value = kind === 'hat' ? 6200 : 1700;
  gain.gain.setValueAtTime(kind === 'hat' ? 0.009 : 0.02, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  source.connect(filter).connect(gain).connect(actx.destination);
  source.start(when);
  source.stop(when + duration + 0.01);
}



function setMusicLayer(name, enabled) {
  if (Object.prototype.hasOwnProperty.call(musicLayers, name)) {
    musicLayers[name] = !!enabled;
  }
}

function setGameSeason(season) {
  const allowed = ['spring', 'summer', 'autumn', 'winter'];
  if (!allowed.includes(season) || !S) return;
  S.season = season;
  save();
  // The sequencer clock is deliberately not reset: the new layer enters on beat.
}

// Expose only small audio controls so later seasonal events can swap lanes.
window.PocketmalsAudio = {
  setLayer: setMusicLayer,
  setSeason: setGameSeason,
  getSeason: () => S?.season || 'spring',
  playCry: (name) => playMalCry(name, 'preview'),
};

const MUSIC_INSTRUMENTS = {
 title:{lead:'square',harmony:'triangle',bass:'sawtooth',gain:1.08,air:.32,pulse:.92},
 opening:{lead:'sine',harmony:'triangle',bass:'sine',gain:.70,air:.90,pulse:.08},
  introBedroom:{lead:'triangle',harmony:'sine',bass:'sine',gain:.54,air:.82,pulse:.08},
  introTown:{lead:'triangle',harmony:'sine',bass:'triangle',gain:.72,air:.58,pulse:.28},
 world:{lead:'triangle',harmony:'sine',bass:'triangle',gain:.66,air:.88,pulse:.10},
 route:{lead:'square',harmony:'triangle',bass:'triangle',gain:.94,air:.24,pulse:.78},
 forest:{lead:'sine',harmony:'sine',bass:'triangle',gain:.62,air:1,pulse:.04},
 lab:{lead:'sine',harmony:'triangle',bass:'sine',gain:.72,air:.66,pulse:.20},
 center:{lead:'triangle',harmony:'sine',bass:'sine',gain:.58,air:.92,pulse:.03},
 gym:{lead:'sawtooth',harmony:'square',bass:'sawtooth',gain:1.12,air:.12,pulse:1},
 battle:{lead:'sawtooth',harmony:'square',bass:'sawtooth',gain:1.16,air:.08,pulse:1},
 wildBattle:{lead:'square',harmony:'triangle',bass:'triangle',gain:1.02,air:.18,pulse:.72},
 trainerBattle:{lead:'square',harmony:'triangle',bass:'sawtooth',gain:1.08,air:.12,pulse:.82},
 rivalBattle:{lead:'sawtooth',harmony:'square',bass:'sawtooth',gain:1.16,air:.18,pulse:1},
 meridianBattle:{lead:'square',harmony:'triangle',bass:'triangle',gain:.82,air:.12,pulse:.48},
 meridianDialogue:{lead:'sine',harmony:'triangle',bass:'sine',gain:.62,air:.42,pulse:.12},
 gymBattle:{lead:'sawtooth',harmony:'square',bass:'sawtooth',gain:1.14,air:.12,pulse:1},
 eliteBattle:{lead:'sawtooth',harmony:'square',bass:'sawtooth',gain:1.18,air:.10,pulse:1},
 championBattle:{lead:'sawtooth',harmony:'square',bass:'sawtooth',gain:1.2,air:.16,pulse:1},
 covo:{lead:'triangle',harmony:'sine',bass:'triangle',gain:.72,air:.58,pulse:.24},
 route1:{lead:'square',harmony:'triangle',bass:'triangle',gain:.92,air:.22,pulse:.72},
 solara:{lead:'triangle',harmony:'sine',bass:'triangle',gain:.82,air:.72,pulse:.34},
 ombra:{lead:'triangle',harmony:'sine',bass:'triangle',gain:.70,air:.78,pulse:.10},
 altoRidge:{lead:'triangle',harmony:'sine',bass:'triangle',gain:.80,air:.82,pulse:.16},
 league:{lead:'sawtooth',harmony:'square',bass:'sawtooth',gain:1.18,air:.10,pulse:1}
};
// General MIDI preset numbers confirmed against the uploaded
// Black and White 2 Soundfont's preset table. Each track gets its own
// orchestration rather than reusing the same square/string/bass palette.
const MUSIC_SF2_PROGRAMS = {
  title:[80,48,38,9,73,46,10],       // square lead, strings, synth bass, glock, flute, harp, music box
  opening:[48,60,43,11,88,46,9],     // warm strings, horn, low strings, vibes, pad, harp, glock
   introBedroom:[11,48,43,10,88,46,9], // music box, warm strings, low strings, pad and glock
   introTown:[73,48,32,11,75,46,10],   // flute, strings, acoustic bass and music box
  world:[73,48,32,11,75,46,10],      // flute, strings, acoustic bass, vibes, pan flute, harp, music box
  route:[80,45,33,12,56,49,9],       // square lead, pizzicato, finger bass, marimba, trumpet, strings, glock
  forest:[75,45,43,11,72,46,10],     // pan flute, pizzicato, contrabass, vibes, piccolo, harp, music box
  lab:[10,68,38,11,71,46,9],         // music box, oboe, synth bass, vibes, clarinet, harp, glock
  center:[11,48,32,10,52,46,9],      // vibraphone, strings, acoustic bass, music box, choir, harp, glock
  gym:[81,49,34,12,56,61,14],        // saw lead, strings 2, picked bass, marimba, trumpet, brass, tubular bells
  battle:[81,49,34,12,56,61,13],     // legacy battle fallback
  wildBattle:[80,45,33,12,73,46,9],
  trainerBattle:[81,48,34,12,56,49,13],
  rivalBattle:[81,48,38,14,56,61,10],
  meridianBattle:[80,48,38,11,73,46,9],
  meridianDialogue:[48,52,43,11,73,46,10],
  gymBattle:[61,48,34,14,56,61,13],
  eliteBattle:[48,49,38,14,61,56,13],
  championBattle:[48,49,38,14,61,52,10],
  covo:[74,45,32,11,73,46,10],       // recorder, pizzicato, acoustic bass, vibes, flute, harp, music box
  route1:[80,48,33,12,56,49,9],
  solara:[11,48,32,10,73,46,9],
  ombra:[73,45,43,11,72,46,10],
  altoRidge:[73,48,43,14,88,46,9],
  league:[56,49,34,12,61,48,14]
};
function applySF2Programs(track) {
  if (!sf2Synth || !MUSIC_SF2_PROGRAMS[track] || sf2ActiveTrack === track) return;
  const programs = MUSIC_SF2_PROGRAMS[track];
  programs.forEach((program, channel) => {
    try { sf2Synth.programChange(channel, program); } catch (error) {
      console.warn('Could not select a sampled instrument for channel ' + channel, error);
    }
  });
  sf2ActiveTrack = track;
}
function updateMusic() {
  if (!actx || muted) return;

  const areaTracks = {
    pocketown: 'covo', route1: 'route', sunmeadow: 'solara',
    whisperwood: 'ombra', starlit: 'altoRidge', league: 'league',
  };
  const roomTrack = S?.room?.type?.startsWith('gym') ? 'gym' : S?.room?.type;
  const track = mode === 'battle' ? battleMusicTrack
    : dialogueMusicTrack || (mode === 'opening' ? 'opening'
    : mode === 'intro' ? (introScene === 'town' ? 'introTown' : 'introBedroom')
    : mode === 'title' || mode === 'select' ? 'title'
      : S && S.room ? roomTrack
        : areaTracks[S?.map] || 'world');

  if (track !== musicTrack) {
    musicTrack = track;
    musicStep = 0;
    nextMusicNote = actx.currentTime + 0.045;
  }

  if (nextMusicNote < actx.currentTime - 0.2) {
    nextMusicNote = actx.currentTime + 0.045;
  }

  const song = music[track] || music.world;
  const instrument = MUSIC_INSTRUMENTS[track] || MUSIC_INSTRUMENTS.world;
  applySF2Programs(track);
  const isWalking = !!(S && !S.room && moving && track !== 'world');
  const isSummer = !!(S && S.season === 'summer');

  // All instrument lanes share this one clock. Toggling a lane never restarts it.
  while (nextMusicNote < actx.currentTime + 0.13) {
    const step = musicStep % 16;
    // Each location now plays an eight-bar arrangement: A, A-prime, B, C,
    // then a varied return. The chord root changes at each bar instead of
    // endlessly replaying the exact same 16-note loop.
    const phrase = Math.floor(musicStep / 16) % 8;
    const phraseStyle = phrase % 4; // A / A' / bridge / turnaround
    const progressions = {
      opening:[0, 5, 3, 7, 0, 2, 5, 7],
      introBedroom:[0, 5, 3, 7, 0, 2, 5, 3],
      introTown:[0, 5, 2, 7, 3, 0, 5, 7],
      title:  [0, 5, 7, 2, 0, 3, 5, 7],
      world:  [0, 5, 2, 7, 3, 0, 5, 7],
      route:  [0, 5, 2, 7, 3, 0, 5, 2],
      forest: [0, 3, 5, 2, 0, 7, 3, 5],
      lab:    [0, 5, 2, 7, 3, 5, 0, 7],
      center: [0, 7, 5, 3, 0, 2, 5, 7],
      gym:    [0, 5, 7, 2, 0, 3, 5, 7],
      battle: [0, 3, 5, 7, 0, 5, 2, 7],
      wildBattle: [0, 5, 3, 7, 0, 2, 5, 7],
      trainerBattle: [0, 3, 5, 2, 0, 5, 7, 3],
      rivalBattle: [0, 5, 7, 3, 0, 2, 5, 7],
      meridianBattle: [0, 2, 7, 5, 0, 3, 2, 7],
      meridianDialogue: [0, 3, 5, 2, 0, 7, 3, 5],
      gymBattle: [0, 5, 3, 7, 0, 2, 5, 3],
      eliteBattle: [0, 3, 7, 2, 0, 5, 3, 7],
      championBattle: [0, 5, 2, 7, 3, 0, 5, 7],
      covo: [0, 5, 3, 7, 0, 2, 5, 3],
      route1: [0, 5, 2, 7, 3, 0, 5, 2],
      solara: [0, 3, 5, 2, 0, 5, 7, 3],
      ombra: [0, 3, 7, 2, 0, 5, 3, 7],
      altoRidge: [0, 5, 2, 7, 3, 5, 0, 2],
      league: [0, 5, 7, 3, 0, 2, 5, 7],
    };
    const shift = (progressions[track] || progressions.world)[phrase];
    // The B section breathes; the turnaround builds back into the next phrase.
    const phraseMix = phraseStyle === 2 ? 0.68 : phraseStyle === 3 ? 1.16 : phraseStyle === 1 ? 0.92 : 1;
    const semitone = (freq, amount = 0) => freq ? freq * Math.pow(2, amount / 12) : 0;
    const isBattleTheme = /Battle$/.test(track);
    let lead = song.lead[step];
    let harmony = song.harmony[step];
    let bass = song.bass[Math.floor(step / 2) % song.bass.length];
    let arp = song.arp[step];

    // The bridge changes the melodic contour, and the other phrases add
    // pickups and turnarounds while retaining each area's own theme identity.
    if (phraseStyle === 1 && [7, 15].includes(step)) {
      lead = song.arp[(step + 3) % song.arp.length] || lead;
    } else if (phraseStyle === 2 && step % 4 === 2) {
      lead = song.harmony[(step + 5) % song.harmony.length] || lead;
      if (lead) lead *= 2;
    } else if (phraseStyle === 3 && [12, 14, 15].includes(step)) {
      lead = song.lead[(step + 1) % song.lead.length] || lead;
    }

    // Give each destination theme its own final four-note turnaround.
    // The earlier A/A'/bridge sections stay intact; only the last phrase is
    // rewritten so locations no longer share the same generic ending gesture.
    const locationOutros = {
      covo:      { lead:[659,587,494,392], harmony:[330,294,247,196], arp:[1318,1175,988,784] },
      route1:    { lead:[880,784,659,587], harmony:[440,392,330,294], arp:[1760,1568,1318,1175] },
      solara:    { lead:[988,880,784,698], harmony:[494,440,392,349], arp:[1976,1760,1568,1397] },
      ombra:     { lead:[392,349,330,294], harmony:[196,175,165,147], arp:[784,698,659,587] },
      altoRidge: { lead:[988,880,784,698], harmony:[494,440,392,349], arp:[1976,1760,1568,1397] },
      league:    { lead:[1319,1175,988,784], harmony:[659,587,494,392], arp:[2638,2350,1976,1568] },
    };
    const outro = locationOutros[track];
    if (phrase === 7 && outro && step >= 12) {
      const outroStep = step - 12;
      lead = outro.lead[outroStep];
      harmony = outro.harmony[outroStep];
      arp = outro.arp[outroStep];
    }

    // Battle arrangements sit in a warmer register with less layer stacking.
    const register = isBattleTheme ? -12 : 0;
    lead = semitone(lead, shift + register);
    harmony = semitone(harmony, shift + register);
    bass = semitone(bass, shift - (phraseStyle === 2 ? 2 : 0));
    arp = semitone(arp, shift + register);

    const emotionalLift = phraseStyle === 3 ? 1.18 : phraseStyle === 2 ? 0.72 : phraseStyle === 1 ? 0.94 : 1;
    const beatAccent = step === 0 || step === 8 ? 1.18 : [4,12].includes(step) ? 1.06 : 0.88;
    if (musicLayers.melody && lead) {
      const held = phraseStyle === 2 && [3,7,11,15].includes(step);
      playMusicTone(lead, song.tempo * (held ? 1.12 : 0.76), instrument.lead,
        0.012 * phraseMix * instrument.gain * beatAccent * (isBattleTheme ? 0.86 : 1), nextMusicNote, false, 0);
    }
    if (musicLayers.harmony && harmony && instrument.air > 0.15) {
      playMusicTone(harmony, song.tempo * 1.35, instrument.harmony,
        0.008 * phraseMix * (0.55 + instrument.air * 0.45), nextMusicNote, false, 1);
    }
    if (musicLayers.bass && bass && step % 2 === 0) {
      const bassPulse = phraseStyle === 2 ? 0.014 : phraseStyle === 3 ? 0.029 : 0.022;
      playMusicTone(bass, song.tempo * (phraseStyle === 2 ? 1.95 : 1.8), instrument.bass,
        bassPulse * (0.72 + instrument.pulse * 0.38), nextMusicNote, false, 2);
    }
    if (musicLayers.arpeggio && arp && (isBattleTheme ? step % 4 === 3 : step % 2 === 1) && instrument.pulse > 0.12) {
      playMusicTone(arp * (instrument.pulse > 0.75 ? 2 : 1.5), song.tempo * 0.34,
        instrument.pulse > 0.75 ? 'square' : 'sine',
        0.0045 * phraseMix * instrument.pulse, nextMusicNote, false, 3);
    }
    if (instrument.air > 0.5 && musicLayers.counter && lead && [3,11].includes(step)) {
      playMusicTone(semitone(lead * 2, phraseStyle === 3 ? 7 : 12),
        song.tempo * 0.42, 'sine', 0.0028 * instrument.air * emotionalLift, nextMusicNote, false, 4);
    }

    // A small counter-line answers the lead on alternating beats.
    const counterSource = song.harmony[(step + (phraseStyle === 2 ? 3 : 8)) % song.harmony.length]
      || song.arp[(step + 5) % song.arp.length] * 0.5;
    if (!isBattleTheme && musicLayers.counter && counterSource && [2, 6, 10, 14].includes(step)) {
      playMusicTone(semitone(counterSource * 1.5, shift), song.tempo * 0.48, 'sine', 0.0055 * phraseMix, nextMusicNote, false, 4);
    }

    // Triad accents mark the start of each half-bar, with a softer mix so the
    // melody remains clear on laptop speakers and mobile devices.
    if (!isBattleTheme && musicLayers.chords && (step === 0 || step === 8)) {
      const root = semitone(song.bass[0] * 1.65, shift);
      playMusicTone(root, song.tempo * 1.45, 'triangle', 0.0048, nextMusicNote, false, 5);
      playMusicTone(semitone(root, 4), song.tempo * 1.25, 'triangle', 0.0038, nextMusicNote, false, 5);
      playMusicTone(semitone(root, 7), song.tempo * 1.25, 'triangle', 0.0038, nextMusicNote, false, 5);
    }

    if (musicLayers.percussion) {
      // Pull percussion back in the bridge, then add a fill on the build/turnaround.
      const quietBridge = phraseStyle === 2;
      if (!quietBridge || step === 2 || step === 10) {
        playMusicDrum(quietBridge ? 'hat' : song.drums[step], nextMusicNote);
      }
      if (!quietBridge && phraseStyle === 3 && step >= 12 && step % 2 === 0) playMusicDrum('hat', nextMusicNote);
      if (!quietBridge && (phrase === 3 || phrase === 7) && step === 15) playMusicDrum('snare', nextMusicNote);
    }

    // Walking adds a synced light rhythm accent without restarting the tune.
    if (musicLayers.walking && isWalking && (step === 4 || step === 12)) {
      playMusicDrum('snare', nextMusicNote);
      if (step === 12) playMusicDrum('hat', nextMusicNote + song.tempo * 0.25);
    }

    // Summer's little bell-like layer follows the same chord progression.
    if (musicLayers.seasonal && isSummer && song.summer[step]) {
      playMusicTone(semitone(song.summer[step], shift), song.tempo * 0.65, 'triangle', 0.012, nextMusicNote, true, 6);
    }

    musicStep++;
    nextMusicNote += song.tempo;
  }
}

function setMuted(value) {
  muted = value;
  gameSettings.musicMuted = muted;
  saveSettings();
  const button = document.getElementById('sound-toggle');
  button.textContent = muted ? 'Music: Off' : 'Music: On';
  button.setAttribute('aria-pressed', String(!muted));
  if (!muted) {
    startAudio();
    musicTrack = '';
  }
}
const sfx = {
  // Short stepped pitches, square-wave pulses and triangle-wave tails create
  // a deliberately compact handheld-era sound rather than generic UI beeps.
  ok: () => {
    const t = actx && actx.currentTime;
    if (!actx) return;
    beep(523, 0.035, 'square', 0.022, t);
    beep(659, 0.035, 'square', 0.022, t + 0.04);
    beep(784, 0.065, 'triangle', 0.024, t + 0.08);
  },
  menu: () => {
    const t = actx && actx.currentTime;
    if (!actx) return;
    beep(740, 0.022, 'square', 0.018, t);
    beep(988, 0.032, 'triangle', 0.016, t + 0.025);
  },
  cancel: () => {
    const t = actx && actx.currentTime;
    if (!actx) return;
    beep(494, 0.04, 'square', 0.018, t);
    beep(370, 0.055, 'triangle', 0.016, t + 0.045);
  },
  open: () => {
    const t = actx && actx.currentTime;
    if (!actx) return;
    beep(392, 0.035, 'square', 0.018, t);
    beep(587, 0.035, 'square', 0.02, t + 0.04);
    beep(784, 0.06, 'triangle', 0.022, t + 0.08);
  },
  mapEnter: () => {
    const t = actx && actx.currentTime;
    if (!actx) return;
    beep(392, 0.055, 'triangle', 0.014, t);
    beep(523, 0.065, 'triangle', 0.016, t + 0.07);
    beep(659, 0.095, 'sine', 0.012, t + 0.15);
  },
  sceneCue: () => {
    const t = actx && actx.currentTime;
    if (!actx) return;
    beep(523, 0.055, 'triangle', 0.014, t);
    beep(659, 0.075, 'triangle', 0.016, t + 0.065);
    beep(784, 0.11, 'sine', 0.014, t + 0.14);
  },
  bump: () => {
    const t = actx && actx.currentTime;
    if (!actx) return;
    beep(165, 0.035, 'square', 0.018, t);
    beep(110, 0.05, 'triangle', 0.014, t + 0.025);
  },
  step: () => {},
  dialogue: () => beep(660, 0.016, 'square', 0.007),
  encounter: () => [330, 392, 494, 587, 740, 880].forEach((f, i) => setTimeout(() => beep(f, 0.075, i % 2 ? 'triangle' : 'square', 0.024), i * 48)),
  hit: () => {
    const t = actx && actx.currentTime;
    if (!actx) return;
    beep(220, 0.045, 'square', 0.026, t);
    beep(147, 0.065, 'triangle', 0.022, t + 0.035);
    beep(98, 0.075, 'square', 0.014, t + 0.075);
  },
  catchFail: () => [622, 494, 370, 294].forEach((f, i) => setTimeout(() => beep(f, 0.075, 'square', 0.019), i * 78)),
  heal: () => [523, 659, 784, 880, 988, 1175].forEach((f, i) => setTimeout(() => beep(f, 0.085, i % 2 ? 'triangle' : 'square', 0.018), i * 76)),
  catch: () => [523, 659, 784, 988, 1175, 1318].forEach((f, i) => setTimeout(() => beep(f, 0.095, i % 2 ? 'triangle' : 'square', 0.022), i * 88)),
  level: () => [392, 494, 587, 784, 988].forEach((f, i) => setTimeout(() => beep(f, 0.085, i % 2 ? 'triangle' : 'square', 0.02), i * 72)),
  release: () => {
    const t = actx && actx.currentTime;
    if (!actx) return;
    beep(784, 0.055, 'square', 0.018, t);
    beep(587, 0.07, 'triangle', 0.018, t + 0.06);
    beep(392, 0.085, 'square', 0.014, t + 0.14);
  },
};

// ---------- Input ----------
const keys = {};
let pressed = null;
const KEYMAP = {
  ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', ArrowRight: 'right', d: 'right',
  a: 'a', b: 'b', x: 'x', y: 'y', z: 'a', c: 'x', v: 'y',
  Enter: 'start', ' ': 'start', Backspace: 'select', Escape: 'b', Shift: 'run',
};
function press(k) {
  startAudio();
  pressed = k;
  keys[k] = true;
}
addEventListener('keydown', (e) => {
  if (e.target instanceof Element && e.target.closest('#sound-toggle, #sound-effects-toggle, #nickname-form, #trainer-form')) return;
  const k = KEYMAP[e.key];
  if (k) {
    if (e.repeat && k === 'run') return;
    e.preventDefault();
    press(k);
  }
});
addEventListener('keyup', (e) => { const k = KEYMAP[e.key]; if (k) keys[k] = false; });
document.querySelectorAll('[data-k]').forEach((b) => {
  b.addEventListener('pointerdown', (event) => {
    b.setPointerCapture(event.pointerId);
    press(b.dataset.k);
  });
  const release = () => (keys[b.dataset.k] = false);
  b.addEventListener('pointerup', release);
  b.addEventListener('pointercancel', release);
  b.addEventListener('lostpointercapture', release);
});
document.getElementById('sound-toggle').addEventListener('click', () => setMuted(!muted));
const musicToggle = document.getElementById('sound-toggle');
musicToggle.textContent = muted ? 'Music: Off' : 'Music: On';
musicToggle.setAttribute('aria-pressed', String(!muted));

const effectsToggle = document.getElementById('sound-effects-toggle');
function setSoundEffectsEnabled(value) {
  gameSettings.soundEffects = Boolean(value);
  saveSettings();
  effectsToggle.textContent = gameSettings.soundEffects ? 'SFX: On' : 'SFX: Off';
  effectsToggle.setAttribute('aria-pressed', String(gameSettings.soundEffects));
  if (gameSettings.soundEffects) {
    startAudio();
    sfx.menu();
  }
}
effectsToggle.textContent = gameSettings.soundEffects ? 'SFX: On' : 'SFX: Off';
effectsToggle.setAttribute('aria-pressed', String(gameSettings.soundEffects));
effectsToggle.addEventListener('click', () => setSoundEffectsEnabled(!gameSettings.soundEffects));
const soundFontToggle = document.getElementById('soundfont-toggle');
const soundFontInput = document.getElementById('soundfont-file');
soundFontToggle.addEventListener('click', () => {
  startAudio();
  soundFontInput.click();
});
soundFontInput.addEventListener('change', async () => {
  const file = soundFontInput.files && soundFontInput.files[0];
  if (!file) return;
  soundFontToggle.textContent = 'SF2: Loading…';
  soundFontToggle.disabled = true;
  try {
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength < 12 || new DataView(bytes).getUint32(0, false) !== 0x52494646 ||
        new DataView(bytes).getUint32(8, false) !== 0x7366626b) {
      throw new Error('That file does not have a valid SF2 SoundFont header.');
    }
    startAudio();
    const chosenName = file.name || 'Custom SF2';
    await initializeSoundFont(bytes, true, chosenName);
    soundFontToggle.textContent = chosenName.toLowerCase().includes('black and white 2') ? 'B/W2: Ready' : 'SF2: Ready';
    sfx.ok();
  } catch (error) {
    console.error('Pocketmals could not load the selected SoundFont.', error);
    soundFontToggle.textContent = 'SF2: Retry';
    alert('Pocketmals could not load that SoundFont. The built-in chiptune sounds will keep working.\n\n' + (error.message || 'Unknown audio error'));
  } finally {
    soundFontToggle.disabled = false;
    soundFontInput.value = '';
  }
});

// ---------- UI primitives: dialog + choice ----------
let ui = null; // {kind:'say', text, resolve} | {kind:'choose', title, items, idx, resolve}
function say(text) {
  return new Promise((resolve) => (ui = {
    kind: 'say',
    text,
    revealed: 0,
    started: frame,
    lastPromptCycle: Math.floor(frame / 40),
    resolve,
  }));
}
function choose(items, title = '', idx = 0) {
  return new Promise((resolve) => (ui = { kind: 'choose', title, items, idx, resolve }));
}
async function sayAll(lines) {
  for (const l of lines) await say(l);
}
async function sayAllWithTheme(lines, track) {
  const previousTrack = dialogueMusicTrack;
  dialogueMusicTrack = track;
  musicTrack = '';
  try { await sayAll(lines); }
  finally { dialogueMusicTrack = previousTrack; musicTrack = ''; }
}
function handleUI(k) {
  if (ui.kind === 'say' && (k === 'a' || k === 'b')) {
    if (ui.revealed < ui.text.length) {
      ui.revealed = ui.text.length;
      sfx.ok();
      return;
    }
    const r = ui.resolve;
    ui = null;
    sfx.ok();
    r();
  } else if (ui.kind === 'choose') {
    if (k === 'up') {
      ui.idx = (ui.idx + ui.items.length - 1) % ui.items.length;
      sfx.menu();
    }
    if (k === 'down') {
      ui.idx = (ui.idx + 1) % ui.items.length;
      sfx.menu();
    }
    if (k === 'a' || k === 'b') {
      const r = ui.resolve, v = k === 'a' ? ui.idx : -1;
      ui = null;
      if (k === 'a') sfx.ok(); else sfx.cancel();
      r(v);
    }
  }
}

const nicknameForm = document.getElementById('nickname-form');
const nicknameInput = document.getElementById('nickname-input');
const trainerForm = document.getElementById('trainer-form');
const trainerInput = document.getElementById('trainer-input');
let finishNickname = null;
let finishTrainerName = null;
function askNickname(species) {
  return new Promise((resolve) => {
    finishNickname = resolve;
    nicknameInput.value = '';
    nicknameInput.placeholder = species;
    nicknameForm.hidden = false;
    nicknameInput.focus();
  });
}
function closeNickname(value) {
  if (!finishNickname) return;
  const resolve = finishNickname;
  finishNickname = null;
  nicknameForm.hidden = true;
  if (nicknameForm.contains(document.activeElement)) document.activeElement.blur();
  resolve(value);
}
function askTrainerName() {
  return new Promise((resolve) => {
    finishTrainerName = resolve;
    trainerInput.value = '';
    trainerForm.hidden = false;
    trainerInput.focus();
  });
}
function closeTrainerName(value) {
  if (!finishTrainerName) return;
  const resolve = finishTrainerName;
  finishTrainerName = null;
  trainerForm.hidden = true;
  if (trainerForm.contains(document.activeElement)) document.activeElement.blur();
  resolve(value);
}
nicknameForm.addEventListener('submit', (event) => {
  event.preventDefault();
  closeNickname(nicknameInput.value.trim().slice(0, 12) || null);
});
trainerForm.addEventListener('submit', (event) => {
  event.preventDefault();
  closeTrainerName(trainerInput.value.trim().slice(0, 12));
});
document.getElementById('nickname-skip').addEventListener('click', () => closeNickname(null));
nicknameInput.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeNickname(null);
  }
});
trainerInput.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    trainerInput.value = 'Trainer';
    closeTrainerName('Trainer');
  }
});

// ---------- Mal helpers ----------
function makeMal(name, lv, personality = null) {
  const sp = MALS[name];
  const m = { name, nickname: '', lv, xp: 0, personality, moves: sp.moves.slice(0, Math.min(sp.moves.length, 1 + Math.floor(lv / 4))), pp: {} };
  ensureMovePP(m);
  calc(m);
  m.cur = m.maxhp;
  return m;
}
const malName = (m) => m.nickname || m.name;
function calc(m) {
  const sp = MALS[m.name];
  const nature = PERSONALITY_MODIFIERS[m.personality] || {};
  m.maxhp = Math.floor((sp.hp * m.lv) / 25) + m.lv + 12;
  m.atk = Math.max(1, Math.floor((Math.floor((sp.atk * m.lv) / 30) + 6) * (nature.atk || 1)));
  m.def = Math.max(1, Math.floor((Math.floor((sp.def * m.lv) / 30) + 6) * (nature.def || 1)));
  m.spd = Math.max(1, Math.floor((Math.floor((sp.spd * m.lv) / 30) + 6) * (nature.spd || 1)));
}
function getBattleSpeed(mal) {
  const ability = ABILITY_EFFECTS[MALS[mal.name]?.ability] || {};
  let speed = mal.spd || 1;
  if (ability.speedMultiplier) speed *= ability.speedMultiplier;
  if (ability.lowHpSpeed && mal.cur <= mal.maxhp / 2) speed *= ability.lowHpSpeed;
  return speed;
}
const xpNeed = (lv) => Math.max(12, Math.floor(lv * lv * 4.8));

const spriteCache = {};
const MAL_SPRITE_ASSETS = Object.create(null);
const MAL_SPRITE_PIXEL_GRID = 36;
// Snap artwork to a 36x36 grid, then enlarge it to 48x48 with nearest-neighbour
// sampling. This removes soft vector edges while retaining more detail than a
// 24x24 reduction.
function finishPixelSprite(canvas) {
  if (!canvas || canvas.width !== 48 || canvas.height !== 48) return canvas;
  const grid = document.createElement('canvas');
  grid.width = grid.height = MAL_SPRITE_PIXEL_GRID;
  const gridCtx = grid.getContext('2d');
  const outputCtx = canvas.getContext('2d');
  gridCtx.imageSmoothingEnabled = false;
  gridCtx.clearRect(0, 0, grid.width, grid.height);
  gridCtx.drawImage(canvas, 0, 0, 48, 48, 0, 0, MAL_SPRITE_PIXEL_GRID, MAL_SPRITE_PIXEL_GRID);
  outputCtx.clearRect(0, 0, 48, 48);
  outputCtx.imageSmoothingEnabled = false;
  outputCtx.drawImage(grid, 0, 0, MAL_SPRITE_PIXEL_GRID, MAL_SPRITE_PIXEL_GRID, 0, 0, 48, 48);
  return canvas;
}
function loadMalSpriteSheet(name, view) {
  // Only request sheets explicitly present in the manifest; missing art must not flood the console with 404s.
  if (!MAL_SPRITE_MANIFEST[name]?.includes(view)) return null;
  const key = `${name}:${view}`;
  // Remember both successful loads and 404s. Without a negative cache, a
  // missing optional SVG is requested again every time its sprite is drawn.
  if (Object.prototype.hasOwnProperty.call(MAL_SPRITE_ASSETS, key)) {
    return MAL_SPRITE_ASSETS[key];
  }
  if (typeof Image === 'undefined') return null;
  const image = new Image();
  MAL_SPRITE_ASSETS[key] = image;
  image.onload = () => {
    for (const cachedKey of Object.keys(spriteCache)) {
      if (cachedKey.startsWith(`${name}:`)) delete spriteCache[cachedKey];
    }
    // A shiny canvas is a colour-treated copy of the normal sprite. Discard it
    // too, or it would keep showing procedural fallback art after the SVG loads.
    for (const cachedKey of Object.keys(shinySpriteCache)) {
      if (cachedKey.startsWith(`${name}:`)) delete shinySpriteCache[cachedKey];
    }
  };
  image.onerror = () => { MAL_SPRITE_ASSETS[key] = false; };
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  image.src = `./assets/sprites/pocketmals/${slug}-${view}.svg`;
  return image;
}

function malSprite(name, pose = 0, view = 'front', shiny = false) {
  const cacheKey = `${name}:${pose}:${view}:${shiny ? 'shiny' : 'normal'}`;
  if (spriteCache[cacheKey]) return spriteCache[cacheKey];
  const species = MALS[name];
  if (!species) return document.createElement('canvas');
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const approvedSheet = loadMalSpriteSheet(name, view);
  if (approvedSheet?.complete && approvedSheet.naturalWidth >= 48 && approvedSheet.naturalHeight >= 48) {
    const frameIndex = approvedSheet.naturalWidth >= 384 ? ((Math.floor(Number(pose) || 0) % 8) + 8) % 8 : 0;
    g.save();
    if (shiny) g.filter = 'hue-rotate(155deg) saturate(1.22) brightness(1.06)';
    g.drawImage(approvedSheet, frameIndex * 48, 0, 48, 48, 0, 0, 48, 48);
    g.restore();
    finishPixelSprite(c);
    return (spriteCache[cacheKey] = c);
  }
  const palettes = {
    normal: ['#b38a5f', '#e9c995', '#493b37', '#f3dfb5'],
    fire: ['#c94e35', '#ffad55', '#592d32', '#ffe18b'],
    water: ['#347eb4', '#a8e0e8', '#21445f', '#e4f9f4'],
    grass: ['#377d49', '#9fd46f', '#183e34', '#d3ed9a'],
    electric: ['#c59b27', '#ffe777', '#4e4425', '#fff5ad'],
    ice: ['#78b6c4', '#dbf4f4', '#3a6673', '#fff'],
    fighting: ['#ae4e40', '#e6a079', '#53343a', '#ffe1ad'],
    poison: ['#83538e', '#d29acb', '#483450', '#ffe0ed'],
    ground: ['#aa8450', '#e2c47f', '#574531', '#f4e3b2'],
    flying: ['#5b9eaa', '#d2f0e9', '#31546a', '#fff0c9'],
    psychic: ['#8058a7', '#d7b4ec', '#3b3157', '#fff0d7'],
    bug: ['#719044', '#c5d77c', '#38492f', '#f1f0b4'],
    rock: ['#756657', '#c1b094', '#383a3e', '#e2d2ad'],
    ghost: ['#635887', '#b6a4d5', '#343149', '#e8e1ff'],
    dragon: ['#6b54ac', '#b39deb', '#342c61', '#f8e6ab'],
    steel: ['#71869b', '#cad8df', '#394858', '#fff1be'],
    dark: ['#55474d', '#a48a7a', '#2f303b', '#e7cf9f'],
    fairy: ['#bd7599', '#f5bfd7', '#683e68', '#fff3cb'],
  };
  const speciesPalettes = {
    Jayble: ['#4f79a6', '#e3ece1', '#34495c', '#c64f58'],
    Jayquill: ['#397e9c', '#b3e4e6', '#21445f', '#e8d590'],
    Jaystream: ['#285879', '#a8e3ed', '#1d354a', '#f0d071'],
    Kangol: ['#c65a39', '#f3bb76', '#59343a', '#ffe18b'],
    Flareroo: ['#c44a35', '#f2a15a', '#52343a', '#f4d379'],
    Flaresupial: ['#a83e32', '#ed9b52', '#3e3035', '#fff08c'],
    Bubbish: ['#5aa7d1', '#c8eef3', '#3a5468', '#d9bcf4'],
    Foamish: ['#58a5c4', '#dcf3ed', '#314e5b', '#f4fbff'],
    Jelluburst: ['#417ca7', '#c4e7ef', '#2e354e', '#efc9ef'],
    Lizrout: ['#6da94f', '#c2db7e', '#3b4e3a', '#f3d37e'],
    Thornko: ['#57883e', '#b4ce70', '#334236', '#d1aa5c'],
    Branack: ['#62764d', '#c6b685', '#3c4239', '#eee0ae'],
    Lovlittle: ['#ce7da5', '#f4c9de', '#623c62', '#fff0b0'],
    Malittle: ['#534765', '#b4a0d4', '#302c41', '#f0d7b6'],
  };
  const [base, light, ink, accent] = speciesPalettes[name] || palettes[species.type] || ['#8b8b8b', '#ddd', '#333', '#fff'];
  g.save();
  if (shiny) g.filter = 'hue-rotate(155deg) saturate(1.22) brightness(1.06)';
  drawCreaturePixelArt(g, name, pose, view, { base, light, ink, accent });
  g.restore();
  finishPixelSprite(c);
  return (spriteCache[cacheKey] = c);
}

const MAL_FACE_STYLES = Object.freeze({
  Seedkit: 'curious', Leafox: 'soft', Florion: 'dreamy',
  Cinderp: 'bold', Flamfox: 'bold', Blazion: 'fierce',
  Ripplet: 'sleepy', Wavepup: 'soft', Marinox: 'calm',
  Yapup: 'playful', Trailhound: 'brave', Bunnet: 'bright',
  Pufflet: 'round', Skylit: 'bright', Sparkit: 'curious', Voltuff: 'electric',
  Rocklit: 'sturdy', Cragmite: 'fierce', Mossit: 'sleepy',
  Glimmit: 'mystic', Astrin: 'mystic',
  Mothcinder: 'bright', Pyrewing: 'bold',
  Blobble: 'soft', Floatide: 'calm',
  Bramblet: 'wary', Thornox: 'fierce', Hushowl: 'sleepy',
  Kilnkit: 'playful', Ripfin: 'curious', Breezel: 'bright',
  Wispurr: 'mysterious', Starfox: 'mystic',
  Gearbit: 'mechanical', Latticebot: 'mechanical', Tuskvolt: 'fierce',
  Brackibud: 'curious', Puglow: 'brave', Glacub: 'soft',
  Hauntide: 'mysterious', Duskrowl: 'sharp', Ferrivine: 'sturdy',
  Drakindle: 'brave', Dunemole: 'sleepy', Faefern: 'dreamy',
  Grainper: 'curious', Wheafield: 'gentle',
  Rascoon: 'mischief', Racrash: 'brave',
  Jayble: 'playful', Jayquill: 'bright', Jaystream: 'sharp',
  Titone: 'sturdy', Rockage: 'fierce',
  Kangol: 'brave', Flareroo: 'playful', Flaresupial: 'fierce',
  Bubbish: 'round', Foamish: 'gentle', Jelluburst: 'dreamy',
  Lizrout: 'curious', Thornko: 'wary', Branack: 'sturdy',
  Lovlittle: 'dreamy', Malittle: 'mischief',
});

function drawCreaturePixelArt(canvasContext, name, pose, view, colors) {
  const g = canvasContext;
  const { base, light, ink, accent } = colors;
  g.clearRect(0, 0, 48, 48);
  g.save();
  g.scale(2, 2); // 24px logical canvas rendered as crisp 48px pixel art.
  g.lineJoin = 'miter';
  g.lineCap = 'square';
  const px = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const poly = (points, color, outline = ink, lineWidth = 1) => {
    g.beginPath();
    g.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    if (outline) {
      g.strokeStyle = outline;
      g.lineWidth = lineWidth;
      g.stroke();
    }
  };
  const oval = (x, y, rx, ry, color, outline = ink) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
    if (outline) {
      g.strokeStyle = outline;
      g.lineWidth = 1;
      g.stroke();
    }
  };
  const faceStyle = MAL_FACE_STYLES[name] || (
    ['psychic', 'ghost', 'fairy'].includes(MALS[name]?.type) ? 'dreamy'
      : ['fire', 'fighting', 'dark'].includes(MALS[name]?.type) ? 'bold'
        : ['rock', 'steel', 'ground'].includes(MALS[name]?.type) ? 'sturdy'
          : 'curious'
  );
  // Each species blinks on its own beat; its eye shape and highlights also match its temperament.
  const facePhase = (Math.floor(Number(pose) || 0) + (MALS[name]?.id || 0) * 3) % 8;
  const eye = (x, y, iris = '#202b3a') => {
    if (facePhase === 7) {
      px(x, y + 1, faceStyle === 'round' || faceStyle === 'dreamy' ? 3 : 2, 1, ink);
      return;
    }
    if (faceStyle === 'round' || faceStyle === 'soft' || faceStyle === 'gentle' || faceStyle === 'dreamy') {
      px(x, y, 3, 3, ink);
      px(x + 1, y + 1, 2, 2, iris);
      px(x + 1, y + 1, 1, 1, '#fff');
      if (faceStyle === 'dreamy' && facePhase === 3) px(x + 2, y - 1, 1, 1, '#fff4c7');
      return;
    }
    if (faceStyle === 'sleepy' || faceStyle === 'calm') {
      px(x, y, 3, 2, ink);
      px(x + 1, y + 1, 1, 1, iris);
      return;
    }
    if (faceStyle === 'sturdy' || faceStyle === 'fierce' || faceStyle === 'sharp' || faceStyle === 'wary') {
      px(x - 1, y, 3, 1, ink);
      px(x, y + 1, 2, 2, ink);
      px(x, y + 1, 1, 1, iris);
      if (faceStyle === 'fierce' || faceStyle === 'sharp') px(x - 1, y - 1, 3, 1, ink);
      return;
    }
    if (faceStyle === 'mechanical' || faceStyle === 'electric') {
      px(x, y, 3, 3, ink);
      px(x + 1, y + 1, 2, 1, faceStyle === 'electric' ? '#fff0a0' : '#8ce6db');
      px(x + 1, y, 1, 1, '#fff');
      return;
    }
    if (faceStyle === 'mischief' && x > 12) {
      px(x, y + 1, 3, 1, ink);
      px(x + 1, y, 1, 1, iris);
      return;
    }
    px(x, y, 2, 3, ink);
    px(x, y, 1, 2, iris);
    px(x, y, 1, 1, '#fff');
    if ((faceStyle === 'brave' || faceStyle === 'bold' || faceStyle === 'playful') && facePhase === 2) {
      px(x - 1, y - 1, 3, 1, ink);
    }
  };
  const face = (x = 12, y = 12, spacing = 5) => {
    if (view === 'back') {
      px(x - 4, y - 2, 8, 2, light);
      px(x - 3, y, 6, 2, base);
      return;
    }
    eye(x - spacing / 2 - 1, y);
    eye(x + spacing / 2 - 1, y);
    // Mouth shape and timing vary slightly by temperament; no sparkle effects.
    const mouthPhase = (pose + (MALS[name]?.id || 0)) % 4;
    if (faceStyle === 'mischief') {
      px(x - 1, y + 5, 3, 1, ink);
      px(x + 1, y + 5, 1, 1, light);
    } else if (faceStyle === 'sleepy' || faceStyle === 'calm') {
      px(x - 1, y + 5, 2, 1, ink);
    } else if (mouthPhase === 1 && ['playful','bright','curious','brave'].includes(faceStyle)) {
      px(x - 1, y + 5, 2, 2, ink);
      px(x, y + 6, 1, 1, '#f4b2a4');
    } else {
      px(x - 1, y + 5, 2, 1, ink);
    }
    if (['soft','gentle','dreamy','round'].includes(faceStyle)) {
      px(x - 4, y + 4, 2, 1, '#e88f93');
      px(x + 3, y + 4, 2, 1, '#e88f93');
    }
  };
  const legs = (xs, y = 17, color = base) => {
    for (const x of xs) {
      px(x, y, 3, 5, ink);
      px(x + 1, y, 2, 4, color);
      px(x - 1, y + 4, 4, 2, ink);
      px(x, y + 4, 3, 1, light);
    }
  };
  const tailFlick = pose % 4;
  const tailY = tailFlick === 0 ? 13 : tailFlick === 1 ? 11 : tailFlick === 2 ? 14 : 12;
  const canine = ['Seedkit','Leafox','Florion','Cinderp','Flamfox','Blazion','Ripplet','Wavepup','Marinox','Yapup','Trailhound','Breezel','Kilnkit'].includes(name);

  // Shared ground shadow and a strong silhouette make the sprite read at battle scale.
  oval(12, 22, 7, 1.1, '#263c3b66', null);

  if (canine || name === 'Tuskvolt' || name === 'Cragmite') {
    // Quadruped torso and haunches.
    poly([[3,15],[4,11],[7,9],[13,9],[17,11],[19,15],[17,19],[6,20],[3,18]], base);
    px(5, 13, 8, 2, light);
    px(7, 17, 8, 2, colors.ink === ink ? '#00000020' : ink);
    legs([5, 15], 17, base);

    if (name === 'Tuskvolt') {
      poly([[5,7],[8,4],[15,5],[19,10],[19,16],[15,19],[7,18],[4,14]], base);
      poly([[5,10],[2,7],[4,13]], light);
      poly([[17,11],[21,8],[20,15]], light);
      poly([[6,13],[3,11],[4,16]], '#fff0c5', ink);
      poly([[17,13],[20,11],[19,16]], '#fff0c5', ink);
      px(8, 8, 2, 2, accent); px(14, 8, 2, 2, accent);
      if (view !== 'back') { eye(8, 11); eye(15, 11); }
      px(10, 16, 4, 2, ink);
    } else if (name === 'Cragmite') {
      poly([[5,10],[8,6],[15,7],[19,12],[18,18],[6,20],[3,16]], base);
      poly([[10,13],[16,14],[18,16],[13,18],[9,16]], light, ink);
      px(17, 14, 3, 2, accent);
      px(3, 17, 3, 2, ink); px(18, 17, 3, 2, ink);
      if (view !== 'back') { eye(9, 11); px(15, 14, 2, 1, ink); }
      px(7, 19, 2, 2, light); px(15, 19, 2, 2, light);
    } else {
      // Long muzzle and upright ears differ by each starter line.
      if (name === 'Ripplet' || name === 'Wavepup' || name === 'Marinox') {
        poly([[5,9],[7,5],[10,8],[14,6],[18,10],[19,16],[16,19],[7,19],[4,15]], base);
        poly([[6,8],[4,4],[9,6]], accent);
        poly([[14,7],[18,3],[19,9]], light);
        px(7, 15, 8, 3, light);
        px(7, 18, 6, 1, accent);
        poly([[17,17],[20,14],[22,13],[21,18],[18,20]], accent);
        if (name === 'Marinox') {
          poly([[5,8],[6,3],[9,7]], light);
          poly([[12,7],[15,2],[17,8]], '#d9fbf2');
          px(6, 11, 2, 2, '#d9fbf2');
          px(16, 11, 2, 2, '#d9fbf2');
        }
      } else if (name === 'Cinderp' || name === 'Flamfox' || name === 'Blazion') {
        poly([[5,10],[6,5],[9,8],[12,4],[15,8],[19,9],[20,16],[16,19],[7,19],[4,15]], base);
        poly([[6,8],[5,2],[10,6]], light);
        poly([[13,7],[18,1],[18,8]], accent);
        poly([[17,15],[20,12],[22,7],[22,15],[19,20]], '#f26a36');
        poly([[19,15],[21,10],[21,16]], '#ffe78a', null);
        px(7, 12, 4, 2, light);
        if (name === 'Blazion') {
          poly([[5,11],[2,7],[6,8],[8,3],[11,8]], accent);
          poly([[13,8],[17,2],[18,9]], '#fff0a3');
          px(6, 18, 7, 2, '#f6b35e');
        }
      } else if (name === 'Breezel') {
        poly([[3,14],[7,10],[14,10],[18,13],[16,18],[6,18]], base);
        poly([[6,12],[6,5],[10,10]], light);
        poly([[12,10],[17,5],[17,12]], accent);
        poly([[17,15],[20,12],[23,11],[21,17],[18,19]], light);
        px(7, 15, 7, 2, light);
      } else if (name === 'Kilnkit') {
        poly([[5,10],[7,5],[10,8],[14,5],[18,10],[19,17],[15,20],[6,19],[3,15]], base);
        poly([[6,9],[5,3],[10,7]], accent);
        poly([[14,7],[19,3],[18,10]], accent);
        px(8, 14, 7, 4, light);
        px(10, 15, 3, 2, '#e7783e');
      } else {
        poly([[5,10],[7,7],[11,8],[14,6],[18,10],[18,17],[15,19],[7,19],[4,15]], base);
        poly([[6,10],[4,5],[9,8]], accent);
        poly([[13,8],[18,5],[18,11]], light);
        poly([[17,16],[20,14],[22,13],[21,18],[18,20]], accent);
        px(7, 12, 7, 3, light);
        if (name === 'Seedkit') {
          poly([[8,7],[6,2],[11,5]], '#6fbd57');
          poly([[11,6],[13,1],[15,6]], '#b6df76');
        } else if (name === 'Leafox') {
          poly([[4,9],[3,3],[8,7]], '#6db85b');
          poly([[8,7],[11,1],[14,7]], '#b6df76');
          poly([[14,8],[20,3],[19,10]], '#77bd58');
          px(6, 12, 10, 4, '#a8d875');
        } else if (name === 'Florion') {
          poly([[5,9],[3,4],[8,7]], '#6db85b');
          poly([[9,7],[10,1],[14,6]], '#c5e78a');
          poly([[15,8],[21,3],[19,10]], '#77bd58');
          px(7, 12, 9, 3, '#b4df7e');
          px(8, 14, 2, 2, '#f5d98d');
          px(14, 14, 2, 2, '#f5d98d');
        } else if (name === 'Yapup') {
          poly([[6,8],[3,5],[7,6],[9,3],[11,8]], base);
          poly([[13,8],[17,4],[18,10]], base);
          px(5, 13, 3, 2, accent);
          px(15, 12, 3, 2, accent);
        } else if (name === 'Flamfox') {
          poly([[5,8],[3,2],[9,6],[12,0],[15,7],[20,2],[19,10]], '#f0783d');
          poly([[19,16],[22,10],[23,16],[21,20]], '#f0783d');
          px(19, 14, 2, 3, '#ffe78a');
        } else if (name === 'Wavepup') {
          poly([[5,8],[3,3],[9,7]], '#a8e0e6');
          poly([[14,7],[19,2],[19,9]], '#d9fbf2');
          poly([[19,16],[22,13],[23,17],[20,20]], '#6cc4d3');
        } else if (name === 'Trailhound') {
          poly([[5,8],[2,5],[5,7],[8,3],[10,8]], '#8b684d');
          poly([[14,8],[18,4],[20,9]], '#a57c58');
          px(7, 17, 7, 2, '#d7ad63');
        }
      }
      if (view !== 'back') {
        if (name === 'Seedkit' || name === 'Florion' || name === 'Yapup') {
          eye(8, 11); eye(14, 11);
        } else {
          eye(8, 11); eye(14, 11);
        }
        px(11, 15, 3, 1, ink);
      } else {
        px(8, 8, 8, 7, accent);
        px(10, 9, 4, 5, light);
      }
    }
  } else if (name === 'Bramblet') {
    poly([[3,15],[4,11],[7,9],[14,8],[19,12],[20,17],[16,21],[6,20]], base);
    for (let i = 0; i < 6; i++) {
      const x = 4 + i * 3;
      poly([[x,11],[x+1,4+(i%2)*2],[x+3,11]], i % 2 ? '#a8d46e' : '#6cae55');
    }
    px(7, 13, 8, 4, light);
    legs([6,15], 18, base);
    if (view !== 'back') { eye(16, 13); px(19, 16, 2, 1, ink); }
  } else if (name === 'Mothcinder') {
    poly([[11,13],[4,5],[1,8],[3,17],[10,20]], base);
    poly([[13,13],[20,5],[23,8],[21,17],[14,20]], base);
    poly([[11,12],[5,8],[4,13],[10,18]], accent);
    poly([[13,12],[19,8],[20,13],[14,18]], light);
    oval(12, 14, 3, 7, ink, ink);
    oval(12, 14, 2, 6, base, null);
    px(10, 9, 4, 2, accent);
    poly([[10,8],[8,3],[10,5]], ink);
    poly([[14,8],[16,3],[14,5]], ink);
    if (view !== 'back') { eye(10, 10); eye(14, 10); }
  } else if (name === 'Blobble') {
    oval(12, 13, 8, 9, ink);
    oval(12, 13, 7, 8, base, null);
    px(7, 9, 5, 2, light); px(15, 15, 3, 2, accent);
    poly([[5,17],[2,20],[7,20]], light);
    poly([[18,17],[22,20],[17,20]], light);
    for (const [x,y] of [[4,5],[19,4],[21,10]]) {
      oval(x,y,1.5,1.5,accent,null); px(x-1,y-1,1,1,'#fff');
    }
    if (view !== 'back') { eye(9, 12); eye(14, 12); px(11,17,3,1,ink); }
  } else if (name === 'Sparkit') {
    poly([[5,16],[5,10],[8,7],[14,7],[18,12],[17,18],[10,21]], base);
    poly([[7,9],[4,2],[10,6]], accent);
    poly([[13,7],[18,1],[18,9]], light);
    poly([[16,18],[20,17],[22,14],[22,20],[18,22]], accent);
    px(7, 15, 7, 2, light);
    if (view !== 'back') { eye(9, 12); eye(14, 12); }
  } else if (name === 'Rocklit') {
    poly([[3,16],[4,9],[8,6],[16,7],[20,12],[19,19],[6,21]], ink);
    poly([[4,15],[6,9],[10,7],[16,9],[19,14],[16,19],[7,19]], base, null);
    poly([[7,10],[10,7],[15,9],[13,13],[8,14]], light, null);
    poly([[12,14],[16,11],[18,16],[14,18]], accent, null);
    px(6,20,5,2,ink); px(14,20,5,2,ink);
    if (view !== 'back') { eye(8, 14); eye(14, 14); }
  } else if (name === 'Pufflet') {
    poly([[11,12],[4,6],[2,12],[5,19],[11,17]], ink);
    poly([[13,12],[20,6],[22,12],[19,19],[13,17]], ink);
    poly([[11,12],[5,8],[5,15],[11,18]], base, null);
    poly([[13,12],[19,8],[19,15],[13,18]], light, null);
    oval(12, 14, 5, 6, ink, ink);
    oval(12, 14, 4, 5, base, null);
    poly([[9,10],[9,5],[12,8],[15,5],[15,10]], accent);
    if (view !== 'back') { eye(10, 12); eye(14, 12); poly([[11,16],[13,16],[12,19]], '#efb750', ink); }
    px(7, 20, 3, 2, ink); px(14, 20, 3, 2, ink);
  } else if (name === 'Glimmit') {
    poly([[5,11],[3,3],[10,8]], ink);
    poly([[14,8],[21,3],[19,12]], ink);
    poly([[6,10],[5,5],[10,9]], accent, null);
    poly([[14,9],[19,5],[18,10]], light, null);
    oval(12, 15, 7, 6, ink);
    oval(12, 15, 6, 5, base, null);
    px(6, 15, 3, 2, light);
    poly([[6,18],[2,20],[4,16]], accent);
    poly([[18,18],[22,20],[20,16]], accent);
    if (view !== 'back') { eye(9, 13); eye(14, 13); }
  } else if (name === 'Hushowl') {
    poly([[5,9],[4,1],[10,6],[14,6],[20,1],[19,10],[21,16],[17,21],[7,21],[3,16]], ink);
    poly([[6,9],[6,4],[10,8],[14,8],[18,4],[18,10],[20,16],[16,19],[8,19],[4,16]], base, null);
    oval(8, 12, 4, 5, light, ink); oval(16, 12, 4, 5, light, ink);
    if (view !== 'back') { eye(7, 11, '#a85d3b'); eye(15, 11, '#a85d3b'); poly([[10,16],[14,16],[12,19]], '#e3b052', ink); }
    poly([[5,20],[2,23],[9,21]], accent); poly([[15,21],[22,23],[19,20]], accent);
  } else if (name === 'Bunnet') {
    poly([[7,12],[5,1],[10,7],[12,11]], ink);
    poly([[13,11],[15,2],[20,0],[18,13]], ink);
    poly([[8,10],[7,3],[10,8]], '#eaa6a2', null);
    poly([[15,10],[17,3],[18,9]], '#eaa6a2', null);
    oval(12, 16, 7, 6, ink);
    oval(12, 16, 6, 5, base, null);
    px(7, 14, 3, 3, light);
    if (view !== 'back') { eye(9, 14); eye(14, 14); px(11,18,2,1,ink); }
    px(5,20,4,2,ink); px(15,20,4,2,ink);
  } else if (name === 'Mossit') {
    oval(12, 17, 6, 5, ink); oval(12, 17, 5, 4, base, null);
    poly([[2,12],[4,6],[9,3],[15,3],[20,7],[22,13],[17,14],[7,14]], ink);
    poly([[4,10],[6,6],[10,4],[15,5],[19,8],[20,11],[15,12],[7,12]], accent, null);
    px(7,7,5,2,light); px(14,8,3,2,'#d6e9a0');
    if (view !== 'back') { eye(9, 16); eye(14, 16); }
    px(7,21,3,2,ink); px(14,21,3,2,ink);
  } else if (name === 'Ripfin') {
    poly([[6,14],[1,7],[3,15],[1,22],[8,18]], ink);
    poly([[7,14],[3,8],[4,15],[3,20],[8,17]], accent, null);
    poly([[7,11],[10,5],[14,10],[18,10],[21,14],[17,19],[9,19],[5,15]], ink);
    poly([[8,12],[11,7],[14,11],[18,11],[20,14],[16,17],[9,17],[6,15]], base, null);
    poly([[12,11],[14,4],[18,10]], light);
    poly([[13,17],[17,22],[10,19]], accent);
    if (view !== 'back') { eye(16, 13); px(17,16,2,1,ink); }
  } else if (name === 'Gearbit') {
    poly([[4,14],[7,7],[12,5],[18,8],[21,14],[18,21],[6,21]], ink);
    poly([[6,14],[8,9],[12,7],[17,9],[19,14],[16,19],[8,19]], base, null);
    poly([[8,9],[12,6],[16,9],[15,14],[9,14]], accent);
    px(10, 8, 4, 2, light);
    px(3, 13, 3, 2, ink); px(19,13,3,2,ink);
    px(6,20,2,3,ink); px(16,20,2,3,ink);
    poly([[8,7],[6,2],[10,6]], ink); poly([[15,6],[19,2],[18,8]], ink);
    if (view !== 'back') { eye(9, 13); eye(14, 13); }
    px(11,16,3,1,light);
  } else if (name === 'Wispurr') {
    poly([[4,14],[5,7],[9,3],[12,8],[16,3],[20,8],[20,17],[16,21],[6,20]], ink);
    poly([[6,14],[7,8],[10,6],[12,10],[15,6],[18,9],[18,16],[15,19],[7,18]], base, null);
    poly([[4,18],[1,21],[6,20],[8,18]], accent);
    poly([[18,18],[22,21],[21,15]], light);
    px(7, 12, 3, 3, light); px(14,12,3,3,light);
    if (view !== 'back') { eye(8, 12, '#d9d2ff'); eye(15,12,'#d9d2ff'); }
  } else if (name === 'Latticebot') {
    poly([[5,7],[8,3],[16,3],[20,8],[20,18],[16,21],[7,21],[3,17],[3,10]], ink);
    poly([[6,8],[9,5],[15,5],[18,9],[18,17],[15,19],[8,19],[5,16],[5,10]], base, null);
    px(7, 8, 10, 8, '#b7d0ca');
    px(8, 10, 3, 3, accent); px(14,10,3,3,accent);
    px(9, 15, 6, 1, ink);
    px(1, 11, 3, 3, light); px(20, 11, 3, 3, light);
    px(8, 21, 3, 2, ink); px(14,21,3,2,ink);
    px(11, 1, 2, 4, accent); px(10,0,4,2,light);
  } else if (name === 'Skylit' || name === 'Pyrewing') {
    const flameWing = name === 'Pyrewing';
    const wing = flameWing ? '#e87945' : '#9ad8e8';
    poly([[11,13],[3,6],[1,9],[5,17],[11,19]], ink);
    poly([[13,13],[21,6],[23,9],[19,17],[13,19]], ink);
    poly([[11,13],[4,8],[5,14],[11,18]], wing, null);
    poly([[13,13],[20,8],[19,14],[13,18]], flameWing ? '#ffbd69' : '#d8f0e9', null);
    oval(12, 15, 4, 6, ink);
    oval(12, 15, 3, 5, base, null);
    poly([[10,9],[8,4],[12,7],[15,3],[15,10]], accent);
    if (view !== 'back') {
      eye(10, 13);
      poly([[14,15],[18,16],[14,17]], '#e7ac55', ink);
    }
    px(8, 20, 3, 2, ink); px(13, 20, 3, 2, ink);
  } else if (name === 'Voltuff') {
    poly([[4,15],[5,10],[8,8],[15,9],[19,13],[18,18],[7,20]], ink);
    poly([[6,15],[7,11],[10,10],[15,11],[17,14],[16,18],[8,18]], base, null);
    poly([[6,10],[4,4],[10,8]], accent);
    poly([[14,9],[19,3],[18,11]], light);
    poly([[5,15],[2,12],[4,17]], '#fff0a0', null);
    poly([[16,15],[21,12],[19,17]], '#fff0a0', null);
    if (view !== 'back') { eye(9, 12); eye(14, 12); }
    legs([7, 15], 18, base);
  } else if (name === 'Astrin' || name === 'Starfox') {
    const evolved = name === 'Starfox';
    poly([[5,15],[5,10],[8,8],[14,8],[18,12],[18,18],[7,20]], ink);
    poly([[7,15],[7,11],[10,10],[14,10],[17,13],[16,18],[8,18]], base, null);
    poly([[6,9],[4,3],[10,7],[12,1],[15,8],[19,3],[18,10]], accent);
    poly([[4,16],[1,13],[3,18],[7,19]], light);
    poly([[17,17],[21,14],[23,15],[20,20]], accent);
    if (view !== 'back') {
      eye(9, 12, '#a8e8ff'); eye(14, 12, '#a8e8ff');
      px(10, 16, 4, 1, ink);
    } else {
      px(8, 11, 8, 5, accent); px(10, 12, 4, 3, light);
    }
    if (evolved) {
    }
  } else if (name === 'Floatide') {
    oval(12, 13, 8, 8, ink);
    oval(12, 12, 7, 7, base, null);
    poly([[5,17],[4,22],[8,18]], accent);
    poly([[11,18],[12,23],[14,18]], light);
    poly([[18,17],[21,21],[18,19]], accent);
    px(8, 8, 4, 2, light); px(15, 13, 3, 2, accent);
    if (view !== 'back') { eye(9, 11, '#efffff'); eye(14, 11, '#efffff'); }
  } else if (name === 'Thornox') {
    poly([[3,15],[4,10],[8,8],[16,9],[20,14],[18,20],[6,20]], ink);
    poly([[5,15],[7,11],[10,10],[16,11],[18,15],[16,18],[7,18]], base, null);
    for (let i = 0; i < 5; i++) {
      const x = 5 + i * 3;
      poly([[x,11],[x + 1,5 + (i % 2) * 2],[x + 3,11]], i % 2 ? light : accent, ink);
    }
    poly([[5,9],[3,4],[9,8]], accent);
    poly([[16,10],[20,5],[19,12]], light);
    if (view !== 'back') { eye(9, 13); eye(14, 13); }
    legs([6, 15], 18, base);
  } else if (name === 'Blazion' || name === 'Florion' || name === 'Marinox') {
    // Evolution silhouettes have broader shoulders, taller crests and layered markings.
    if (name === 'Florion') {
      poly([[3,16],[5,10],[8,8],[14,8],[18,12],[20,17],[16,21],[6,21]], ink);
      poly([[5,15],[7,11],[10,10],[15,10],[18,14],[17,19],[7,19]], base, null);
      poly([[5,10],[2,4],[8,7],[10,2],[13,8],[18,2],[20,9]], '#8bc866');
      px(6, 13, 9, 4, light); px(8,15,3,2,accent); px(14,14,3,2,'#d8ed9b');
      poly([[17,16],[21,12],[23,14],[21,20]], accent);
    } else if (name === 'Blazion') {
      poly([[3,15],[6,8],[12,7],[17,9],[20,15],[17,21],[6,20]], ink);
      poly([[5,15],[8,10],[13,9],[17,12],[18,17],[15,19],[7,19]], base, null);
      poly([[5,10],[3,3],[9,7],[11,1],[15,8],[20,3],[19,11]], '#f0783d');
      px(7, 12, 8, 3, light); px(9, 15, 4, 2, '#ffe49a');
      poly([[17,17],[20,13],[23,8],[22,17],[19,22]], '#f0783d');
      poly([[20,16],[22,11],[22,18]], '#fff0a0', null);
    } else {
      poly([[3,15],[6,9],[11,7],[17,10],[20,16],[16,21],[6,20]], ink);
      poly([[5,15],[8,11],[12,9],[16,12],[18,17],[15,19],[7,19]], base, null);
      poly([[6,9],[4,2],[10,7],[13,1],[16,8],[20,4],[20,11]], '#a8e0e6');
      px(7, 12, 8, 3, light); px(9,15,5,2,accent);
      poly([[17,16],[20,12],[23,13],[21,19]], '#6cc4d3');
    }
    if (view !== 'back') { eye(8, 12); eye(14,12); px(11,16,3,1,ink); }
    else { px(8,10,8,7,accent); px(10,11,4,4,light); }
  } else if (name === 'Grainper') {
    poly([[7,12],[4,9],[3,12],[7,16]], ink);
    poly([[17,12],[20,9],[21,12],[17,16]], ink);
    poly([[8,12],[5,10],[5,12],[8,15]], light, null);
    poly([[16,12],[19,10],[19,12],[16,15]], accent, null);
    oval(12, 14, 5, 6, ink);
    oval(12, 14, 4, 5, base, null);
    poly([[9,9],[7,5],[9,7],[10,4],[11,9]], ink);
    poly([[13,9],[14,4],[15,7],[17,5],[16,10]], ink);
    poly([[8,7],[7,4],[10,6]], '#9ac95b');
    poly([[14,6],[17,3],[16,7]], '#c5df7c');
    if (view !== 'back') {
      eye(9, 12, '#5c4d2e'); eye(14, 12, '#5c4d2e');
      px(11, 16, 2, 1, ink);
    }
    for (const x of [7, 11, 15]) {
      px(x, 18, 1, 2, ink);
      px(x - 1, 19, 2, 1, accent);
    }
  } else if (name === 'Wheafield') {
    poly([[6,13],[2,9],[3,17],[7,19]], ink);
    poly([[18,13],[22,9],[21,17],[17,19]], ink);
    poly([[7,13],[4,11],[5,16],[8,17]], '#8cc35a', null);
    poly([[17,13],[20,11],[19,16],[16,17]], light, null);
    poly([[7,12],[8,9],[10,8],[14,8],[16,10],[17,16],[15,20],[9,20],[7,17]], ink);
    poly([[8,13],[9,10],[11,9],[14,9],[15,12],[15,18],[10,19],[8,16]], base, null);
    poly([[8,9],[5,3],[10,7],[12,1],[14,7],[19,3],[16,10]], '#80b94e');
    poly([[9,12],[6,10],[8,15]], accent, null);
    poly([[15,12],[18,10],[16,15]], '#b6d971', null);
    if (view !== 'back') {
      px(9, 12, 2, 1, ink); px(14, 12, 2, 1, ink);
      px(11, 15, 3, 1, ink);
    } else {
      px(9, 11, 6, 6, accent); px(10, 12, 4, 4, light);
    }
    px(9, 19, 2, 4, ink); px(14, 19, 2, 4, ink);
    px(8, 22, 4, 1, ink); px(13, 22, 4, 1, ink);
  } else if (name === 'Rascoon') {
    poly([[17,16],[20,13],[23,15],[22,20],[18,21]], ink);
    poly([[19,15],[22,15],[21,17],[19,17]], light, null);
    poly([[19,19],[22,18],[21,20],[19,20]], light, null);
    oval(12, 17, 5, 5, ink);
    oval(12, 17, 4, 4, base, null);
    poly([[7,11],[6,6],[10,9]], ink);
    poly([[14,9],[18,6],[17,12]], ink);
    poly([[8,10],[7,7],[10,9]], accent, null);
    poly([[14,9],[17,7],[16,11]], accent, null);
    oval(12, 12, 7, 6, ink);
    oval(12, 12, 6, 5, base, null);
    poly([[6,11],[9,10],[11,12],[14,10],[18,11],[16,14],[13,13],[10,14],[7,13]], '#423b3d', null);
    oval(12, 14, 3, 2, light, null);
    if (view !== 'back') {
      eye(9, 11, '#8e6d44'); eye(14, 11, '#8e6d44');
      px(11, 14, 2, 1, ink);
    }
    px(8, 20, 2, 2, ink); px(14, 20, 2, 2, ink);
    px(9, 20, 1, 1, light); px(14, 20, 1, 1, light);
  } else if (name === 'Racrash') {
    poly([[16,15],[19,11],[23,12],[23,20],[18,22],[16,19]], ink);
    poly([[19,13],[22,13],[22,16],[19,16]], light, null);
    poly([[18,18],[22,17],[21,20],[18,20]], light, null);
    poly([[5,15],[6,10],[9,8],[15,8],[18,12],[19,18],[16,21],[7,21],[4,18]], ink);
    poly([[7,15],[8,11],[10,10],[15,10],[17,14],[17,18],[15,19],[8,19],[6,17]], base, null);
    poly([[7,10],[5,4],[10,8]], ink);
    poly([[14,8],[19,3],[18,11]], ink);
    poly([[8,10],[6,6],[10,9]], accent, null);
    poly([[15,8],[18,5],[17,10]], light, null);
    poly([[6,12],[9,11],[11,13],[14,11],[18,13],[16,15],[13,14],[10,16],[7,15]], '#312f39', null);
    poly([[8,16],[11,15],[14,16],[13,18],[9,18]], light, null);
    if (view !== 'back') {
      px(9, 12, 2, 1, '#f2d89a'); px(14, 12, 2, 1, '#f2d89a');
      px(11, 17, 2, 1, ink);
    } else {
      poly([[8,11],[15,11],[17,18],[9,19]], accent, null);
      px(10, 12, 4, 5, light);
    }
    px(7, 20, 3, 3, ink); px(14, 20, 3, 3, ink);
  } else if (name === 'Jayble') {
    poly([[8,15],[3,11],[3,17],[9,19]], ink);
    poly([[8,15],[4,13],[5,17],[9,18]], accent, null);
    poly([[7,13],[4,7],[9,10],[11,6],[13,11],[17,8],[16,14]], ink);
    oval(12, 15, 6, 7, ink);
    oval(12, 15, 5, 6, base, null);
    poly([[8,13],[6,10],[8,11],[10,9],[11,13]], light, null);
    poly([[13,13],[16,10],[17,13],[15,16]], '#bf4d58', null);
    if (view !== 'back') {
      eye(9, 13, '#243949');
      poly([[13,15],[18,15],[16,17],[14,17]], '#d9aa54', ink);
      poly([[13,17],[16,17],[15,19],[12,18]], '#b98039', ink);
    }
    px(8, 20, 1, 2, ink); px(14, 20, 1, 2, ink);
    poly([[7,22],[10,22],[9,23],[7,23]], '#d7aa55', ink);
    poly([[13,22],[16,22],[16,23],[14,23]], '#d7aa55', ink);
    px(7, 23, 1, 1, '#f0d47a'); px(9, 23, 1, 1, '#f0d47a');
    px(14, 23, 1, 1, '#f0d47a'); px(16, 23, 1, 1, '#f0d47a');
  } else if (name === 'Jayquill') {
    poly([[5,14],[2,9],[2,16],[7,18]], ink);
    poly([[6,13],[3,10],[4,15],[7,16]], '#e6cb81', null);
    poly([[8,13],[3,8],[4,14],[8,18]], '#4e9bb1', ink);
    poly([[16,13],[21,8],[20,15],[16,18]], '#a8dfe4', ink);
    oval(12, 15, 5, 7, ink);
    oval(12, 15, 4, 6, base, null);
    poly([[8,12],[7,7],[10,10],[12,5],[14,10],[18,6],[16,13]], ink);
    poly([[9,12],[8,8],[11,11],[12,7],[14,11],[17,8],[15,13]], accent, null);
    if (view !== 'back') {
      eye(9, 12, '#163847');
      poly([[13,14],[18,14],[16,16],[14,16]], '#e2c36d', ink);
      poly([[13,16],[16,16],[15,18],[12,17]], '#b78945', ink);
    }
    poly([[9,20],[8,23],[11,22]], '#d9ac58', ink);
    poly([[14,20],[13,22],[16,23]], '#d9ac58', ink);
    px(8, 23, 1, 1, '#f0d47a'); px(10, 23, 1, 1, '#f0d47a');
    px(13, 22, 1, 1, '#f0d47a'); px(15, 23, 1, 1, '#f0d47a');
  } else if (name === 'Jaystream') {
    poly([[6,15],[1,8],[2,16],[8,19]], ink);
    poly([[6,14],[2,10],[4,16],[8,17]], '#e7cc7c', null);
    poly([[9,13],[1,6],[2,13],[8,19]], ink);
    poly([[15,13],[23,5],[22,14],[16,19]], ink);
    poly([[9,14],[3,8],[4,14],[9,18]], '#61a9bd', null);
    poly([[15,14],[21,8],[20,14],[15,18]], '#9ce0e7', null);
    oval(12, 15, 5, 7, ink);
    oval(12, 15, 4, 6, base, null);
    poly([[8,12],[6,6],[10,10],[12,3],[14,10],[18,5],[16,13]], ink);
    poly([[9,11],[8,7],[11,10],[12,5],[14,10],[16,7],[15,12]], accent, null);
    poly([[16,17],[20,16],[22,20],[17,19]], light, ink);
    if (view !== 'back') {
      eye(9, 12, '#17364b');
      poly([[13,14],[19,14],[16,17],[14,16]], '#e5c46d', ink);
      poly([[13,16],[16,17],[15,19],[12,18]], '#b78945', ink);
    }
    px(8, 21, 1, 2, ink); px(15, 21, 1, 2, ink);
    poly([[7,23],[10,23],[9,24],[7,24]], '#d4a654', ink);
    poly([[14,23],[17,23],[17,24],[15,24]], '#d4a654', ink);
    px(7, 24, 1, 1, '#f0d47a'); px(9, 24, 1, 1, '#f0d47a');
    px(15, 24, 1, 1, '#f0d47a'); px(17, 24, 1, 1, '#f0d47a');
  } else if (name === 'Titone') {
    poly([[5,16],[4,11],[7,8],[16,8],[20,12],[19,19],[15,21],[7,20]], ink);
    poly([[7,15],[7,11],[9,9],[15,10],[18,13],[17,18],[14,19],[8,18]], base, null);
    poly([[5,11],[3,5],[8,8],[10,3],[13,8],[17,4],[18,11]], ink);
    poly([[6,10],[5,7],[8,9],[10,5],[12,9],[16,6],[16,10]], light, null);
    poly([[7,16],[10,14],[12,16],[15,14],[17,16],[15,18],[9,18]], accent, null);
    if (view !== 'back') {
      poly([[8,12],[11,12],[10,13]], '#f1dda8', ink);
      poly([[14,12],[17,12],[16,13]], '#f1dda8', ink);
      px(11, 16, 3, 1, ink);
    } else {
      px(8, 11, 8, 6, accent); px(10, 12, 4, 3, light);
    }
    px(7, 19, 3, 3, ink); px(15, 19, 3, 3, ink);
  } else if (name === 'Rockage') {
    poly([[2,16],[4,10],[8,7],[16,8],[21,12],[22,19],[17,22],[6,21]], ink);
    poly([[4,15],[7,10],[10,9],[16,10],[19,14],[19,18],[15,20],[7,19]], base, null);
    poly([[3,11],[2,5],[8,8],[10,2],[13,8],[17,3],[18,10],[22,8],[21,14]], ink);
    poly([[5,10],[4,7],[8,9],[10,4],[13,9],[16,5],[17,11],[20,10],[19,13]], light, null);
    poly([[5,15],[8,12],[11,14],[14,11],[18,14],[16,17],[9,17]], accent, ink);
    px(8, 18, 3, 2, '#91816c'); px(14, 18, 3, 2, '#91816c');
    if (view !== 'back') {
      poly([[8,12],[11,12],[10,13]], '#d8c59d', ink);
      poly([[14,12],[17,12],[16,13]], '#d8c59d', ink);
      px(11, 16, 4, 1, ink);
    } else {
      poly([[7,10],[17,10],[19,18],[8,19]], accent, ink);
      px(10, 11, 5, 5, light);
    }
    px(5, 20, 3, 2, ink); px(16, 20, 4, 2, ink);
  } else if (name === 'Kangol') {
    poly([[7,17],[3,17],[1,20],[3,22],[8,20]], ink);
    poly([[3,19],[2,21],[5,21],[8,19]], accent, null);
    oval(12, 18, 5, 4, ink); oval(12, 18, 4, 3, base, null);
    oval(12, 12, 7, 7, ink); oval(12, 12, 6, 6, base, null);
    poly([[7,9],[4,0],[8,2],[11,8]], ink);
    poly([[13,8],[17,0],[20,2],[17,10]], ink);
    poly([[7,7],[5,2],[8,5]], light, null);
    poly([[14,7],[18,2],[16,8]], light, null);
    poly([[7,14],[9,15],[8,18],[6,17]], ink);
    poly([[17,14],[15,15],[16,18],[18,17]], ink);
    poly([[8,16],[11,17],[12,16],[13,17],[16,16],[15,19],[12,20],[9,19]], light, ink);
    if (view !== 'back') {
      eye(8, 10, '#594239'); eye(15, 10, '#594239');
      px(11, 14, 2, 1, ink);
      px(6, 14, 2, 1, '#e99a92'); px(17, 14, 2, 1, '#e99a92');
    } else {
      px(8, 9, 8, 7, light);
      px(10, 17, 4, 2, accent);
    }
    px(8, 21, 4, 2, ink); px(14, 21, 4, 2, ink);
    px(9, 21, 2, 1, light); px(15, 21, 2, 1, light);
  } else if (name === 'Flareroo') {
    poly([[15,17],[20,15],[23,17],[22,20],[18,20]], ink);
    poly([[19,17],[22,17],[21,19],[19,19]], accent, null);
    poly([[8,13],[7,8],[10,6],[15,7],[18,12],[17,19],[8,20],[5,17]], ink);
    poly([[9,13],[9,9],[11,8],[14,9],[16,13],[15,18],[9,18]], base, null);
    poly([[7,9],[5,1],[9,4],[12,8]], ink);
    poly([[14,8],[19,1],[19,9]], ink);
    poly([[7,6],[6,3],[9,6]], accent, null);
    poly([[15,7],[18,3],[17,8]], light, null);
    poly([[8,14],[5,13],[4,16],[8,17]], ink);
    poly([[16,14],[19,12],[20,15],[17,17]], ink);
    poly([[17,17],[20,14],[23,9],[22,17],[19,21]], accent);
    poly([[20,16],[22,12],[21,17]], '#fff0a0', null);
    if (view !== 'back') {
      px(9, 11, 3, 1, ink); px(14, 11, 3, 1, ink);
      px(11, 15, 3, 1, ink);
    } else {
      poly([[9,10],[15,10],[16,17],[9,18]], accent, ink);
      px(10, 11, 4, 4, light);
    }
    px(8, 20, 3, 3, ink); px(15, 20, 3, 3, ink);
  } else if (name === 'Flaresupial') {
    poly([[9,17],[3,16],[1,20],[3,23],[8,21],[11,19]], ink);
    poly([[3,19],[2,21],[5,22],[9,19]], accent, null);
    poly([[8,11],[7,5],[10,3],[15,5],[18,11],[17,18],[15,21],[8,20],[6,16]], ink);
    poly([[9,11],[9,7],[11,6],[14,7],[16,12],[15,18],[10,19],[8,16]], base, null);
    poly([[7,8],[4,0],[9,3],[12,7]], ink);
    poly([[14,7],[19,0],[20,3],[18,10]], ink);
    poly([[7,6],[5,2],[9,5]], light, null);
    poly([[15,6],[18,2],[17,8]], accent, null);
    poly([[7,13],[4,11],[3,14],[8,16]], ink);
    poly([[17,13],[20,10],[21,13],[17,16]], ink);
    poly([[8,16],[16,16],[15,19],[9,19]], accent, ink);
    poly([[17,17],[20,14],[23,8],[22,18],[19,22]], '#f0783d');
    poly([[20,17],[22,12],[21,18]], '#fff0a0', null);
    if (view !== 'back') {
      px(9, 9, 3, 1, ink); px(14, 9, 3, 1, ink);
      px(11, 13, 3, 1, ink);
    } else {
      px(9, 9, 7, 9, accent);
      px(10, 10, 5, 6, light);
    }
    px(7, 20, 4, 3, ink); px(14, 20, 4, 3, ink);
  } else if (name === 'Bubbish') {
    poly([[5,14],[3,17],[4,20],[6,18]], ink);
    poly([[19,14],[21,17],[20,20],[18,18]], ink);
    oval(12, 11, 8, 7, ink); oval(12, 11, 7, 6, base, null);
    for (const [x, y, rx, ry] of [[6,9,3,3],[10,6,4,3],[15,7,4,3],[19,10,3,3]]) {
      oval(x, y, rx, ry, light, ink);
    }
    // A curled crown bubble and thick scalloped collar distinguish the jelly body.
    poly([[10,7],[10,4],[12,3],[14,4],[14,6],[12,7],[11,6],[12,5]], accent, ink);
    poly([[6,13],[8,15],[10,14],[12,16],[14,14],[16,15],[19,13],[18,18],[15,19],[13,18],[11,20],[8,18],[6,19]], light, ink);
    poly([[8,18],[9,20],[8,23],[7,22]], base, ink);
    poly([[11,18],[12,20],[11,24],[10,23]], accent, ink);
    poly([[14,18],[15,20],[14,23],[13,22]], base, ink);
    poly([[17,18],[18,20],[17,23],[16,22]], accent, ink);
    if (view !== 'back') {
      eye(8, 10, '#274d63'); eye(15, 10, '#274d63');
      oval(12, 13, 2, 1, ink, null);
      px(5, 12, 2, 1, '#e99a92'); px(17, 12, 2, 1, '#e99a92');
    } else {
      oval(12, 11, 5, 6, accent, ink);
      px(10, 9, 4, 4, light);
    }
  } else if (name === 'Foamish') {
    poly([[6,16],[3,20],[5,22],[9,18]], ink);
    poly([[18,16],[21,20],[19,22],[15,18]], ink);
    oval(12, 12, 7, 6, ink); oval(12, 12, 6, 5, base, null);
    for (const [x, y, rx, ry] of [[6,10,3,3],[10,7,4,3],[15,8,4,3],[19,11,3,3]]) {
      oval(x, y, rx, ry, light, ink);
    }
    poly([[10,8],[11,4],[13,6],[15,2],[16,8]], accent);
    poly([[6,15],[8,17],[7,20],[5,19]], light);
    poly([[18,15],[16,18],[17,21],[20,19]], accent);
    poly([[8,18],[5,22],[8,22]], base);
    poly([[16,18],[19,22],[16,22]], base);
    if (view !== 'back') {
      eye(9, 11, '#244c61'); eye(14, 11, '#244c61');
      px(11, 15, 3, 1, ink);
    } else {
      poly([[8,10],[16,10],[17,17],[8,17]], accent, ink);
      px(10, 11, 4, 4, light);
    }
  } else if (name === 'Jelluburst') {
    poly([[4,14],[1,18],[2,21],[5,19],[7,16]], ink);
    poly([[20,14],[23,18],[22,21],[19,19],[17,16]], ink);
    poly([[5,12],[3,9],[6,9],[5,6],[9,7],[10,4],[13,6],[16,3],[17,7],[21,6],[19,10],[22,12],[19,15],[6,15]], ink);
    poly([[6,11],[5,9],[8,9],[8,7],[11,8],[13,5],[15,8],[17,6],[18,9],[20,8],[18,12],[17,14],[7,14]], base, null);
    poly([[7,15],[9,15],[8,21],[6,23],[5,22]], light);
    poly([[10,15],[12,15],[12,22],[10,24],[9,22]], accent);
    poly([[14,15],[16,15],[17,22],[15,24],[14,21]], light);
    poly([[18,15],[20,15],[22,20],[20,22],[18,20]], accent);
    if (view !== 'back') {
      eye(9, 10, '#29384f'); eye(15, 10, '#29384f');
      poly([[10,13],[15,13],[13,15],[11,15]], ink, null);
    } else {
      poly([[8,9],[17,9],[19,15],[7,15]], accent, ink);
      px(10, 10, 5, 3, light);
    }
  } else if (name === 'Lizrout') {
    poly([[7,17],[3,18],[1,21],[4,22],[9,20]], ink);
    poly([[4,20],[2,21],[6,21],[9,19]], accent, null);
    poly([[7,12],[8,9],[14,9],[17,13],[16,19],[8,20],[6,17]], ink);
    poly([[8,12],[10,10],[14,10],[16,13],[15,18],[9,18],[7,16]], base, null);
    poly([[5,11],[3,7],[5,5],[7,9],[9,7],[11,9],[14,7],[18,10],[17,13]], ink);
    poly([[5,10],[4,7],[6,7],[8,10],[10,8],[12,10],[15,8],[17,10],[15,12]], light, null);
    poly([[8,13],[5,14],[4,17],[8,16]], ink);
    poly([[15,13],[18,13],[20,16],[16,16]], ink);
    poly([[16,15],[20,16],[23,19],[22,21],[18,20],[15,18]], ink);
    poly([[20,18],[22,19],[22,20],[19,19]], accent, null);
    if (view !== 'back') {
      eye(8, 11, '#314338'); eye(14, 11, '#314338');
      poly([[15,14],[20,15],[18,17],[15,16]], '#d2ad64', ink);
    } else {
      poly([[9,10],[15,10],[17,18],[9,18]], accent, ink);
      px(10, 11, 4, 5, light);
    }
    px(8, 19, 3, 3, ink); px(14, 19, 3, 3, ink);
  } else if (name === 'Thornko') {
    poly([[15,16],[19,16],[22,18],[23,21],[20,20],[17,19]], ink);
    poly([[19,18],[22,19],[21,20],[18,19]], accent, null);
    poly([[7,13],[7,8],[10,5],[15,6],[18,11],[17,18],[15,20],[8,20],[6,17]], ink);
    poly([[9,12],[9,8],[11,7],[14,8],[16,12],[15,18],[9,18]], base, null);
    poly([[6,8],[4,1],[8,4],[11,2],[12,0],[14,4],[18,1],[17,8]], ink);
    poly([[7,7],[5,3],[9,5],[11,3],[12,2],[14,6],[17,3],[16,8]], light, null);
    poly([[7,13],[4,11],[3,16],[8,16]], accent);
    poly([[17,13],[20,11],[21,16],[17,16]], light);
    poly([[8,15],[10,16],[9,19],[7,18]], ink);
    poly([[16,15],[18,16],[17,19],[15,18]], ink);
    if (view !== 'back') {
      px(9, 10, 3, 2, ink); px(14, 10, 3, 2, ink);
      px(11, 14, 3, 1, ink);
    } else {
      poly([[9,9],[15,9],[16,18],[9,18]], accent, ink);
      px(10, 10, 4, 5, light);
    }
    px(8, 20, 3, 3, ink); px(15, 20, 3, 3, ink);
  } else if (name === 'Branack') {
    poly([[5,16],[2,15],[0,17],[3,19],[8,18]], ink);
    poly([[2,17],[4,18],[8,17]], accent, null);
    poly([[3,15],[5,10],[9,9],[16,10],[19,14],[18,19],[14,21],[6,20]], ink);
    poly([[5,15],[7,11],[10,10],[15,11],[17,14],[16,18],[13,19],[7,18]], base, null);
    poly([[5,11],[4,7],[7,9],[9,4],[12,9],[15,6],[18,12]], ink);
    poly([[6,10],[6,8],[8,9],[9,6],[11,10],[14,8],[16,11]], light, null);
    poly([[15,13],[20,12],[23,14],[22,16],[17,16]], accent, ink);
    poly([[16,14],[21,14],[23,15],[20,17],[16,16]], light, null);
    px(4, 18, 3, 4, ink); px(15, 19, 3, 3, ink);
    poly([[18,18],[21,17],[23,19],[21,21],[18,20]], ink);
    if (view !== 'back') {
      px(9, 11, 3, 1, ink); px(14, 12, 3, 1, ink);
      px(20, 14, 1, 1, ink);
    } else {
      poly([[7,10],[16,11],[18,18],[8,18]], accent, ink);
      px(10, 12, 5, 4, light);
    }
    px(5, 21, 4, 2, ink); px(14, 21, 4, 2, ink);
  } else if (name === 'Lovlittle') {
    // Lovlittle: soft, rounded fairy silhouette with long petal-like ears
    // and a prominent heart-shaped chest ruff.
    poly([[5,14],[2,10],[2,6],[5,7],[9,11],[10,14]], ink);
    poly([[19,14],[22,10],[22,6],[19,7],[15,11],[14,14]], ink);
    poly([[4,9],[4,7],[6,9],[8,12],[6,11]], light, null);
    poly([[20,9],[20,7],[18,9],[16,12],[18,11]], light, null);
    // round head and compact body
    oval(12, 13, 7, 6, ink);
    oval(12, 13, 6, 5, base, null);
    poly([[7,10],[6,7],[9,8],[10,5],[12,8],[14,5],[15,8],[18,7],[17,11]], ink);
    poly([[8,9],[8,8],[10,8],[11,6],[12,9],[14,6],[15,9],[17,8],[16,10]], light, null);
    // layered heart ruff: broad lobes and a pointed lower tip
    poly([[6,15],[8,14],[11,15],[12,17],[13,15],[16,14],[18,16],[17,19],[12,23],[7,19]], ink);
    poly([[7,16],[9,15],[11,16],[12,18],[13,16],[15,15],[17,16],[16,19],[12,22],[8,19]], accent, null);
    px(9, 16, 2, 1, light); px(13, 16, 2, 1, light);
    if (view !== 'back') {
      eye(9, 11, '#69465f'); eye(14, 11, '#69465f');
      px(11, 14, 2, 1, ink);
      px(8, 13, 1, 1, '#f3a8c5'); px(15, 13, 1, 1, '#f3a8c5');
    } else {
      // visible back-of-head marking and the full heart ruff from behind
      poly([[8,10],[16,10],[18,15],[12,19],[6,15]], light, ink);
      px(10, 11, 4, 3, base);
      poly([[7,16],[11,16],[12,18],[13,16],[17,16],[16,19],[12,22],[8,19]], accent, ink);
    }
    px(7, 20, 3, 2, ink); px(14, 20, 3, 2, ink);
    px(8, 20, 2, 1, light); px(14, 20, 2, 1, light);
  } else if (name === 'Malittle') {
    // Malittle: compact shadow-spirit body, jagged ghost crown,
    // wispy side-flames and a clearly readable glowing chest jewel.
    poly([[7,14],[4,16],[2,20],[4,22],[8,19],[9,16]], ink);
    poly([[17,14],[20,16],[22,20],[20,22],[16,19],[15,16]], ink);
    poly([[4,19],[6,17],[7,18],[5,21]], base, null);
    poly([[20,19],[18,17],[17,18],[19,21]], base, null);
    // crown silhouette
    poly([[5,14],[3,10],[6,10],[4,5],[9,8],[12,2],[14,7],[19,4],[17,9],[21,8],[18,13],[17,17],[7,17]], ink);
    poly([[7,13],[6,10],[8,10],[7,7],[10,9],[12,5],[14,9],[18,7],[16,11],[19,10],[16,15],[8,15]], base, null);
    // violet shadow ridges and translucent-looking wisps
    poly([[6,11],[5,7],[9,9],[10,11]], accent, ink);
    poly([[15,10],[19,6],[18,11],[16,12]], light, ink);
    poly([[7,15],[4,17],[5,19],[8,17]], accent, null);
    poly([[17,15],[20,17],[19,19],[16,17]], accent, null);
    if (view !== 'back') {
      px(8, 11, 3, 1, '#f5e8ff'); px(14, 11, 3, 1, '#f5e8ff');
      px(9, 11, 1, 1, '#bda8ed'); px(15, 11, 1, 1, '#bda8ed');
      // luminous chest gem, framed by darker pixels for contrast
      poly([[9,14],[12,12],[15,14],[14,18],[12,20],[10,18]], ink);
      poly([[10,14],[12,13],[14,14],[13,17],[12,18],[11,17]], '#f0d7b6', null);
      px(11, 14, 1, 1, '#fff8df'); px(12, 15, 1, 1, '#fff8df');
    } else {
      poly([[8,9],[16,9],[18,15],[15,19],[12,21],[9,19],[6,15]], ink);
      poly([[9,10],[15,10],[17,15],[14,18],[12,19],[10,18],[7,15]], accent, null);
      poly([[10,13],[12,12],[14,13],[13,16],[12,17],[11,16]], '#b4a0d4', ink);
      px(11, 13, 1, 1, '#fff8df');
      // back wisps remain visible from either battle orientation
      poly([[7,15],[4,17],[5,20],[8,18]], light, null);
      poly([[17,15],[20,17],[19,20],[16,18]], light, null);
    }
    px(8, 20, 3, 2, ink); px(14, 20, 3, 2, ink);
  }

  // Dedicated silhouettes for the nine species that previously fell through to generic art.
  // These are provisional original interpretations pending the owner's exact sketch references.
  if (name === 'Brackibud') {
    poly([[7,7],[10,4],[14,5],[18,8],[19,14],[17,18],[14,20],[9,19],[5,16],[4,11]], base);
    poly([[7,8],[5,4],[9,6]], light); poly([[16,8],[20,4],[19,10]], accent);
    poly([[7,15],[4,17],[6,20],[9,18]], light); poly([[15,15],[18,18],[16,21],[13,18]], accent);
    px(7,12,2,2,ink);px(15,12,2,2,ink);px(10,16,4,1,ink);px(9,8,5,2,light);
  } else if (name === 'Puglow') {
    oval(12,14,8,7,base); poly([[6,9],[3,5],[8,7]],light);poly([[16,8],[20,5],[19,10]],accent);
    oval(8,14,2,2,light,null);oval(16,14,2,2,light,null);
    px(9,13,2,3,ink);px(14,13,2,3,ink);px(11,17,2,1,ink);
    poly([[5,19],[8,21],[10,19]],light,null);poly([[15,19],[18,21],[20,19]],accent,null);
  } else if (name === 'Glacub') {
    poly([[6,8],[9,4],[12,7],[16,4],[19,9],[20,15],[17,19],[12,21],[7,19],[4,15]],base);
    poly([[7,8],[5,4],[9,6]],light);poly([[15,7],[19,3],[18,9]],accent);
    poly([[5,14],[2,12],[4,17]],light);poly([[19,14],[22,12],[20,17]],light);
    px(8,12,2,2,ink);px(15,12,2,2,ink);px(11,16,2,1,ink);
    px(8,18,3,2,light);px(14,18,3,2,accent);
  } else if (name === 'Hauntide') {
    poly([[8,8],[12,4],[17,7],[19,13],[17,18],[14,19],[12,22],[9,19],[6,20],[4,16],[5,11]],base);
    poly([[8,8],[6,4],[10,6]],light);poly([[16,7],[20,4],[19,10]],accent);
    poly([[5,17],[2,20],[6,21],[8,19]],light);poly([[16,18],[20,21],[22,19],[19,17]],accent);
    if(view!=='back'){px(8,12,2,3,ink);px(15,12,2,3,ink);px(11,16,2,1,ink);}
  } else if (name === 'Duskrowl') {
    poly([[12,7],[8,3],[7,8],[4,10],[3,16],[7,18],[12,20],[17,18],[21,16],[20,10],[17,8],[16,3]],base);
    poly([[8,9],[4,7],[5,13],[9,15]],light);poly([[16,9],[20,7],[19,13],[15,15]],accent);
    poly([[8,8],[11,11],[9,13]],ink);poly([[16,8],[13,11],[15,13]],ink);
    if(view!=='back'){px(9,11,2,2,'#fff6c8');px(15,11,2,2,'#fff6c8');px(11,15,2,1,ink);}
    poly([[10,19],[12,22],[14,19]],accent);
  } else if (name === 'Ferrivine') {
    poly([[7,10],[10,6],[14,7],[18,10],[18,16],[14,19],[8,19],[5,16]],base);
    poly([[6,11],[2,6],[4,13],[8,14]],light);poly([[16,11],[22,6],[20,14],[16,15]],accent);
    poly([[7,8],[4,3],[10,6]],light);poly([[15,8],[20,3],[18,9]],accent);
    px(8,12,2,2,ink);px(15,12,2,2,ink);px(11,16,2,1,ink);
    poly([[10,19],[8,22],[12,21]],light,null);poly([[14,19],[17,22],[13,21]],accent,null);
  } else if (name === 'Drakindle') {
    poly([[6,9],[9,5],[14,6],[18,9],[20,15],[17,19],[7,20],[4,15]],base);
    poly([[7,8],[4,3],[10,6]],light);poly([[15,7],[20,2],[18,9]],accent);
    poly([[17,16],[20,14],[23,10],[22,16],[19,20]],accent);
    px(7,12,2,2,ink);px(15,12,2,2,ink);px(10,16,4,1,ink);
    px(8,18,3,2,light);px(14,18,3,2,accent);
  } else if (name === 'Dunemole') {
    poly([[5,13],[7,8],[12,6],[17,9],[20,14],[17,19],[8,20],[4,17]],base);
    poly([[8,8],[7,3],[11,6]],light);poly([[15,8],[19,4],[18,10]],accent);
    poly([[4,15],[1,13],[3,18],[7,18]],light);
    poly([[18,15],[22,13],[20,18],[17,18]],accent);
    px(8,12,2,2,ink);px(15,12,2,2,ink);px(11,16,2,1,ink);
    poly([[9,18],[11,21],[13,18]],light);px(6,20,3,1,ink);px(16,20,3,1,ink);
  } else if (name === 'Faefern') {
    oval(12,15,6,6,base);poly([[8,9],[4,3],[10,6]],light);poly([[15,9],[20,3],[18,10]],accent);
    poly([[5,14],[1,10],[3,16],[7,17]],light);poly([[17,14],[22,10],[20,17],[16,17]],accent);
    px(8,13,2,2,ink);px(15,13,2,2,ink);px(11,16,2,1,ink);
    poly([[9,19],[7,22],[11,20]],light,null);poly([[14,19],[17,22],[13,20]],accent,null);
  }

  // Small, species-type animation accents add a second layer to the idle cycle
  // without changing each creature's approved silhouette.
  const poseFrame = ((Math.floor(Number(pose) || 0) % 8) + 8) % 8;
  const speciesType = MALS[name]?.type;
  if (view !== 'back') {
    if (speciesType === 'fire' && [1, 4, 7].includes(poseFrame)) {
      px(20, 7 + (poseFrame % 3), 1, 2, '#f08a43');
    } else if (speciesType === 'water' && [2, 5].includes(poseFrame)) {
      oval(3, 7, 1, 1.5, '#d9fbff', null);
      oval(20, 5 + (poseFrame % 2), 1, 1.5, '#fff', null);
    } else if (speciesType === 'electric' && [1, 4, 6].includes(poseFrame)) {
      px(2, 10, 2, 1, '#fff4a3'); px(4, 8, 1, 2, '#fff4a3');
      px(20, 12, 2, 1, '#fff4a3');
    } else if (speciesType === 'grass' && [2, 6].includes(poseFrame)) {
      poly([[3, 7],[5, 4],[7, 7],[5, 9]], '#a8d878', null);
    } else if (['ghost', 'psychic', 'fairy'].includes(speciesType) && [1, 4, 7].includes(poseFrame)) {
    } else if (speciesType === 'flying' && [2, 6].includes(poseFrame)) {
      px(2, 12, 3, 1, light); px(19, 11, 3, 1, accent);
    } else if (speciesType === 'steel' && [0, 4].includes(poseFrame)) {
      px(11, 14, 2, 2, poseFrame === 0 ? '#fff0a0' : '#8be0d1');
    } else if (['rock', 'ground'].includes(speciesType) && poseFrame === 4) {
      px(2, 20, 2, 1, '#c6b18b'); px(20, 19, 2, 1, '#c6b18b');
    } else if (speciesType === 'bug' && [1, 5].includes(poseFrame)) {
      px(8, 2, 1, 2, light); px(15, 2, 1, 2, accent);
    }
  }

  // Rear-facing battle sprite markings: a readable shoulder/back silhouette, not a mirrored face.
  if (view === 'back') {
    px(9, 8, 6, 2, ink);
    px(8, 10, 8, 5, accent);
    px(10, 10, 4, 4, light);
    px(11, 14, 2, 3, base);
  } else if (pose % 5 === 1) {
  }

  // Small palette highlights create the stepped shading used by DS-era sprite art.
  px(6, 18, 3, 1, light);
  px(15, 18, 2, 1, ink);
  g.restore();
}

const MAL_MOTIONS = {
  Seedkit: 'sway', Cinderp: 'trot', Ripplet: 'wag', Bramblet: 'snuffle',
  Mothcinder: 'flutter', Blobble: 'float', Sparkit: 'jitter', Tuskvolt: 'stomp',
  Rocklit: 'rock', Cragmite: 'dig', Breezel: 'dash', Pufflet: 'flutter',
  Glimmit: 'twitch', Hushowl: 'glide', Yapup: 'wag', Bunnet: 'hop',
  Mossit: 'sway', Kilnkit: 'trot', Ripfin: 'swim', Gearbit: 'scuttle',
  Wispurr: 'float', Latticebot: 'servo', Florion: 'snuffle', Blazion: 'trot', Marinox: 'wag',
  Thornox: 'snuffle', Pyrewing: 'flutter', Floatide: 'float', Voltuff: 'jitter',
  Astrin: 'twitch', Skylit: 'glide', Cragmite: 'stomp', Starfox: 'float',
  Leafox: 'sway', Flamfox: 'trot', Wavepup: 'wag', Trailhound: 'wag',
  Grainper: 'twitch', Wheafield: 'sway', Rascoon: 'snuffle', Racrash: 'stomp',
  Jayble: 'flutter', Jayquill: 'glide', Jaystream: 'glide', Titone: 'rock', Rockage: 'stomp',
  Kangol: 'hop', Flareroo: 'trot', Flaresupial: 'stomp',
  Bubbish: 'float', Foamish: 'float', Jelluburst: 'float',
  Lizrout: 'trot', Thornko: 'stomp', Branack: 'stomp',
  Lovlittle: 'float', Malittle: 'twitch',
  Brackibud: 'scuttle', Puglow: 'stomp', Glacub: 'hop',
  Hauntide: 'float', Duskrowl: 'glide', Ferrivine: 'sway',
  Drakindle: 'trot', Dunemole: 'dig', Faefern: 'float',
};
function drawMal(name, x, y, width, height, pose = Math.floor(frame / 6) % 8, side = null, shiny = false) {
  // Defensive guard: title/overworld data may reference a missing species during loading.
  const mal = name ? MALS[name] : null;
  if (!mal) return;
  const id = mal.id;
  const phase = frame / 5 + id * 1.73;
  const cycle = Math.sin(phase);
  const motion = MAL_MOTIONS[name] || 'sway';
  const cryAge = cryAnimation?.name === name ? frame - cryAnimation.startedAt : -1;
  const crying = cryAge >= 0 && cryAge < (cryAnimation?.duration || 0);
  let lift = 0, lean = 0, squash = 1, shadow = 1;
  switch (motion) {
    case 'float':
      lift = -3 - Math.sin(phase * 0.55) * 2;
      shadow = 0.74;
      break;
    case 'flutter':
    case 'glide':
      lift = -2 - (motion === 'flutter' ? Math.abs(cycle) * 2 : Math.sin(phase * 0.45) * 1.5);
      lean = cycle * 0.035;
      shadow = 0.82;
      break;
    case 'hop':
    case 'swim':
      lift = -Math.max(0, cycle) * (motion === 'hop' ? 5 : 2);
      squash = cycle < -0.7 ? 0.91 : 1;
      shadow = 1 - Math.max(0, -lift) * 0.035;
      break;
    case 'trot':
    case 'dash':
    case 'scuttle':
      lift = motion === 'dash' ? -Math.max(0, cycle) * 1.5 : 0;
      lean = cycle * (motion === 'dash' ? 0.055 : 0.025);
      squash = cycle < -0.75 ? 0.92 : 1;
      break;
    case 'stomp':
    case 'dig':
      lift = 0;
      lean = cycle * 0.025;
      squash = cycle < -0.65 ? 0.9 : 1;
      break;
    case 'jitter':
    case 'twitch':
    case 'servo':
      lift = motion === 'servo' && Math.floor(frame / 9 + id) % 3 === 0 ? -0.5 : 0;
      lean = motion === 'twitch' ? Math.sin(phase * 1.8) * 0.035 : cycle * 0.025;
      break;
    case 'wag':
    case 'snuffle':
    case 'rock':
    case 'sway':
      lift = 0;
      lean = cycle * (motion === 'rock' ? 0.018 : 0.03);
      squash = motion === 'snuffle' && cycle < -0.5 ? 0.95 : 1;
      break;
  }
  if (crying) {
    const cryPulse = Math.sin((cryAge / Math.max(1, cryAnimation.duration)) * Math.PI);
    lift -= cryPulse * 3.5;
    squash *= 1 + cryPulse * 0.055;
    lean += Math.sin(cryAge * 0.45) * 0.025;
  }
  let lunge = 0;
  let attackLean = 0;
  let attackLift = 0;
  let attackSquash = 1;
  const action = side && B && B.action && B.action.side === side ? B.action : null;
  if (action) {
    // 4-part move beat: anticipation, launch, contact, recovery.
    const progress = Math.max(0, Math.min(1, (frame - action.started) / 18));
    const wave = Math.sin(progress * Math.PI);
    const impact = progress > 0.42 && progress < 0.72;
    lunge = (side === 'me' ? 1 : -1) * wave * (impact ? 20 : 15);
    attackLean = (side === 'me' ? -1 : 1) * wave * 0.12;
    attackLift = -wave * (impact ? 5 : 2);
    attackSquash = impact ? 0.86 : 0.96;
    // Different motion weight for physical vs special move types.
    if (['fire','water','electric','grass','ice','psychic','ghost','fairy','dragon'].includes(action.type)) {
      attackLean *= 0.65;
      attackLift -= wave * 1.2;
    }
  }
  ctx.fillStyle = `rgba(22, 34, 31, ${Math.max(0.12, 0.3 - Math.max(0, -lift - attackLift) * 0.025)})`;
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y + height - 1, width * 0.34 * shadow, height * 0.07 * shadow, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x + width / 2 + lunge, y + height + attackLift);
  ctx.rotate(lean + attackLean);
  ctx.scale(1, squash * attackSquash);
  ctx.drawImage(malSprite(name, pose, side === 'me' ? 'back' : 'front', !!shiny), -width / 2, -height + lift, width, height);
  ctx.restore();
  if (crying) drawCryIndicator(ctx, name, x + width / 2, y + height * 0.42 + lift, width * 0.72);
}

function drawMalball(g, x, y, radius = 8) {
  g.save();
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#172535';
  g.fillRect(x - radius, y + radius + 1, radius * 2, 2);
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  g.fillStyle = '#f6f1dc';
  g.fill();
  g.save();
  g.beginPath();
  g.arc(x, y, radius - 1, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = '#e85e58';
  g.fillRect(x - radius, y - radius, radius * 2, radius);
  g.restore();
  g.fillStyle = '#293c4b';
  g.fillRect(x - radius, y - 1, radius * 2, 3);
  g.beginPath();
  g.arc(x, y, Math.max(2, Math.floor(radius / 3)), 0, Math.PI * 2);
  g.fillStyle = '#fffdf1';
  g.fill();
  g.strokeStyle = '#293c4b';
  g.lineWidth = 1;
  g.stroke();
  g.restore();
}

// ---------- Game state ----------
let S = null;
let saveMessage = '';
let validSaveCache;
let titleSaveProfile;
let titleSaveProfileLoaded = false;
let mode = 'title';
let introScene = 'bedroom';
let introSceneStarted = 0;
let starterReveal = null;
let titleSel = 0;
let openingIndex = 0;
let openingStartedAt = 0;
let openingReturnMode = 'title';
let finishOpening = null;
let openingBootStarted = false;
const NPCS = {
  pocketown: [
    { x: 13, y: 6, c: '#b9835d', text: ['The fountain is the best place to meet friends.', 'Sometimes the town square is full of Pocketmals.'] },
    { x: 24, y: 14, c: '#719a87', text: ['The little noticeboard keeps everyone up to date.', 'There is a picnic by the pond this weekend!'] },
    { x: 6, y: 9, c: '#70a050', text: ['Tall grass hides wild mals!', 'Toss a Malball when they are weak.'] },
    { x: 11, y: 12, c: '#a07040', text: ['They say three Wishbits are hidden', 'inside odd boulders across Mellora...'] },
    { x: 10, y: 1, c: '#5070c0', id: 'guard' },
  ],
  route1: [
    { x: 9, y: 8, c: '#8d9ed4', id: 'lumi' },
    { x: 15, y: 7, c: '#d96d78', id: 'mimi' },
    { x: 6, y: 3, c: '#c08030', trainer: 'Youngster Theo', team: [['Jayble', 4], ['Pufflet', 4]], money: 300 },
    { x: 12, y: 9, c: '#40a0a0', trainer: 'Schoolkid Nelle', team: [['Grainper', 6]], money: 400 },
    { x: 17, y: 6, c: '#8060c0', text: ['Solara City is the next stop north.', 'The old Ombra Woods trail is beyond it.'] },
  ],
  sunmeadow: [
    { x: 14, y: 8, c: '#d9a76a', text: ['The market stalls are busiest in the morning.', 'The fountain square is a nice place to take a break.'] },
    { x: 27, y: 22, c: '#8baf70', text: ['The southern garden is my favourite part of Solara.', 'The flowers change colour with the season.'] },
    { x: 11, y: 6, c: '#2a3550', trainer: 'Team Meridian Grunt Sable', team: [['Gearbit', 10], ['Mothcinder', 11]], money: 820, meridian: true },
    { x: 8, y: 10, c: '#8d9ed4', id: 'lumi2' },
    { x: 6, y: 8, c: '#cf9657', trainer: 'Camper Suri', team: [['Rascoon', 7], ['Pufflet', 7], ['Lizrout', 7]], money: 350 },
    { x: 23, y: 8, c: '#69a79e', trainer: 'Hiker Bram', team: [['Titone', 8], ['Jayquill', 8], ['Bubbish', 8]], money: 400 },
    { x: 22, y: 6, c: '#7eaf68', text: ['Solara City is the region’s larger market town.', 'The northern trail leads into Ombra Woods.'] },
  ],
  whisperwood: [
    { x: 8, y: 15, c: '#2a3550', trainer: 'Team Meridian Grunt Corin', team: [['Gearbit', 8], ['Tuskvolt', 9]], money: 720, meridian: true },
    { x: 15, y: 22, c: '#2a3550', trainer: 'Team Meridian Grunt Vale', team: [['Gearbit', 9], ['Mothcinder', 10]], money: 720, meridian: true },
    { x: 13, y: 9, c: '#1a2035', trainer: 'Team Meridian Admin Vex', team: [['Gearbit', 11], ['Tuskvolt', 12], ['Latticebot', 13]], money: 2200, boss: true, meridian: true },
  ],
  league: [
    { x: 4, y: 3, c: '#b48a50', trainer: 'Elite Four Aster', eliteFour: 1, money: 3200, intro: ['Aster: I specialise in precision and resolve.', 'Every turn matters. Show me how well you know your partners.'], team: [['Gearbit',24],['Sparkit',24],['Voltuff',25],['Latticebot',26]], victory: ['Aster: A clean victory. You read every opening.', 'One member of the Elite Four has been defeated.'] },
    { x: 15, y: 3, c: '#5b9eb5', trainer: 'Elite Four Brin', eliteFour: 2, money: 3200, intro: ['Brin: The strongest current is the one that keeps moving.', 'Let us see whether your team can adapt.'], team: [['Ripfin',24],['Glacub',25],['Foamish',26],['Marinox',27]], victory: ['Brin: You never lost your rhythm. Well done.', 'Two members of the Elite Four have been defeated.'] },
    { x: 4, y: 9, c: '#79a85d', trainer: 'Elite Four Solene', eliteFour: 3, money: 3200, intro: ['Solene: Growth takes patience, care, and a strong foundation.', 'Show me the strength of your bond.'], team: [['Grainper',24],['Brackibud',25],['Wheafield',26],['Florion',28]], victory: ['Solene: Your partners trust you. That is a strength no machine can copy.', 'Three members of the Elite Four have been defeated.'] },
    { x: 15, y: 9, c: '#786b9e', trainer: 'Elite Four Orin', eliteFour: 4, money: 3200, intro: ['Orin: The quietest opponent can be the hardest to read.', 'Keep your focus when the battle turns strange.'], team: [['Wispurr',25],['Hauntide',26],['Duskrowl',27],['Starfox',29]], victory: ['Orin: You faced the unknown without turning away.', 'The entire Elite Four has been defeated. The Champion is ready.'] },
    { x: 10, y: 11, c: '#d6b15d', trainer: 'Champion Kael', champion: true, money: 6000, intro: ['Kael: So you crossed Alto Ridge and defeated the Elite Four.', 'I am Kael, Champion of Mellora. This final battle is about the journey you built with your partners.', 'Let us give them a battle worth remembering.'], team: [['Tuskvolt',29],['Cragmite',29],['Pyrewing',30],['Jelluburst',31],['Rockage',31],['Drakindle',32]] },
  ],
};
const CITY_PROPS = {
  pocketown: [
    { x: 5, y: 6, kind: 'lamp', title: 'Covo Streetlamp', text: 'A warm little lamp lights the road home after sunset.' },
    { x: 16, y: 6, kind: 'bench', title: 'Town Square Bench', text: 'A well-loved bench facing the town square. Its wooden seat has been polished smooth.' },
    { x: 16, y: 15, kind: 'fountain', title: 'Covo Fountain', text: 'Fresh water trickles over the old stone fountain. Someone has left a flower beside it.' },
    { x: 13, y: 13, kind: 'notice', title: 'Community Noticeboard', text: 'A hand-written notice advertises a weekend Pocketmal picnic by the pond.' },
  ],
  sunmeadow: [
    { x: 4, y: 8, kind: 'lamp', title: 'Solara Lantern', text: 'A tall blue-green lantern marks the entrance to the market quarter.' },
    { x: 17, y: 8, kind: 'notice', title: 'Market Board', text: 'Today’s market: berries, handmade charms, and fresh flowers from the south garden.' },
    { x: 17, y: 14, kind: 'fountain', title: 'Sunmeadow Fountain', text: 'Water sparkles in the middle of the city square. The sound is gentle and calming.' },
    { x: 25, y: 22, kind: 'bench', title: 'Garden Bench', text: 'A quiet place to rest beside the southern garden path.' },
  ],
};

function newGame(gender, name) {
  saveMessage = '';
  S = {
    gender, name, look: gender === 'girl' ? '#d9638c' : '#427fc0',
    map: 'pocketown', x: 9, y: 12, dir: 'up', money: 1000,
    party: [], box: [], bag: { Malball: 0, Potion: 0, Berry: 0 }, seen: {}, caught: {}, evolved: {},
    flags: {}, beaten: {}, wishbits: [], badges: [], room: null, season: 'spring',
  };
}
const SAVE_FORMAT = 'mellora-dawn-state';
const SAVE_VERSION = 1;
const SAVE_KEYS = ['mellora-dawn-save', 'pocketmals_save'];

function packState(state) {
  return {
    format: SAVE_FORMAT,
    version: SAVE_VERSION,
    game: 'mellora-dawn',
    exportedAt: new Date().toISOString(),
    note: 'Pocketmals save in the Mellora region. Future updates read state or snapshot, and still accept older Pocketmals and Lunaro files.',
    state,
    snapshot: state,
  };
}
function looksLikeProgress(obj) {
  return !!obj && typeof obj === 'object' && !Array.isArray(obj) && (
    Array.isArray(obj.party) || typeof obj.map === 'string' || Array.isArray(obj.badges)
    || (obj.flags && typeof obj.flags === 'object') || typeof obj.name === 'string'
  );
}
function extractState(parsed, depth = 0) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || depth > 5) return null;
  for (const key of ['state', 'snapshot', 'save', 'data', 'gameState', 'record', 'S']) {
    const child = parsed[key];
    if (looksLikeProgress(child) && child.format !== SAVE_FORMAT) return child;
    const nested = extractState(child, depth + 1);
    if (nested) return nested;
  }
  if (looksLikeProgress(parsed) && parsed.format !== SAVE_FORMAT) return parsed;
  return null;
}
function preserveUnreadableSave(raw) {
  if (!raw) return;
  const backupKey = 'pocketmals-unreadable-save-backup';
  if (!safeStorage.getItem(backupKey)) safeStorage.setItem(backupKey, raw);
}
function readStoredSaveRaw() {
  for (const key of SAVE_KEYS) {
    const raw = safeStorage.getItem(key);
    if (!raw) continue;
    try {
      if (parseSaveText(raw)) return raw;
      preserveUnreadableSave(raw);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      preserveUnreadableSave(raw);
      console.warn('Skipped an unreadable save entry; checking the next save key.', error);
    }
  }
  return null;
}
function parseSaveText(raw) {
  const parsed = JSON.parse(raw);
  return extractState(parsed);
}
function invalidateSaveCache() {
  validSaveCache = undefined;
  titleSaveProfileLoaded = false;
}
function save() {
  if (!S) return false;
  let saved = false;
  try {
    const envelope = JSON.stringify(packState(S));
    const legacy = JSON.stringify(S);
    // Keep the preferred envelope authoritative. If it cannot fit, a smaller
    // legacy save may still fit, but the stale preferred key must be removed
    // or the next launch would load older progress first.
    const primarySaved = safeStorage.setItem('mellora-dawn-save', envelope);
    if (primarySaved) {
      saved = true;
      // Older builds can still read the legacy copy; its failure must not
      // invalidate a successfully written current save.
      safeStorage.setItem('pocketmals_save', legacy);
    } else {
      const legacySaved = safeStorage.setItem('pocketmals_save', legacy);
      const stalePrimaryCleared = safeStorage.removeItem('mellora-dawn-save');
      saved = legacySaved && stalePrimaryCleared;
    }
  } catch (error) {
    console.warn('Pocketmals could not serialize this save.', error);
  }
  if (!saved) {
    validSaveCache = false;
    saveMessage = 'Save failed. Browser storage is unavailable or full; export a backup before leaving.';
    return false;
  }
  validSaveCache = true;
  titleSaveProfile = S;
  titleSaveProfileLoaded = true;
  saveMessage = '';
  return true;
}
function hasValidSave() {
  if (validSaveCache !== undefined) return validSaveCache;
  const raw = readStoredSaveRaw();
  if (!raw) {
    validSaveCache = false;
    return false;
  }
  try {
    validSaveCache = !!parseSaveText(raw);
    return validSaveCache;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    validSaveCache = false;
    return false;
  }
}
function loadFromObject(loaded) {
  if (!loaded || typeof loaded !== 'object' || Array.isArray(loaded)) {
    saveMessage = 'That file is not a valid Pocketmals save.';
    return false;
  }
  S = { ...loaded };
  S.flags = S.flags && typeof S.flags === 'object' && !Array.isArray(S.flags) ? S.flags : {};
  titleSaveProfile = S;
  titleSaveProfileLoaded = true;
  if (!S.map || !MAPS[S.map]) {
    S.map = 'pocketown';
    S.x = 9;
    S.y = 12;
    S.dir = 'down';
  }
  if (S.room && Number.isInteger(S.room.returnX) && Number.isInteger(S.room.returnY)) {
    S.x = S.room.returnX;
    S.y = S.room.returnY;
    if (!MAPS[S.map]) S.map = 'pocketown';
  }
  S.room = null;
  const rows = MAPS[S.map]?.rows || MAPS.pocketown.rows;
  const y = Number.isInteger(S.y) ? S.y : 12;
  const x = Number.isInteger(S.x) ? S.x : 9;
  const row = rows[y] || '';
  const tile = row[x] || 'T';
  const blockedTile = SOLID.includes(tile) && !'DRE'.includes(tile);
  const occupiedByNpc = !S.room && !!npcAt(x, y);
  if (y < 0 || y >= rows.length || x < 0 || x >= row.length) {
    S.map = 'pocketown';
    S.x = 9;
    S.y = 12;
  } else if (blockedTile || occupiedByNpc) {
    // Map layouts can move between releases. Keep old saves in their current
    // area by relocating to the nearest free tile instead of sending them home.
    let nearest = null;
    let nearestDistance = Infinity;
    for (let yy = 0; yy < rows.length; yy++) {
      for (let xx = 0; xx < (rows[yy] || '').length; xx++) {
        const candidate = rows[yy][xx];
        const blocked = SOLID.includes(candidate) && !'DRE'.includes(candidate);
        if (blocked || npcAt(xx, yy)) continue;
        const distance = Math.abs(xx - x) + Math.abs(yy - y);
        if (distance < nearestDistance) {
          nearest = [xx, yy];
          nearestDistance = distance;
        }
      }
    }
    if (nearest) {
      [S.x, S.y] = nearest;
      S.flags.mapPositionRepaired = true;
    } else {
      S.map = 'pocketown';
      S.x = 9;
      S.y = 12;
    }
  } else {
    S.x = x;
    S.y = y;
  }
  if (!['up', 'down', 'left', 'right'].includes(S.dir)) S.dir = 'down';
  S.flags.eliteFourWins = Array.isArray(S.flags.eliteFourWins)
    ? [...new Set(S.flags.eliteFourWins.filter((member) => [1, 2, 3, 4].includes(member)))]
    : [];
  // Remap legacy species names and rebuild all battle-critical fields from trusted data.
  // This also safely discards null entries, unknown species and malformed imported records.
  const sanitizeImportedMal = (entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) || typeof entry.name !== 'string') return null;
    const speciesName = NAME_ALIASES[entry.name] || entry.name;
    if (!MALS[speciesName]) return null;
    const rawLevel = Number(entry.lv);
    const level = Number.isFinite(rawLevel) ? Math.max(1, Math.min(100, Math.floor(rawLevel))) : 5;
    const clean = { ...entry, name: speciesName, lv: level };
    const learnedMoves = Array.isArray(entry.moves)
      ? entry.moves.filter((move) => typeof move === 'string' && Object.prototype.hasOwnProperty.call(MOVES, move)).slice(0, 4)
      : [];
    clean.moves = learnedMoves.length ? learnedMoves : makeMal(speciesName, level).moves.slice();
    clean.pp = {};
    for (const move of clean.moves) {
      const maxPP = maxMovePP(move);
      const hasSavedPP = entry.pp && typeof entry.pp === 'object' && entry.pp[move] !== undefined && entry.pp[move] !== null;
      const rawPP = hasSavedPP ? Number(entry.pp[move]) : NaN;
      clean.pp[move] = Number.isFinite(rawPP) ? Math.max(0, Math.min(maxPP, Math.floor(rawPP))) : maxPP;
    }
    calc(clean);
    const rawHP = Number(entry.cur);
    clean.cur = Number.isFinite(rawHP) ? Math.max(0, Math.min(clean.maxhp, Math.floor(rawHP))) : clean.maxhp;
    const rawXP = Number(entry.xp);
    clean.xp = Number.isFinite(rawXP) ? Math.max(0, Math.min(xpNeed(level) - 1, Math.floor(rawXP))) : 0;
    clean.nickname = typeof entry.nickname === 'string' ? entry.nickname.slice(0, 20) : '';
    clean.shiny = entry.shiny === true;
    return clean;
  };
  S.party = Array.isArray(S.party) ? S.party.map(sanitizeImportedMal).filter(Boolean) : [];
  S.box = Array.isArray(S.box) ? S.box.map(sanitizeImportedMal).filter(Boolean) : [];
  if (S.party.length > 6) S.box.unshift(...S.party.splice(6));
  const cleanDexFlags = (source) => {
    const result = {};
    if (!source || typeof source !== 'object' || Array.isArray(source)) return result;
    for (const key of Object.keys(source)) {
      const speciesName = NAME_ALIASES[key] || key;
      if (MALS[speciesName]) result[speciesName] = true;
    }
    return result;
  };
  S.seen = cleanDexFlags(S.seen);
  S.caught = cleanDexFlags(S.caught);
  S.evolved = cleanDexFlags(S.evolved);
  S.shinyCaught = cleanDexFlags(S.shinyCaught);

  if (S.flags.teamTinkIntroSeen && !S.flags.teamMeridianIntroSeen) S.flags.teamMeridianIntroSeen = true;
  S.season = ['spring', 'summer', 'autumn', 'winter'].includes(S.season) ? S.season : 'spring';
  const savedBag = S.bag && typeof S.bag === 'object' && !Array.isArray(S.bag) ? S.bag : {};
  S.bag = {};
  for (const itemName of [...Object.keys(ITEMS), ...Object.keys(TMS)]) {
    const amount = Number(savedBag[itemName]);
    S.bag[itemName] = Number.isFinite(amount) ? Math.max(0, Math.min(999, Math.floor(amount))) : 0;
  }
  S.seen = S.seen && typeof S.seen === 'object' && !Array.isArray(S.seen) ? S.seen : {};
  S.caught = S.caught && typeof S.caught === 'object' && !Array.isArray(S.caught) ? S.caught : {};
  S.evolved = S.evolved && typeof S.evolved === 'object' && !Array.isArray(S.evolved) ? S.evolved : {};
  S.party = Array.isArray(S.party)
    ? S.party.filter((entry) => entry && typeof entry === 'object' && typeof entry.name === 'string') : [];
  S.box = Array.isArray(S.box)
    ? S.box.filter((entry) => entry && typeof entry === 'object' && typeof entry.name === 'string') : [];
  S.wishbits = Array.isArray(S.wishbits) ? S.wishbits : [];
  S.shinyCaught = S.shinyCaught && typeof S.shinyCaught === 'object' ? S.shinyCaught : {};
  S.beaten = S.beaten && typeof S.beaten === 'object' ? S.beaten : {};
  S.badges = Array.isArray(S.badges) ? S.badges : [];
  if (S.flags.chapter1 && !S.badges.includes('Grove Badge')) S.badges.push('Grove Badge');
  S.flags.groveEmblem = S.badges.includes('Grove Badge');
  S.gender = ['boy', 'girl'].includes(S.gender) ? S.gender : 'boy';
  S.name = typeof S.name === 'string' && S.name.trim() ? S.name.trim().slice(0, 12) : 'Trainer';
  S.look = /^#[\\da-f]{6}$/i.test(String(S.look || '')) ? S.look : (S.gender === 'girl' ? '#d9638c' : '#427fc0');
  if (S.flags.starter && !MALS[S.flags.starter]) S.flags.starter = null;
  if (S.flags.starter) S.flags.maldex = true;
  if (S.flags.starter) {
    const starterProfile = STARTER_PROFILES[S.flags.starter];
    const starterMember = [...(S.party || []), ...(S.box || [])].find((member) => member?.name === S.flags.starter);
    if (starterMember && !starterMember.personality && starterProfile) {
      starterMember.personality = starterProfile.personality;
      calc(starterMember);
      starterMember.cur = Math.min(starterMember.cur ?? starterMember.maxhp, starterMember.maxhp);
    }
    S.flags.starterPersonality = starterMember?.personality || S.flags.starterPersonality || starterProfile?.personality || null;
  }
  if (S.flags.starter) S.flags.runningShoes = true;
  for (const mal of [...S.party, ...S.box]) {
    if (!mal || typeof mal !== 'object' || typeof mal.name !== 'string') continue;
    mal.nickname = mal.nickname || '';
  }
  S.money = Number.isFinite(Number(S.money)) ? Math.max(0, Math.floor(Number(S.money))) : 1000;
  if (!S.party.length && S.flags.starter) {
    S.party.push(makeMal(MALS.Kangol ? 'Kangol' : MAL_LIST[0], 8));
    S.flags.saveRepaired = true;
  }
  saveMessage = '';
  save();
  return true;
}
function load() {
  const d = readStoredSaveRaw();
  if (!d) {
    saveMessage = 'No save data found. Choose NEW GAME or IMPORT SAVE.';
    return false;
  }
  let loaded;
  try {
    loaded = parseSaveText(d);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    saveMessage = 'Save data could not be read. Try IMPORT SAVE with a backup file.';
    return false;
  }
  if (!loaded) {
    saveMessage = 'That file is not a Pocketmals save.';
    return false;
  }
  return loadFromObject(loaded);
}
function exportSaveFile() {
  const source = S || (hasValidSave() ? parseSaveText(readStoredSaveRaw()) : null);
  if (!source) {
    saveMessage = 'Nothing to export yet.';
    return false;
  }
  const blob = new Blob([JSON.stringify(packState(source), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pocketmals-save.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  saveMessage = 'Save file downloaded. Keep it for the next update.';
  return true;
}
function importSaveText(raw) {
  let loaded;
  try {
    loaded = parseSaveText(raw);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    saveMessage = 'That file could not be read.';
    return false;
  }
  if (!loaded) {
    saveMessage = 'No adventure data found in that file.';
    return false;
  }
  const ok = loadFromObject(loaded);
  if (ok) {
    invalidateSaveCache();
    validSaveCache = true;
    titleSel = 0;
    saveMessage = S.flags.saveRepaired
      ? 'Imported. Missing partners were restored so you can keep playing.'
      : 'Save imported. Choose CONTINUE.';
  }
  return ok;
}
function promptImportSave() {
  const input = document.getElementById('save-import');
  if (!input) {
    saveMessage = 'Import is unavailable in this browser.';
    return;
  }
  input.value = '';
  input.onchange = () => {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importSaveText(String(reader.result || ''));
      mode = 'title';
    };
    reader.onerror = () => { saveMessage = 'Could not read that file.'; };
    reader.readAsText(file);
  };
  input.click();
}
function titleChoices() {
  const hasSave = hasValidSave();
  const items = [];
  if (hasSave) items.push({ id: 'continue', label: 'CONTINUE' });
  items.push({ id: 'new', label: 'New Game' });
  items.push({ id: 'import', label: 'IMPORT SAVE' });
  if (hasSave) items.push({ id: 'export', label: 'EXPORT SAVE' });
  return items;
}

// ---------- World ----------
let moving = null; // {fx,fy,t}
const tileAt = (x, y) => (MAPS[S.map].rows[y] || '')[x] || 'T';
const npcAt = (x, y) => (NPCS[S.map] || []).find((n) => n.x === x && n.y === y
  && !(n.id === 'mimi' && S.flags.rival)
  && !(n.id === 'guard' && S.flags.starter)
  && !(n.id === 'lumi2' && !S.flags.lumiMet));
const SOLID = 'THLCSDWRBYEKP';

function tryMoveRoom(dir) {
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  const nx = S.x + d[0], ny = S.y + d[1];
  if (dir === 'down' && S.y === 13 && S.x === 10) return leaveRoom();
  if (nx < 1 || nx > 18 || ny < 3 || ny > 13) return;
  if ((ny === 6 || ny === 7) && (nx < 9 || nx > 11)) return;
  moving = { fx: S.x, fy: S.y, t: 0 };
  S.x = nx;
  S.y = ny;
}
function enterRoom(type, returnX = S.x, returnY = S.y) {
  sfx.doorOpen();
  S.room = { type, returnX, returnY };
  S.x = 10;
  S.y = 12;
  S.dir = 'up';
  moving = null;
  musicTrack = '';
}
function leaveRoom() {
  sfx.doorClose();
  S.x = S.room.returnX;
  S.y = S.room.returnY;
  S.room = null;
  S.dir = 'down';
  moving = null;
  musicTrack = '';
}
function mapEntryPosition(mapName, edge) {
  const rows = MAPS[mapName]?.rows || [];
  if (!rows.length) return [1, 1];
  const edgeY = edge === 'bottom' ? rows.length - 1 : 0;
  const spawnY = edge === 'bottom' ? Math.max(1, rows.length - 2) : 1;
  const row = rows[edgeY] || '';
  const runs = [];
  let start = -1;
  for (let x = 0; x <= row.length; x++) {
    const passable = x < row.length && !SOLID.includes(row[x]);
    if (passable && start < 0) start = x;
    if ((!passable || x === row.length) && start >= 0) {
      runs.push({ start, end: x - 1, width: x - start });
      start = -1;
    }
  }
  runs.sort((a, b) => b.width - a.width || Math.abs((a.start + a.end) / 2 - row.length / 2) - Math.abs((b.start + b.end) / 2 - row.length / 2));
  const chosen = runs[0];
  if (!chosen) return [Math.max(1, Math.floor(row.length / 2)), spawnY];
  let x = Math.floor((chosen.start + chosen.end) / 2);
  const inner = rows[spawnY] || '';
  if (SOLID.includes(inner[x] || 'T')) {
    const alternatives = [];
    for (let i = chosen.start; i <= chosen.end; i++) if (!SOLID.includes(inner[i] || 'T')) alternatives.push(i);
    if (alternatives.length) x = alternatives.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0];
  }
  return [x, spawnY];
}
function tryMove(dir) {
  S.dir = dir;
  if (S.room) return tryMoveRoom(dir);
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  const nx = S.x + d[0], ny = S.y + d[1];
  const ex = MAPS[S.map].exits;
  if (ny < 0 && ex.up) {
    if (S.map === 'pocketown' && !S.flags.starter) return talk({ id: 'guard' });
    if (S.map === 'whisperwood' && !S.badges.includes('Grove Badge')) {
      return say('A soft starlight seals the ridge path. Restore the ancient grove and earn its emblem to pass.');
    }
    if (S.map === 'starlit' && !['Meadow Badge', 'Tide Badge', 'Grove Badge'].every((badge) => S.badges.includes(badge))) {
      return say('The Alto League gates require both Gym Badges and the Grove Emblem.');
    }
    const [entryX, entryY] = mapEntryPosition(ex.up[0], 'bottom');
    return changeMap(ex.up[0], entryX, entryY);
  }
  const mapBottom = MAPS[S.map].rows.length - 1;
  if (ny > mapBottom && ex.down) {
    const [entryX, entryY] = mapEntryPosition(ex.down[0], 'top');
    return changeMap(ex.down[0], entryX, entryY);
  }
  const t = tileAt(nx, ny);
  if (t === 'D' || t === 'B' || t === 'R' || t === 'E') return interactTile(t, nx, ny);
  if (SOLID.includes(t) || npcAt(nx, ny)) return;
  moving = { fx: S.x, fy: S.y, t: 0 };
  S.x = nx;
  S.y = ny;
}
function changeMap(m, x, y) {
  const changedArea = S.map !== m;
  S.map = m;
  S.x = x;
  S.y = y;
  if (m === 'sunmeadow') S.flags.sunmeadowVisited = true;
  if (changedArea) {
    locationCard = { name: MAPS[m].name, start: frame };
    sfx.mapEnter();
    musicTrack = '';
  }
  flash = 0.72;
  if (m === 'sunmeadow' && S.badges.includes('Meadow Badge') && !S.flags.teamMeridianCityIntroSeen) {
    S.flags.teamMeridianCityIntroSeen = true;
    save();
    void solaraMeridianArrivalScene();
  }
  if (m === 'whisperwood' && !S.flags.teamMeridianIntroSeen) {
    S.flags.teamMeridianIntroSeen = true;
    teamArrival = { start: frame };
    save();
    // sayAll installs the first dialogue box synchronously, pausing movement
    // while Tessa catches up and explains what Professor Lotus warned her about.
    void whisperwoodArrivalScene();
  }
  if (m === 'starlit' && !S.flags.starlitIntroSeen) {
    S.flags.starlitIntroSeen = true;
    save();
    void starlitArrivalScene();
  }
}
async function solaraMeridianArrivalScene() {
  await sayAllWithTheme([
    'Tessa: Hold on. Those indigo coats are not local trainers.',
    'Tessa: I heard Professor Lotus mention a group called Team Meridian. They are studying the Wishbit energy under Mellora.',
    'Tessa: They have already reached Solara City. We should find out what they are looking for — carefully.'
  ], 'meridianDialogue');
}

async function starlitArrivalScene() {
  await sayAll([
    'The air here is thin and bright. Constellations feel closer than they should.',
    'A soft chime drifts from the ridge stones — Wishbit energy, but calmer.',
    'Tessa (message): If you spot a Starfox, record everything. Lotus will lose her mind.',
  ]);
}
async function whisperwoodArrivalScene() {
  await sayAll([
    'Tessa: Wait — stop. Look at the path.',
    'Tessa: Professor Lotus warned me about this. Team Meridian has been operating in Ombra Woods.',
    'Tessa: They believe the Wishbits sit on an old energy meridian under Mellora.',
    'Tessa: If they seize every node, they can force Pocketmal evolution... and rewrite how bonds work.',
    'Tessa: That is not research. That is control.',
    'Tessa: Stay sharp. Their grunts wear indigo coats with amber lines — and they do not negotiate.'
  ]);
  teamArrival = null;
  save();
}

function drawAreaTitleCard() {
  if (!locationCard) return;
  const age = frame - locationCard.start;
  const duration = 100;
  if (age >= duration) { locationCard = null; return; }
  const ease = age < 13 ? age / 13 : age > 77 ? (duration - age) / 23 : 1;
  const travel = Math.max(0, Math.min(1, ease));
  const x = Math.round((1 - travel) * -326);
  const y = 78;
  ctx.save();
  ctx.globalAlpha = Math.min(1, travel * 1.35);
  // Black-and-white shutters and a bold double-frame echo the DS route banner.
  ctx.fillStyle = '#111820';
  ctx.fillRect(x, y, 320, 82);
  ctx.fillStyle = '#f2f0e4';
  ctx.fillRect(x + 5, y + 5, 310, 72);
  ctx.fillStyle = '#171f2b';
  ctx.fillRect(x + 8, y + 8, 304, 3);
  ctx.fillRect(x + 8, y + 71, 304, 3);
  ctx.fillStyle = '#d5d8d1';
  ctx.fillRect(x + 13, y + 16, 294, 48);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + 17, y + 20, 286, 40);
  ctx.fillStyle = '#253446';
  ctx.font = 'bold 7px "Pokemon DS", Arial, sans-serif';
  ctx.fillText('NOW ENTERING', x + 24, y + 32);
  ctx.fillStyle = '#172638';
  ctx.font = 'bold 16px "Pokemon DS", Arial, sans-serif';
  const title = locationCard.name.toUpperCase();
  ctx.textAlign = 'center';
  ctx.fillText(title, x + 160, y + 52, 274);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5a6f78';
  ctx.font = 'bold 6px "Pokemon DS", Arial, sans-serif';
  ctx.fillText('MELLORA REGION', x + 24, y + 66);
  ctx.fillStyle = '#9eafae';
  ctx.fillRect(x + 110, y + 63, 190, 1);
  ctx.restore();
}

async function afterStep() {
  if (S.room) return;
  sfx.footstep(S.map, tileAt(S.x, S.y), !!(S.flags.bicycle && S.flags.bikeOn));
  for (const n of (NPCS[S.map] || [])) {
    if (n.trainer && !S.beaten[S.map + n.x + n.y] && Math.abs(n.x - S.x) + Math.abs(n.y - S.y) === 1) {
      return talk(n);
    }
  }
  const md = MAPS[S.map];
  if (tileAt(S.x, S.y) === 'G' && S.party.length && Math.random() < 0.12) {
    const name = md.grass[Math.floor(Math.random() * md.grass.length)];
    const partyAverage = S.party.length ? S.party.reduce((sum, mal) => sum + (Number(mal.lv) || 1), 0) / S.party.length : md.lv[0];
    const levelCenter = Math.max(md.lv[0], Math.min(md.lv[1], Math.round(partyAverage)));
    const lv = Math.max(md.lv[0], Math.min(md.lv[1], levelCenter + Math.floor(Math.random() * 3) - 1));
    sfx.encounter();
    await battle([makeMal(name, lv)], null);
    return;
  }
  save();
}

async function interactTile(t, x, y) {
  if (t === 'P') {
    const prop = (CITY_PROPS[S.map] || []).find((item) => item.x === x && item.y === y);
    if (!prop) return say('A small town fixture.');
    sfx.cityProp(prop.kind);
    return sayAll([prop.title, prop.text]);
  }
  if (t === 'R') {
    if (S.map === 'pocketown') return sayAll(['COVO TOWN', 'A quiet town where every journey begins.']);
    if (S.map === 'whisperwood') {
      if (x === 12 && y === 10) return sayAll(['OMBRA WOODS', 'Follow the old trail through the trees. Watch for tall grass and Wishbit stones.']);
      if (x === 28 && y === 20) return sayAll(['EASTERN POND TRAIL', 'Follow the winding path east to the quiet pond clearing.']);
      if (x === 12 && y === 35) return sayAll(['SOUTHERN TRAILHEAD', 'The path leads back to Solara City.']);
      return say('A weathered forest sign. The lettering has almost faded away.');
    }
    if (S.map === 'starlit') return sayAll(['ALTO RIDGE', 'A narrow mountain path climbs toward the League.']);
    return sayAll([MAPS[S.map].name.toUpperCase(), 'Stay on the marked path.']);
  }
  if (t === 'E') {
    if (S.map === 'pocketown' && x === 15 && y === 12) return enterRoom('gym', x, y + 1);
    if (S.map === 'sunmeadow' && x === 16 && y === 12) {
      if (!S.badges.includes('Meadow Badge')) return say('The Solara City Gym is closed until you earn the Meadow Badge.');
      return enterRoom('gym2', x, y + 1);
    }
    return;
  }
  if (t === 'B') {
    const key = S.map + x + y;
    if (S.wishbits.includes(key)) return say('Just a boulder.');
    S.wishbits.push(key);
    sfx.catch();
    return sayAll([`You found a shining WISHBIT! (${S.wishbits.length}/3)`, 'Professor Lotus might want to see this.']);
  }
  if (S.map === 'sunmeadow') {
    if (x === 4 && y === 5) return enterRoom('center', x, y + 1);
    if (x === 15 && y === 5) return shop();
    if (x === 3 && y === 12) {
      if (!S.flags.solaraHouseA) {
        S.flags.solaraHouseA = true;
        S.bag.Potion = (S.bag.Potion || 0) + 2;
        S.bag.Berry = (S.bag.Berry || 0) + 1;
        save();
        await enterRoom('house', x, y + 1);
        return sayAll(['A Solara resident welcomes you inside.', '“Travellers should never leave town unprepared.”', 'You received 2 Potions and a Berry!']);
      }
      return enterRoom('house', x, y + 1);
    }
    if (x === 14 && y === 12) {
      if (!S.flags.solaraHouseB) {
        S.flags.solaraHouseB = true;
        S.bag.Berry = (S.bag.Berry || 0) + 2;
        S.money += 250;
        save();
        await enterRoom('house', x, y + 1);
        return sayAll(['An elderly collector invites you in to look at their little display.', 'They give you 2 Berries and ₽250 for helping carry a parcel earlier.']);
      }
      return enterRoom('house', x, y + 1);
    }
    if (t === 'D') return enterRoom('house', x, y + 1);
    return;
  }
  if (S.map !== 'pocketown') return;
  if (x === 4 && y === 3) {
    await enterRoom('house', x, y + 1);
    healAll();
    return sayAll(['Mom: Welcome home, sweetie!', 'Your Pocketmals have had a good rest.']);
  }
  if (x === 15 && y === 3) return enterRoom('lab', x, y + 1);
  if (x === 4 && y === 8) return enterRoom('center', x, y + 1);
  if (x === 15 && y === 8) return shop();
  if (t === 'D') return enterRoom('house', x, y + 1);
}
function healAll() {
  S.party.forEach((m) => {
    m.cur = m.maxhp;
    ensureMovePP(m);
    for (const move of (m.moves || [])) m.pp[move] = maxMovePP(move);
  });
  sfx.centerHeal();
  save();
}

function canClaimWishbitGift() {
  return Boolean(S.flags.starter) && S.wishbits.length >= 3 && !S.flags.wishbitGift;
}

async function claimWishbitGift() {
  await sayAll([
    'Professor Lotus: Three Wishbits! Their light has found a pattern...',
    'The stones glow together, and two small Pocketmals emerge from the glow.',
    'Professor Lotus: I promised you one of these as a research gift. Lovlittle and Malittle are both ready to join you, but you may choose only one.'
  ]);
  let pick = -1;
  while (pick < 0) {
    pick = await choose(['Lovlittle  /  FAIRY-NORMAL', 'Malittle  /  DARK-GHOST'], 'Choose your one Wishbit gift');
  }
  const name = ['Lovlittle', 'Malittle'][pick];
  // Record the one-time choice before adding the gift so the event cannot repeat.
  S.flags.wishbitGift = name;
  save();
  const gift = makeMal(name, 10, null, Math.random() < 1 / pocketmalShinyOdds());
  await addMal(gift);
  save();
  await sayAll([
    `Professor Lotus: ${name} is your gift. I'll record what we learned from the stones.`,
    `${name} joined your team, or was sent to the MALBOX if your party was full.`,
    'Professor Lotus: The other Pocketmal will remain here at the lab. This choice is yours alone.'
  ]);
}

async function pip() {
  if (!S.flags.starter) {
    await sayAll([
      'Professor Lotus: Welcome! I am Professor Lotus, and I study the bonds between people and Pocketmals.',
      'Professor Lotus: These three young Pocketmals have been raised in our habitat chambers. I have watched each one develop its own habits and personality.',
      'Tessa: You said we could meet them today! How do we choose?',
      'Professor Lotus: The chambers are linked to my research console. I will open their habitats together so you can meet each one before deciding.'
    ]);
    // Reveal each habitat separately so the player can actually meet the
    // three partners before the choice menu appears.
    for (const name of STARTER_NAMES) {
      starterReveal = { name, start: frame };
      sfx.release();
      await say(
        `${name} steps out of its habitat chamber. Its ${MALS[name].type}-type markings catch the lab lights.`
      );
    }
    starterReveal = { all: true, start: frame };
    sfx.opening();
    await sayAll([
      'All three habitat chambers are open. The Pocketmals look around the lab, each with a different little manner.',
      'Professor Lotus: Take your time. A good partnership begins with understanding, not just strength.',
      'Tessa: They are all so different! Which one feels right to you?'
    ]);
    let pick = -1;
    while (pick < 0) {
      pick = await choose(
        STARTER_NAMES.map((name) => `${name}  /  ${MALS[name].type.toUpperCase()}`),
        'Choose your first partner'
      );
    }

    const name = STARTER_NAMES[pick];
    const starterProfile = STARTER_PROFILES[name];
    const starter = makeMal(name, 5, starterProfile.personality);
    starterReveal = { name, start: frame };
    sfx.release();
    await sayAll([
      `Professor Lotus: Excellent. I will open the habitat chamber for ${name}.`,
      `${name} steps forward and approaches you. It seems curious about its new trainer.`,
      'Professor Lotus: Hold out your hand slowly. Let your new partner come to you.'
    ]);
    sfx.itemGet();
    await addMal(starter);

    const rivalStarter = RIVAL_STARTERS[name];

    S.flags.starter = name;
    S.flags.starterPersonality = starterProfile.personality;
    S.flags.rivalStarter = rivalStarter;
    S.flags.runningShoes = true;
    S.bag.Malball = 5;
    S.bag.Potion = 3;
    S.bag.Berry = 0;
    S.flags.maldex = true;
    S.flags.friendIntroduced = true;
    save();

    await sayAll([
      `Professor Lotus: Excellent choice. ${name} is ${starterProfile.personality}, and looks ready to explore Mellora with you.`,
      `Tessa: Then I'll choose ${rivalStarter}! I want to see how our partners grow together.`,
      'Professor Lotus: Your Maldex will record what you discover. I packed five Malballs and three Potions.',
      'Professor Lotus: Your first field assignment is simple: travel to Route 1, observe the local Pocketmals, and make careful notes.',
      "Tessa: I will head out first. Meet me on Route 1 — I want to compare notes!",
      'Professor Lotus: Remember, your partner is not a tool for research. Treat each other with patience and respect.'
    ]);
    return;
  }

  if (canClaimWishbitGift()) return claimWishbitGift();

  return say(`Professor Lotus: Your Maldex records ${Object.keys(S.caught).length} of ${MAL_LIST.length} Pocketmals caught. Keep up your field research!`);
}
async function shop() {
  sfx.shopBell();
  const catalog = { ...ITEMS, ...TMS };
  const names = Object.keys(catalog);
  while (true) {
    const i = await choose(names.map((n) => `${n}  $${catalog[n].price}`).concat(['Leave']), `Shop  Money $${S.money}`);
    if (i < 0 || i === names.length) return;
    const n = names[i];
    if (S.money < catalog[n].price) await say('Not enough money!');
    else {
      S.money -= catalog[n].price;
      S.bag[n] = (S.bag[n] || 0) + 1;
      sfx.ok();
      if (TMS[n]) await say(`${n} teaches ${TMS[n].move}. Use it from the Bag on a partner.`);
    }
  }
}

async function addMal(m, options = {}) {
  S.seen[m.name] = S.caught[m.name] = true;
  if (options.askNickname !== false) {
    await say(`Would you like to give ${m.name} a nickname?`);
    if (await choose(['Give a nickname', 'Keep species name'], 'Name your Pocketmal') === 0) {
      m.nickname = await askNickname(m.name) || '';
    }
  }
  if (S.party.length < 6) S.party.push(m);
  else {
    S.box.push(m);
    playMalCry(m.name, 'caught');
    return say(`${malName(m)} was sent to the MALBOX.`);
  }
  playMalCry(m.name, 'caught');
}

async function talk(n) {
  if (n.id === 'guard') {
    return sayAll([
      'Town Guide: The northern road leads to Route 1.',
      'Professor Lotus is expecting you at the research lab. You should choose a partner before heading out.'
    ]);
  }

  if (n.id === 'lumi') {
    if (!S.flags.lumiMet) {
      S.flags.lumiMet = true;
      S.bag.Malball = (S.bag.Malball || 0) + 3;
      S.bag.Berry = (S.bag.Berry || 0) + 2;
      save();
      await sayAll([
        'Mira: Oh, hello! I help Professor Lotus record Pocketmal sightings.',
        'I get a little shy meeting new trainers, but your partner seems kind.',
        'These spare Malballs and Berries might help you on Route 1.'
      ]);
    }
    if (!(S.bag['Shiny Charm'] > 0)) {
      S.bag['Shiny Charm'] = 1;
      save();
      sfx.itemGet();
      await say('Mira gave you the Shiny Charm!');
      await say('It gently improves your chance of meeting a shiny Pocketmal. I hope it brings you luck!');
    }
    return say('Mira: The best field notes come from watching Pocketmals patiently. They do all sorts of things when they think nobody is looking.');
  }

  if (n.id === 'lumi2') {
    return sayAll([
      'Mira: You made it to Solara City! I did too.',
      'A Pufflet landed beside my notebook today. I think it recognised its own song in my recording.',
      'Your partner looks happy following you. I hope I can be that confident with my own team one day.'
    ]);
  }

  if (n.id === 'mimi') {
    if (!S.flags.starter) return say("Tessa: Professor Lotus is waiting at the lab. Come on — this is the day we choose our partners!");
    if (!S.flags.sunmeadowVisited) {
      return sayAll([
        "Tessa: I have been practising my throws with my new partner.",
        "Let us make it to Solara City first. Then we can have our first proper battle!"
      ]);
    }

    const rival = S.flags.rivalStarter || RIVAL_STARTERS[S.flags.starter];

    await sayAll([
      "Tessa: There you are! I have been training with my partner since we left the lab.",
      "A battle is the best way to see how much we have learned. Ready?"
    ]);

    const won = await battle(
      [makeMal(rival, 7)],
      { name: 'Tessa', money: 350, kind: 'rival' }
    );

    if (won) {
      S.flags.rival = true;
      save();
      await sayAll([
        "Tessa: That was close! Your partner has really come a long way.",
        "I am going to keep training. Next time, I will not make it easy for you!"
      ]);
    } else {
      await say("Tessa: Do not worry. We will both get stronger with every trip along the routes.");
    }
    return;
  }

  if (n.trainer) {
    const key = S.map + n.x + n.y;
    if (S.beaten[key]) return say(`${n.trainer}: Well battled. Maybe we'll meet again on another route.`);
    const eliteWins = Array.isArray(S.flags.eliteFourWins) ? S.flags.eliteFourWins : [];
    if (n.eliteFour > 1 && !eliteWins.includes(n.eliteFour - 1)) return say(`${n.trainer}: The previous Elite Four member must be defeated before I can accept your challenge.`);
    if (n.champion && eliteWins.length < 4) return say('Champion Kael: Defeat all four members of the Elite Four before challenging me.');

    if (n.champion || n.eliteFour) {
      await sayAll(n.intro || []);
    } else if (n.boss) {
      await sayAllWithTheme([
        'Admin Vex: So the professor sent children to interfere.',
        'Admin Vex: Team Meridian does not steal Wishbits for toys. We realign the meridian.',
        'Admin Vex: Bonded energy is wasted on sentiment. Watch how a true lattice is built.',
      ], 'meridianDialogue');
    } else if (n.meridian) {
      await sayAllWithTheme([
        `${n.trainer}: Halt. This sector is under Meridian authority.`,
        `${n.trainer}: Hand over any Wishbit readings — or prove you can stand in our way.`,
      ], 'meridianDialogue');
    } else {
      await say(`${n.trainer}: Let's see what your Pocketmals can do!`);
    }

    const won = await battle(
      n.team.map(([nm, lv]) => makeMal(nm, lv)),
      { name: n.trainer, money: n.money, kind: n.champion ? 'champion' : n.eliteFour ? 'elite' : n.boss ? 'meridian' : n.meridian ? 'meridian' : n.gymLeader ? 'gym' : 'trainer' }
    );

    if (won) {
      S.beaten[key] = true;
      if (n.eliteFour) {
        const wins = new Set(Array.isArray(S.flags.eliteFourWins) ? S.flags.eliteFourWins : []);
        wins.add(n.eliteFour);
        S.flags.eliteFourWins = [...wins].sort((a, b) => a - b);
        await sayAll(n.victory || []);
      }
      if (n.champion) {
        S.flags.leagueChampionDefeated = true;
        S.flags.melloraChampionSeen = true;
        S.bag['Champion Crest'] = 1;
        await sayAll([
          'Kael: You did it. Mellora has a new Champion.',
          'Your partners stood with you through every route, every Gym, and every challenge.',
          'Professor Lotus (via radio): Your fieldwork has become part of Mellora history. I could not be prouder.',
          'Tessa: Champion! I knew you and your partners could do it. Our next journey starts whenever you are ready.',
          'CHAMPION OF MELLORA',
          'You received the CHAMPION CREST. Your victory is saved.'
        ]);
      }
      save();
      if (n.boss) {
        S.flags.chapter1 = true;
        S.flags.groveEmblem = true;
        if (!S.badges.includes('Grove Badge')) S.badges.push('Grove Badge');
        S.flags.starlitOpen = true;
        save();
        await sayAll([
          'Admin Vex: ...Impressive. But the meridian does not end in this wood.',
          'Admin Vex: Team Meridian will map every node from Solara City to the ridge.',
          'Admin Vex: Next time, sentiment will not save you.',
          'The indigo coats vanish between the trees. The Wishbit stones grow quieter.',
          'CHAPTER 1 COMPLETE',
          'Ombra Woods is free — for now. Report to Professor Lotus when you can.',
          'The forest has entrusted you with the GROVE EMBLEM. Alto Ridge now lies open beyond the trees.',
        ]);
      }
    }
    return;
  }

  return sayAll(n.text || ['The person has nothing more to say.']);
}
async function interact() {
  if (S.room) {
    if (S.y >= 5 && S.y <= 9 && Math.abs(S.x - 10) <= 2) {
      if (S.room.type === 'lab') return pip();
      if (S.room.type.startsWith('gym')) return gymLeader();
      if (S.room.type === 'center') {
        await say('Nurse Fern: Welcome to the Mellora Healing Center!');
        healAll();
        save();
        return say('Your Pocketmals are all healed. Your game has been saved!');
      }
    }
    if (S.y === 13 && S.x === 10) {
      leaveRoom();
      return;
    }
    return say(S.room.type === 'lab'
      ? 'Professor Lotus is just ahead. Walk up to the counter to talk.'
      : S.room.type === 'gym'
        ? 'Leader Rowan is on the mat. Walk up to begin a friendly challenge.'
        : S.room.type === 'house'
          ? 'A cosy home. Press down at the entrance to leave.'
          : 'The healing counter is just ahead.');
  }
  const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[S.dir];
  const x = S.x + d[0], y = S.y + d[1];
  const n = npcAt(x, y);
  if (n) return talk(n);
  const t = tileAt(x, y);
  if ('DBREP'.includes(t)) return interactTile(t, x, y);
}

// ---------- Pause menu ----------
const MENU_ITEMS = [
  { label: 'PARTNER', page: 'party', color: '#53c7a5' },
  { label: 'MALDEX', page: 'dex', color: '#f08c74' },
  { label: 'BAG', page: 'bag', color: '#f3c857' },
  { label: 'TRAINER CARD', page: 'trainer', color: '#83aef2' },
  { label: 'SAVE', page: 'save', color: '#b887dc' },
  { label: 'OPTIONS', page: 'options', color: '#58ccb4' },
  { label: 'MALBOX', page: 'box', color: '#c28bd7' },
  { label: 'REGION MAP', page: 'map', color: '#83c66e' },
];
const BAG_CATEGORIES = ['MEDICINE', 'POKE BALLS', 'KEY ITEMS', 'OTHER'];
let menuState = null;
function pauseMenu() {
  menuState = { page: 'home', selection: 0, category: 0, dexView: false, boxScroll: 0 };
  mode = 'menu';
}
function closeMenu() {
  menuState = null;
  mode = 'world';
}
function menuBagItems() {
  const keys = Object.keys(S.bag).filter((name) => S.bag[name] > 0);
  if (menuState.category === 0) return keys.filter((name) => ['Potion', 'Super Potion', 'Berry'].includes(name));
  if (menuState.category === 1) return keys.filter((name) => name.includes('Malball'));
  if (menuState.category === 2) return [...(S.flags.maldex ? ['Maldex'] : []), ...(S.flags.runningShoes ? ['Running Shoes'] : [])];
  return keys.filter((name) => !['Potion', 'Super Potion', 'Berry'].includes(name) && !name.includes('Malball'));
}
function openMenuPage(page) {
  if (page === 'close') return closeMenu();
  if (page === 'save') {
    save();
    menuState.page = 'saved';
    menuState.selection = 0;
    return;
  }
  menuState.page = page;
  menuState.selection = 0;
  menuState.dexView = false;
}
function changeMenuSelection(delta) {
  if (menuState.page === 'home') {
    const col = menuState.selection % 2;
    const row = Math.floor(menuState.selection / 2);
    if (delta === 'left' || delta === 'right') {
      const candidate = row * 2 + (col === 0 ? 1 : 0);
      if (candidate < MENU_ITEMS.length) menuState.selection = candidate;
    } else {
      const rows = Math.ceil(MENU_ITEMS.length / 2);
      const nextRow = (row + (delta === 'up' ? rows - 1 : 1)) % rows;
      const candidate = nextRow * 2 + col;
      if (candidate < MENU_ITEMS.length) menuState.selection = candidate;
      else if (candidate - 1 < MENU_ITEMS.length) menuState.selection = candidate - 1;
    }
  } else if (menuState.page === 'bag') {
    if (delta === 'left' || delta === 'right') {
      menuState.category = (menuState.category + (delta === 'left' ? BAG_CATEGORIES.length - 1 : 1)) % BAG_CATEGORIES.length;
      menuState.selection = 0;
    } else {
      const count = menuBagItems().length;
      if (count) menuState.selection = (menuState.selection + (delta === 'up' ? count - 1 : 1)) % count;
    }
  } else if (menuState.page === 'party') {
    if (S.party.length) menuState.selection = (menuState.selection + (delta === 'up' ? S.party.length - 1 : 1)) % S.party.length;
  } else if (menuState.page === 'box') {
    const count = S.box.length;
    if (count) {
      const step = delta === 'left' ? -1 : delta === 'right' ? 1 : delta === 'up' ? -3 : 3;
      menuState.selection = Math.max(0, Math.min(count - 1, menuState.selection + step));
      menuState.boxScroll = Math.floor(menuState.selection / 12) * 12;
    }
  } else if (menuState.page === 'dex') {
    menuState.selection = (menuState.selection + (delta === 'up' ? MAL_LIST.length - 1 : 1)) % MAL_LIST.length;
  } else if (menuState.page === 'options' && (delta === 'up' || delta === 'down')) {
    const count = 6;
    menuState.selection = (menuState.selection + (delta === 'up' ? count - 1 : 1)) % count;
  }
}
function useMenuBagItem(name) {
  if (name === 'Maldex') {
    menuState.page = 'dex';
    menuState.selection = 0;
    menuState.dexView = false;
    return;
  }
  if (name === 'Running Shoes') {
    S.flags.running = !S.flags.running;
    return;
  }
  if (name === 'Malball' || name === 'Great Malball') return;
  if (!['Potion', 'Super Potion', 'Berry'].includes(name)) return;
  const mal = S.party.find((member) => member.cur > 0 && member.cur < member.maxhp);
  if (!mal) return;
  const healing = name === 'Potion' ? 25 : name === 'Super Potion' ? 60 : 15;
  mal.cur = Math.min(mal.maxhp, mal.cur + healing);
  S.bag[name]--;
  sfx.heal();
}
function activateMenuSelection() {
  if (menuState.page === 'dex') {
    if (menuState.dexView) menuState.dexView = false;
    else menuState.dexView = true;
    return;
  }
  if (menuState.page === 'home') {
    openMenuPage(MENU_ITEMS[menuState.selection].page);
  } else if (menuState.page === 'bag') {
    const name = menuBagItems()[menuState.selection];
    if (name) useMenuBagItem(name);
  } else if (menuState.page === 'party') {
    const [mal] = S.party.splice(menuState.selection, 1);
    if (mal) S.party.unshift(mal);
    menuState.selection = 0;
  } else if (menuState.page === 'box') {
    const index = menuState.selection;
    if (S.box[index]) {
      const [mal] = S.box.splice(index, 1);
      if (S.party.length < 6) {
        S.party.push(mal);
      } else {
        // With a full party, swap the selected stored Pocketmal with the lead.
        const oldLead = S.party[0];
        S.party[0] = mal;
        S.box.push(oldLead);
      }
      menuState.selection = Math.max(0, Math.min(index, S.box.length - 1));
      menuState.boxScroll = Math.floor(menuState.selection / 12) * 12;
      save();
    }
  } else if (menuState.page === 'options') {
    if (menuState.selection === 0) setMuted(!muted);
    else if (menuState.selection === 1) {
      gameSettings.soundEffects = !gameSettings.soundEffects;
      saveSettings();
    } else if (menuState.selection === 2) {
      gameSettings.textSpeed = (gameSettings.textSpeed + 1) % 3;
      saveSettings();
    } else if (menuState.selection === 3) {
      gameSettings.frameStyle = (gameSettings.frameStyle + 1) % 3;
      saveSettings();
    } else if (menuState.selection === 4) {
      if (S.flags.runningShoes) S.flags.running = !S.flags.running;
      else S.flags.runningShoes = true;
    } else {
      const seasons = ['spring', 'summer', 'autumn', 'winter'];
      setGameSeason(seasons[(seasons.indexOf(S.season || 'spring') + 1) % seasons.length]);
    }
  } else if (menuState.page === 'saved') {
    exportSaveFile();
    closeMenu();
  } else if (menuState.page === 'trainer') {
    save();
  }
}
function handleMenuKey(key) {
  if (!menuState) return;
  if (key === 'b') {
    if (menuState.page === 'dex' && menuState.dexView) {
      menuState.dexView = false;
      return;
    }
    if (menuState.page === 'home') closeMenu();
    else {
      menuState.page = 'home';
      menuState.selection = 0;
    }
    return;
  }
  if (key === 'y') {
    if (menuState.page === 'dex' && S.flags.maldex) {
      const speciesName = MAL_LIST[menuState.selection];
      if (S.seen[speciesName]) playMalCry(speciesName, 'preview');
      return;
    }
    if (S.flags.runningShoes) S.flags.running = !S.flags.running;
    return;
  }
  if (key === 'x' && menuState.page !== 'home') {
    if (menuState.page === 'dex' && menuState.dexView) { menuState.dexView = false; return; }
    menuState.page = 'home';
    menuState.selection = 0;
    return;
  }
  if (['up', 'down', 'left', 'right'].includes(key)) changeMenuSelection(key);
  if (key === 'a') activateMenuSelection();
}
function menuPanel(g, x, y, width, height, selected = false) {
  g.fillStyle = selected ? '#244d68' : '#182e45';
  g.fillRect(x, y, width, height);
  g.strokeStyle = selected ? '#55e2ed' : '#466581';
  g.lineWidth = selected ? 2 : 1;
  g.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  g.lineWidth = 1;
}
function menuLabel(g, label, x, y, color = '#eaf5ff', size = 10) {
  g.fillStyle = color;
  g.font = `bold ${Math.max(9, Math.round(size * 1.3))}px "Pokemon DS", Arial, sans-serif`;
  g.fillText(label, x, y);
}
function drawMenuWrappedText(g, value, x, y, maxWidth, color = '#514637', size = 6, lineHeight = 10, maxLines = 4) {
  const font = `bold ${Math.max(9, Math.round(size * 1.3))}px "Pokemon DS", Arial, sans-serif`;
  g.font = font;
  g.fillStyle = color;
  const words = String(value || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && g.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((text, index) => g.fillText(text, x, y + index * lineHeight));
  return lines.length;
}
function menuFrame(g, title) {
  g.fillStyle = '#101d31';
  g.fillRect(0, 0, 320, 240);
  g.fillStyle = '#17283f';
  g.fillRect(5, 5, 310, 230);
  g.fillStyle = '#203953';
  g.fillRect(9, 9, 302, 22);
  menuLabel(g, title, 16, 24, '#d8f6ff', 10);
  menuLabel(g, `${S.name}   $${S.money}`, 184, 24, '#9bbbd1', 8);
  g.fillStyle = '#41637c';
  g.fillRect(11, 34, 298, 1);
}
function drawClassicMenuIcon(g, type, x, y, color) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 2;
  if (type === 'party') {
    g.beginPath();
    g.arc(16, 16, 13, Math.PI, 0);
    g.stroke();
    g.beginPath();
    g.arc(16, 16, 13, 0, Math.PI);
    g.stroke();
    g.fillRect(3, 15, 26, 3);
    g.beginPath();
    g.arc(16, 16, 4, 0, Math.PI * 2);
    g.stroke();
  } else if (type === 'dex') {
    g.strokeRect(6, 3, 21, 28);
    g.strokeRect(2, 7, 7, 21);
    g.beginPath();
    g.moveTo(12, 10); g.lineTo(22, 10);
    g.moveTo(12, 16); g.lineTo(22, 16);
    g.moveTo(12, 22); g.lineTo(19, 22);
    g.stroke();
  } else if (type === 'bag') {
    g.beginPath();
    g.moveTo(5, 11); g.lineTo(9, 6); g.lineTo(23, 6); g.lineTo(28, 12);
    g.lineTo(26, 29); g.lineTo(7, 29); g.closePath();
    g.stroke();
    g.beginPath();
    g.arc(16, 11, 4, Math.PI, 0);
    g.stroke();
    g.fillRect(14, 17, 5, 5);
  } else if (type === 'trainer') {
    g.strokeRect(3, 6, 27, 21);
    g.beginPath();
    g.arc(11, 14, 3, 0, Math.PI * 2);
    g.fill();
    g.fillRect(17, 11, 9, 2);
    g.fillRect(17, 16, 7, 2);
    g.fillRect(7, 21, 20, 2);
  } else if (type === 'save') {
    g.beginPath();
    g.moveTo(5, 27); g.lineTo(9, 12); g.lineTo(25, 4); g.lineTo(22, 21); g.lineTo(12, 29); g.closePath();
    g.stroke();
    g.beginPath();
    g.moveTo(11, 22); g.lineTo(22, 8);
    g.stroke();
  } else if (type === 'options') {
    g.strokeRect(3, 5, 27, 23);
    g.strokeRect(9, 9, 14, 10);
    g.fillRect(11, 22, 4, 2);
    g.fillRect(17, 22, 4, 2);
    g.beginPath();
    g.moveTo(7, 14); g.lineTo(11, 14);
    g.stroke();
  } else if (type === 'box') {
    g.strokeRect(3, 5, 27, 23);
    g.strokeRect(8, 10, 7, 7);
    g.strokeRect(18, 10, 7, 7);
    g.fillRect(8, 20, 17, 3);
  } else {
    g.beginPath();
    g.moveTo(3, 26); g.lineTo(11, 14); g.lineTo(17, 20); g.lineTo(23, 10); g.lineTo(30, 26); g.closePath();
    g.stroke();
    g.fillRect(4, 27, 26, 3);
  }
  g.restore();
}
function drawClassicMenuCard(g, item, index, x, y, width, height, selected) {
  g.beginPath();
  g.moveTo(x + 2, y + 2);
  g.lineTo(x + width * 0.39, y + 2);
  g.lineTo(x + width * 0.45, y + 9);
  g.lineTo(x + width - 2, y + 9);
  g.lineTo(x + width - 2, y + height - 2);
  g.lineTo(x + 2, y + height - 2);
  g.closePath();
  g.fillStyle = '#090b0d';
  g.fill();
  g.strokeStyle = selected ? '#82b9ff' : '#08090b';
  g.lineWidth = selected ? 2 : 1;
  g.stroke();
  g.fillStyle = selected ? '#225a7a' : '#3d3e40';
  g.fillRect(x + 6, y + 12, width - 12, height - 17);
  g.fillStyle = selected ? '#12354a' : '#1d1e20';
  g.beginPath();
  g.moveTo(x + 7, y + 12);
  g.lineTo(x + width * 0.4, y + 12);
  g.lineTo(x + width * 0.68, y + height - 5);
  g.lineTo(x + 7, y + height - 5);
  g.closePath();
  g.fill();
  g.strokeStyle = selected ? '#d4edff' : '#b5b7b9';
  g.lineWidth = 1;
  g.strokeRect(x + 5.5, y + 11.5, width - 11, height - 16);
  drawClassicMenuIcon(g, item.page, x + 12, y + 16, item.color);
  g.font = 'bold 11px "Pokemon DS", Arial, sans-serif';
  g.textAlign = 'center';
  g.lineWidth = 2;
  g.strokeStyle = '#222';
  g.strokeText(item.label, x + width * 0.66, y + height * 0.64);
  g.fillStyle = '#f1f3f4';
  g.fillText(item.label, x + width * 0.66, y + height * 0.64);
  g.textAlign = 'left';
  g.lineWidth = 1;
}
function drawClassicMenuHome(g) {
  g.fillStyle = '#2c2d2f';
  g.fillRect(0, 0, 320, 240);
  for (let y = 24; y < 204; y += 16) {
    for (let x = 0; x < 320; x += 16) {
      g.fillStyle = ((x / 16 + y / 16) % 2) ? '#363739' : '#303133';
      g.fillRect(x, y, 14, 14);
      g.fillStyle = '#252628';
      g.fillRect(x + 14, y, 2, 14);
      g.fillRect(x, y + 14, 16, 2);
    }
  }
  g.fillStyle = '#101112';
  g.fillRect(0, 0, 320, 23);
  g.fillStyle = '#08090a';
  g.fillRect(0, 23, 320, 3);
  g.fillStyle = '#7b8b98';
  g.fillRect(0, 24, 320, 1);
  const now = new Date();
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  menuLabel(g, clock, 8, 18, '#f2f3f3', 11);
  menuLabel(g, '■ IR   ■ ONLINE   ■ WIRELESS', 100, 17, '#505255', 8);
  g.strokeStyle = '#e6e9e9';
  g.lineWidth = 2;
  g.strokeRect(292, 5, 17, 15);
  g.fillStyle = '#e6e9e9';
  g.fillRect(296, 3, 9, 3);
  g.fillRect(296, 9, 9, 2);

  MENU_ITEMS.slice(0, 6).forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    drawClassicMenuCard(g, item, index, 4 + col * 158, 31 + row * 57, 154, 52, index === menuState.selection);
  });
  g.fillStyle = '#101112';
  g.fillRect(0, 202, 320, 38);
  g.fillStyle = '#777c80';
  g.fillRect(0, 203, 320, 2);
  MENU_ITEMS.slice(6).forEach((item, offset) => {
    const index = offset + 6;
    const x = 8 + offset * 137;
    g.fillStyle = index === menuState.selection ? '#225a7a' : '#292b2d';
    g.fillRect(x, 210, 128, 22);
    g.strokeStyle = index === menuState.selection ? '#82b9ff' : '#777c80';
    g.strokeRect(x + 0.5, 210.5, 127, 21);
    menuLabel(g, `${index === menuState.selection ? '▶ ' : '  '}${item.label}`, x + 6, 225, '#eef0f1', 8);
  });
  g.strokeStyle = '#f04b3d';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(296, 213); g.lineTo(312, 230);
  g.moveTo(312, 213); g.lineTo(296, 230);
  g.stroke();
  g.lineWidth = 1;
}
function drawGameMenu(g) {
  const page = menuState.page;
  if (page === 'home') {
    drawClassicMenuHome(g);
    return;
  }
  const titles = {
    bag: 'BAG', party: 'YOUR PARTNER', dex: 'MALDEX / FIELD JOURNAL',
    trainer: 'TRAINER CARD', options: 'OPTIONS', box: 'MALBOX / STORAGE', map: 'MELLORA REGION',
    saved: 'GAME SAVED',
  };
  menuFrame(g, titles[page] || 'MENU');
  if (page === 'saved') {
    menuLabel(g, 'YOUR ADVENTURE IS SAVED IN THIS BROWSER.', 22, 70, '#e8f4ee', 8);
    menuLabel(g, 'A BACKUP FILE IS DOWNLOADING NOW.', 22, 92, '#ffe9a5', 8);
    menuLabel(g, 'KEEP pocketmals-save.json.', 22, 112, '#d5e4f1', 8);
    menuLabel(g, 'AFTER AN UPDATE, USE IMPORT SAVE', 22, 132, '#d5e4f1', 8);
    menuLabel(g, 'ON THE TITLE SCREEN.', 22, 148, '#d5e4f1', 8);
    menuLabel(g, 'Z CLOSES THIS SCREEN', 22, 180, '#9bbbd1', 8);
  }
  if (page === 'bag') {
    BAG_CATEGORIES.forEach((category, index) => {
      const y = 41 + index * 29;
      menuPanel(g, 12, y, 100, 25, index === menuState.category);
      menuLabel(g, category, 18, y + 16, index === menuState.category ? '#7fe6ed' : '#d5e4f1', 7);
    });
    const items = menuBagItems();
    menuPanel(g, 116, 41, 190, 122);
    menuLabel(g, BAG_CATEGORIES[menuState.category], 124, 55, '#70dce8', 8);
    if (!items.length) menuLabel(g, 'Nothing here yet.', 126, 82, '#aec3d2', 8);
    items.slice(0, 5).forEach((name, index) => {
      const y = 62 + index * 19;
      const selected = index === menuState.selection;
      if (selected) {
        g.fillStyle = '#28536b';
        g.fillRect(120, y - 11, 182, 17);
      }
      menuLabel(g, `${selected ? '>' : ' '} ${name}`, 125, y, selected ? '#fff4bb' : '#dae7f2', 8);
      const count = ['Maldex', 'Running Shoes', 'Bicycle', 'EXP Share', 'Shiny Charm'].includes(name) ? (name === 'Bicycle' ? (S.flags.bikeOn ? 'ON' : 'OFF') : name === 'EXP Share' ? (S.flags.expShareOn ? 'ON' : 'OFF') : name === 'Running Shoes' ? (S.flags.running ? 'ON' : 'OFF') : 'KEY') : `x${S.bag[name] || 0}`;
      menuLabel(g, count, 270, y, '#a9c4d5', 8);
    });
    menuPanel(g, 12, 166, 294, 39);
    const selectedItem = items[menuState.selection];
    const description = selectedItem === 'Maldex' ? 'A paper field journal with your Pocketmal research.'
      : selectedItem === 'Running Shoes' ? 'Toggle a quick dash while walking.'
      : selectedItem === 'Bicycle' ? 'Toggle your bicycle for faster travel.'
      : selectedItem === 'EXP Share' ? 'Share experience with your other partners.'
      : selectedItem === 'Shiny Charm' ? 'A lucky charm that improves the chance of meeting shiny Pocketmals.'
      : selectedItem ? ITEMS[selectedItem]?.desc || 'A useful thing for your journey.'
        : 'Choose a pocket to see what you are carrying.';
    menuLabel(g, description.slice(0, 48), 19, 183, '#d4e5f0', 8);
    menuLabel(g, 'LEFT/RIGHT POCKET   A USE   B BACK', 18, 222, '#9bbbd1', 7);
    return;
  }
  if (page === 'party') {
    if (!S.party.length) {
      menuLabel(g, 'Your adventure is waiting for a partner!', 24, 75, '#d4e5f0', 8);
    }
    S.party.forEach((mal, index) => {
      const y = 40 + index * 22;
      menuPanel(g, 12, y, 294, 20, index === menuState.selection);
      g.fillStyle = '#101e31';
      g.fillRect(15, y + 1, 22, 20);
      g.drawImage(malSprite(mal.name, Math.floor(frame / 6) % 8, 'front', !!mal.shiny), 16, y + 1, 20, 20);
      menuLabel(g, `${index === 0 ? 'LEAD ' : ''}${mal.shiny ? '★ ' : ''}${malName(mal).slice(0, 12)}`, 42, y + 13, mal.shiny ? '#ffe58b' : '#edf6fa', 8);
      menuLabel(g, `Lv${mal.lv}  ${mal.cur}/${mal.maxhp} HP`, 186, y + 13, '#b8d5e3', 8);
      g.fillStyle = '#3c5264';
      g.fillRect(284, y + 7, 15, 5);
      g.fillStyle = '#68ce8b';
      g.fillRect(284, y + 7, 15 * Math.max(0, Math.min(1, mal.cur / Math.max(1, mal.maxhp))), 5);
    });
    menuPanel(g, 12, 176, 294, 28);
    const lead = S.party[menuState.selection];
    menuLabel(g, lead ? `${MALS[lead.name].types.map((type) => type.toUpperCase()).join('/')}  /  ${MALS[lead.name].ability}` : 'Catch a Pocketmal to fill your team.', 19, 194, '#d4e5f0', 8);
    menuLabel(g, 'A ACTIONS   B BACK', 18, 222, '#9bbbd1', 7);
    return;
  }
  if (page === 'dex') {
    if (!S.flags.maldex) {
      menuPanel(g, 18, 57, 284, 122);
      menuLabel(g, 'NO FIELD JOURNAL YET', 44, 85, '#fff1b7', 10);
      menuLabel(g, 'Professor Lotus will give you a paper', 31, 111, '#d4e5f0', 8);
      menuLabel(g, 'Maldex when you choose your partner.', 29, 128, '#d4e5f0', 8);
      menuLabel(g, 'B BACK', 18, 220, '#9bbbd1', 8);
      return;
    }
    const name = MAL_LIST[menuState.selection];
    const species = MALS[name];
    if (menuState.dexView) {
      // The full entry is designed like a page in the paper field journal.
      g.fillStyle = '#f1e4bf';
      g.fillRect(12, 38, 296, 166);
      g.strokeStyle = '#b39a66';
      g.lineWidth = 2;
      g.strokeRect(13, 39, 294, 164);
      g.strokeStyle = '#d8c79d';
      g.lineWidth = 1;
      for (let py = 88; py < 198; py += 12) { g.beginPath(); g.moveTo(19, py); g.lineTo(301, py); g.stroke(); }
      g.strokeStyle = '#d99a8d';
      g.beginPath(); g.moveTo(250, 44); g.lineTo(250, 198); g.stroke();
      const owned = !!S.caught[name] || !!S.evolved[name];
      const seen = !!S.seen[name];
      menuLabel(g, `NO. ${String(species.id).padStart(3, '0')}  ${seen ? name.toUpperCase() : '???'}`, 20, 53, '#443727', 9);
      if (seen) {
        g.fillStyle = TYPE_COLORS[species.type] || '#8b8b8b';
        g.beginPath();
        g.arc(276, 64, 17, 0, Math.PI * 2);
        g.fill();
        g.drawImage(malSprite(name, Math.floor(frame / 6) % 8, 'front', !!S.shinyCaught?.[name]), 260, 48, 32, 32);
        drawCryIndicator(g, name, 276, 64, 34);
        menuLabel(g, `${species.types.map((type) => type.toUpperCase()).join('/')}  /  ${S.caught[name] ? 'CAUGHT' : S.evolved[name] ? 'EVOLVED' : 'SEEN'}`, 20, 69, '#665741', 7);
        const descriptionLines = drawMenuWrappedText(g, species.dex, 20, 88, 216, '#514637', 6, 10, 4);
        if (!owned) {
          menuLabel(g, 'FIELD NOTES: INCOMPLETE', 20, 147, '#9a6f24', 8);
          menuLabel(g, 'Catch this Pocketmal to unlock its', 20, 164, '#665741', 7);
          menuLabel(g, 'ability details, stats, and evolution.', 20, 176, '#665741', 7);
        } else {
          const abilityY = Math.min(135, 91 + descriptionLines * 10 + 3);
          menuLabel(g, `ABILITY: ${species.ability.toUpperCase()}`, 20, abilityY, '#8b6533', 7);
          drawMenuWrappedText(g, ABILITY_INFO[species.ability] || 'No additional field notes are available.', 20, abilityY + 11, 216, '#514637', 6, 9, 2);
          menuLabel(g, `HP ${species.hp}  ATK ${species.atk}  DEF ${species.def}  SPD ${species.spd}`, 20, 174, '#443727', 6);
          const ev = EVOLUTIONS[name];
          if (ev?.to) menuLabel(g, `EVOLVES AT LV ${ev.level} INTO ${ev.to.toUpperCase()}`, 20, 191, '#39714b', 6);
          else if (ev?.from) menuLabel(g, `EVOLVED FROM ${ev.from.toUpperCase()}`, 20, 191, '#39714b', 6);
          else menuLabel(g, 'NO KNOWN EVOLUTION', 20, 191, '#665741', 6);
        }
      } else {
        menuLabel(g, 'UNDISCOVERED POCKETMAL', 30, 99, '#4f6b7a', 9);
        menuLabel(g, 'Meet one in the wild to begin', 27, 122, '#514637', 8);
        menuLabel(g, 'recording its field notes.', 46, 138, '#514637', 8);
      }
      menuLabel(g, 'Y PLAY CRY   A / B BACK TO LIST', 15, 220, '#655742', 7);
      return;
    }
    const start = Math.max(0, Math.min(menuState.selection - 3, MAL_LIST.length - 8));
    MAL_LIST.slice(start, start + 8).forEach((entryName, offset) => {
      const index = start + offset, y = 40 + offset * 20;
      const seen = !!S.seen[entryName], owned = !!S.caught[entryName] || !!S.evolved[entryName];
      menuPanel(g, 12, y, 129, 18, index === menuState.selection);
      menuLabel(g, `${String(index + 1).padStart(2, '0')} ${owned ? '●' : seen ? '○' : '·'} ${seen ? entryName : '???'}`, 17, y + 13, '#e2eff6', 7);
    });
    menuPanel(g, 148, 40, 158, 158);
    if (S.seen[name]) {
      g.fillStyle = TYPE_COLORS[species.type] || '#8b8b8b';
      g.beginPath();
      g.arc(227, 82, 28, 0, Math.PI * 2);
      g.fill();
      g.drawImage(malSprite(name, Math.floor(frame / 6) % 8, 'front', !!S.shinyCaught?.[name]), 205, 60, 44, 44);
      drawCryIndicator(g, name, 227, 82, 52);
      menuLabel(g, name.toUpperCase(), 160, 123, '#fff1b7', 8);
      menuLabel(g, `${species.types.map((type) => type.toUpperCase()).join('/')} / ${S.caught[name] ? 'CAUGHT' : S.evolved[name] ? 'EVOLVED' : 'SEEN'}`, 160, 138, '#b5d4e4', 7);
      if (S.caught[name] || S.evolved[name]) {
        menuLabel(g, 'FULL ENTRY UNLOCKED', 160, 157, '#87e3bc', 7);
        menuLabel(g, `HP ${species.hp} ATK ${species.atk}`, 160, 171, '#d4e5f0', 7);
        menuLabel(g, `DEF ${species.def} SPD ${species.spd}`, 160, 183, '#d4e5f0', 7);
      } else {
        menuLabel(g, 'catch it to reveal its', 160, 159, '#d4e5f0', 7);
        menuLabel(g, 'complete field notes!', 160, 172, '#d4e5f0', 7);
      }
    } else {
      menuLabel(g, 'UNKNOWN', 190, 89, '#d4e5f0', 9);
      menuLabel(g, 'A mystery to', 184, 111, '#80dce7', 8);
      menuLabel(g, 'discover...', 193, 128, '#d4e5f0', 8);
    }
    menuLabel(g, `SEEN ${Object.keys(S.seen).length}  CAUGHT ${Object.keys(S.caught).length}  A DETAILS  Y CRY`, 16, 220, '#9bbbd1', 7);
    return;
  }
  if (page === 'box') {
    menuPanel(g, 12, 38, 296, 163);
    const first = Math.floor(menuState.selection / 12) * 12;
    menuState.boxScroll = first;
    if (!S.box.length) {
      menuLabel(g, 'YOUR MALBOX IS EMPTY', 80, 95, '#fff1bd', 10);
      menuLabel(g, 'CAUGHT POCKETMALS WILL BE STORED HERE', 32, 116, '#bcd2df', 7);
    } else {
      S.box.slice(first, first + 12).forEach((mal, offset) => {
        const index = first + offset;
        const col = offset % 3, row = Math.floor(offset / 3);
        const x = 16 + col * 98, y = 43 + row * 39;
        const selected = index === menuState.selection;
        menuPanel(g, x, y, 94, 35, selected);
        g.fillStyle = '#0f1e31';
        g.fillRect(x + 3, y + 4, 27, 27);
        g.drawImage(malSprite(mal.name, Math.floor(frame / 6 + index) % 8, 'front', !!mal.shiny), x + 4, y + 4, 25, 25);
        menuLabel(g, malName(mal).slice(0, 9), x + 33, y + 13, mal.shiny ? '#ffe58b' : '#edf6fa', 7);
        menuLabel(g, `Lv${mal.lv}`, x + 33, y + 24, '#a9c4d5', 7);
        g.fillStyle = '#354b5f'; g.fillRect(x + 33, y + 28, 55, 3);
        g.fillStyle = hpRatio(mal) > .5 ? '#73c989' : '#e5b65c';
        g.fillRect(x + 33, y + 28, 55 * hpRatio(mal), 3);
      });
      menuLabel(g, `${first + 1}-${Math.min(first + 12, S.box.length)} / ${S.box.length}`, 240, 218, '#d6e7ef', 7);
    }
    menuPanel(g, 12, 205, 220, 23);
    menuLabel(g, 'A ACTIONS / WITHDRAW', 19, 220, '#fff0bd', 7);
    menuLabel(g, 'B BACK', 246, 220, '#9bbbd1', 8);
    return;
  }
  if (page === 'trainer') {
    menuPanel(g, 14, 43, 292, 147);
    menuLabel(g, S.name.toUpperCase(), 30, 67, '#fff2bc', 15);
    menuLabel(g, `TRAINER  /  ${S.gender.toUpperCase()}`, 30, 88, '#b7d8e8', 9);
    menuLabel(g, `POCKETMALS CAUGHT   ${Object.keys(S.caught).length} / ${MAL_LIST.length}`, 30, 119, '#e4edf5', 8);
    menuLabel(g, `MELLORA MARKS   ${S.badges.length} / 3`, 30, 139, '#f5db88', 8);
    menuLabel(g, `MONEY   $${S.money}`, 30, 159, '#e4edf5', 8);
    menuLabel(g, `${MAPS[S.map].name.toUpperCase()}   /   MELLORA`, 30, 179, '#b7d8e8', 8);
    menuLabel(g, 'A SAVE   B BACK', 17, 220, '#9bbbd1', 8);
    return;
  }
  if (page === 'options') {
    const options = [
      `MUSIC  ${muted ? 'OFF' : 'ON'}`,
      `SOUND EFFECTS  ${gameSettings.soundEffects ? 'ON' : 'OFF'}`,
      `TEXT SPEED  ${['SLOW', 'NORMAL', 'FAST'][gameSettings.textSpeed]}`,
      `FRAME STYLE  ${gameSettings.frameStyle + 1}`,
      `RUNNING SHOES  ${S.flags.running ? 'ON' : 'OFF'}`,
      `SEASON  ${(S.season || 'spring').toUpperCase()}`,
    ];
    options.forEach((label, index) => {
      const y = 38 + index * 27;
      menuPanel(g, 20, y, 280, 23, index === menuState.selection);
      menuLabel(g, label, 30, y + 15, '#eaf5ff', 8);
      menuLabel(g, 'A CHANGE', 247, y + 15, '#80dce7', 7);
    });
    menuLabel(g, 'SUMMER ADDS A STEEL-PAN STYLE MUSIC LAYER', 18, 208, '#9bbbd1', 7);
    menuLabel(g, 'UP/DOWN SELECT   A CHANGE   B BACK', 18, 224, '#9bbbd1', 8);
    return;
  }
  if (page === 'map') {
    const maps = Object.entries(MAPS);
    const positions = [[72, 48], [72, 91], [160, 91], [244, 48], [244, 137], [160, 171]];
    g.strokeStyle = '#5d91a0';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(72, 58); g.lineTo(72, 91); g.lineTo(160, 91); g.lineTo(244, 48); g.lineTo(244, 137); g.lineTo(160, 171);
    g.stroke();
    maps.forEach(([id, map], index) => {
      const [x, y] = positions[index] || [160, 171];
      g.fillStyle = S.map === id ? '#f1d66b' : '#79c7ac';
      g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
      menuLabel(g, map.name.slice(0, 12).toUpperCase(), Math.max(4, Math.min(252, x - 29)), y + 18, '#dcebf0', 6);
    });
    menuLabel(g, `NOW EXPLORING ${MAPS[S.map].name.toUpperCase()}`, 45, 190, '#fff2bc', 9);
    menuLabel(g, `MARKS ${S.badges.length}/3  ELITE ${(S.flags.eliteFourWins || []).length}/4`, 62, 207, '#b7d8e8', 8);
    menuLabel(g, S.flags.leagueChampionDefeated ? 'MELLORA CHAMPION' : 'B BACK', 18, 226, '#9bbbd1', 8);
    return;
  }
  menuLabel(g, 'Your journey has been saved.', 54, 100, '#fff2bc', 11);
  menuLabel(g, 'Your Pocketmal friends will be here', 32, 127, '#d4e5f0', 8);
  menuLabel(g, 'when you are ready to continue.', 43, 144, '#d4e5f0', 8);
  menuPanel(g, 112, 170, 96, 25, true);
  menuLabel(g, 'A CONTINUE', 122, 187, '#eaf5ff', 8);
}
function handleMenuTap(event) {
  if (!menuState || mode !== 'menu') return;
  const bounds = lowerCanvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * W / bounds.width;
  const y = (event.clientY - bounds.top) * H / bounds.height;
  if (menuState.partyAction) {
    if (x >= 70 && x <= 250 && y >= 88 && y < 88 + 5 * 19) {
      menuState.actionSelection = Math.max(0, Math.min(4, Math.floor((y - 88) / 19)));
      activateMenuSelection();
    }
    return;
  }
  if (menuState.boxAction) {
    if (x >= 70 && x <= 250 && y >= 88 && y < 145) {
      menuState.actionSelection = Math.max(0, Math.min(2, Math.floor((y - 88) / 19)));
      activateMenuSelection();
    }
    return;
  }
  if (menuState.page === 'boxSwap' && y >= 58 && y < 58 + S.party.length * 25) {
    menuState.selection = Math.max(0, Math.min(S.party.length - 1, Math.floor((y - 58) / 25)));
    activateMenuSelection();
    return;
  }
  if (menuState.page === 'summary') {
    if (x < 60 && y > 205) changeMenuSelection('left');
    else if (x > 260 && y > 205) changeMenuSelection('right');
    else if (y > 210) handleMenuKey('b');
    return;
  }
  if (menuState.page === 'home') {
    if (y >= 31 && y < 197) {
      const col = Math.floor(x / 160);
      const row = Math.floor((y - 31) / 57);
      const index = row * 2 + col;
      if (col >= 0 && col < 2 && row >= 0 && row < 3 && index < 6) {
        menuState.selection = index;
        sfx.menu();
        activateMenuSelection();
      }
    } else if (y >= 205 && y < 235) {
      let index = -1;
      if (x >= 8 && x < 136) index = 6;
      else if (x >= 145 && x < 273) index = 7;
      else if (x >= 290) return closeMenu();
      if (index >= 0) {
        menuState.selection = index;
        sfx.menu();
        activateMenuSelection();
      }
    }
  } else if (menuState.page === 'bag') {
    if (x >= 12 && x <= 112 && y >= 41 && y < 41 + BAG_CATEGORIES.length * 29) {
      menuState.category = Math.floor((y - 41) / 29);
      menuState.selection = 0;
    } else if (x >= 116 && x <= 306 && y >= 62 && y < 157) {
      const index = Math.floor((y - 62) / 19);
      if (index < menuBagItems().length) {
        menuState.selection = index;
        activateMenuSelection();
      }
    }
  } else if (menuState.page === 'box' && x >= 16 && x < 310 && y >= 43 && y < 199) {
    const first = Math.floor(menuState.selection / 12) * 12;
    const col = Math.min(2, Math.max(0, Math.floor((x - 16) / 98)));
    const row = Math.min(3, Math.max(0, Math.floor((y - 43) / 39)));
    const index = first + row * 3 + col;
    if (index < S.box.length) {
      menuState.selection = index;
      activateMenuSelection();
    }
  } else if (menuState.page === 'party' && y >= 40 && y < 40 + S.party.length * 22) {
    menuState.selection = Math.floor((y - 40) / 22);
    activateMenuSelection();
  } else if (menuState.page === 'dex' && !menuState.dexView && x <= 145 && y >= 40 && y < 200) {
    const start = Math.max(0, Math.min(menuState.selection - 3, MAL_LIST.length - 8));
    menuState.selection = Math.min(MAL_LIST.length - 1, start + Math.floor((y - 40) / 20));
  } else if (menuState.page === 'dex') {
    if (S.flags.maldex) menuState.dexView = !menuState.dexView;
  } else if (menuState.page === 'options') {
    menuState.selection = Math.max(0, Math.min(2, Math.floor((y - 43) / 43)));
    activateMenuSelection();
  } else if (menuState.page === 'saved') {
    closeMenu();
  }
}
lowerCanvas.addEventListener('click', handleMenuTap);
async function regionMap() {
  await sayAll([
    'MELLORA REGION',
    'Covo Town — home, the Lab, and the first Gym.',
    'Route 1 leads north to Solara City. Team Meridian has been spotted there since your first Gym victory; Ombra Woods lies beyond.' ,
    S.badges.includes('Grove Badge')
      ? 'Alto Ridge opens north of Ombra Woods after you earn the Grove Emblem.'
      : 'Earn both Gym Badges and the Grove Emblem to open Alto Ridge.',
    'Your lower screen shows a detailed map of this area.',
    `You have earned ${S.badges.length} of 3 regional marks.`,
  ]);
}
async function gymLeader() {
  const gymType = S.room?.type || 'gym';
  const gyms = {
    gym: {
      leader: 'Rowan', badge: 'Meadow Badge', money: 700,
      intro: ['Leader Rowan: Welcome to the Covo Town Gym!', 'Here we test the bond between trainer and partner — the same bond Team Meridian would rather exploit.', 'Show me steady teamwork. No forced power. Just trust.'],
      team: [['Bramblet', 9], ['Yapup', 10]],
      win: ['Rowan: Clear heads. Kind hearts. That is how Mellora endures.', 'You earned the MEADOW BADGE!', 'Solara City Gym Leader Marina will accept your challenge now.'],
    },
    gym2: {
      leader: 'Marina', badge: 'Tide Badge', money: 1400,
      intro: ['Leader Marina: Welcome to the Solara City Gym!', 'Currents change. So do battles. Read the flow — do not force it the way Meridian forces the meridian lines.'],
      team: [['Ripfin', 14], ['Foamish', 15], ['Wavepup', 16]],
      win: ['Marina: You moved with the water, not against it.', 'You earned the TIDE BADGE!', 'The old forest trail beyond Solara is waiting. Help the woodland wardens if Team Meridian appears.'],
    },

  };
  const gym = gyms[gymType] || gyms.gym;
  if (gymType === 'gym' && !S.flags.sunmeadowVisited) {
    return say('Leader Rowan: Explore Route 1 and Solara City first. Then come back for a friendly Gym challenge!');
  }
  if (gymType === 'gym2' && !S.badges.includes('Meadow Badge')) {
    return say('Leader Marina: Earn the Meadow Badge in Covo Town before challenging this Gym.');
  }
  if (S.badges.includes(gym.badge)) {
    return say(`Leader ${gym.leader}: You already earned the ${gym.badge}. Keep exploring Mellora!`);
  }
  await sayAll(gym.intro);
  const won = await battle(gym.team.map(([name, level]) => makeMal(name, level)), {
    name: `Gym Leader ${gym.leader}`, money: gym.money, kind: 'gym',
  });
  if (won) {
    S.badges.push(gym.badge);
    save();
    await sayAll(gym.win);
  }
}
const malLabel = (m) => `${malName(m)} L${m.lv} ${m.cur}/${m.maxhp}`;
async function partyMenu() {
  const i = await choose(S.party.map(malLabel), 'Party (pick to view / lead)');
  if (i < 0) return;
  const m = S.party[i], sp = MALS[m.name];
  await say(`${malName(m)} (${m.name}) [${sp.types.join('/')}] Ability: ${sp.ability}`);
  await say(`ATK ${m.atk} DEF ${m.def} SPD ${m.spd} XP ${m.xp}/${xpNeed(m.lv)}`);
  await say('Moves: ' + m.moves.join(', '));
  if (i > 0 && (await choose(['Make lead', 'Cancel'])) === 0) S.party.unshift(S.party.splice(i, 1)[0]);
}
async function dexMenu() {
  let idx = 0;
  while (true) {
    const items = MAL_LIST.map((n, k) => `${String(k + 1).padStart(3, '0')} ${S.shinyCaught?.[n] ? '★ ' + n : S.caught[n] ? '● ' + n : S.seen[n] ? '○ ' + n : '???'}`);
    idx = await choose(items, `Maldex  caught ${Object.keys(S.caught).length}`, idx);
    if (idx < 0) return;
    const n = MAL_LIST[idx];
    if (S.seen[n]) await say(`${n} (${MALS[n].types.join('/')}): ${MALS[n].dex}`);
  }
}
async function boxMenu() {
  if (!S.box.length) return say('The Malbox is empty.');
  const i = await choose(S.box.map(malLabel), 'Malbox: pick to swap into party');
  if (i < 0) return;
  if (S.party.length < 6) S.party.push(S.box.splice(i, 1)[0]);
  else {
    const j = await choose(S.party.map(malLabel), 'Swap with...');
    if (j >= 0) [S.party[j], S.box[i]] = [S.box[i], S.party[j]];
  }
}
async function bagMenu(inBattle) {
  const names = Object.keys(S.bag).filter((n) => S.bag[n] > 0);
  const i = await choose(names.map((n) => `${n} x${S.bag[n]}`), 'Bag');
  if (i < 0) return null;
  const n = names[i];
  if (n.includes('Potion') || n === 'Berry') {
    const j = await choose(S.party.map(malLabel), 'Use on...');
    if (j < 0) return null;
    const m = S.party[j];
    if (m.cur <= 0 || m.cur === m.maxhp) {
      await say('It won\'t have any effect.');
      return null;
    }
    const healing = n === 'Potion' ? 25 : n === 'Super Potion' ? 60 : n === 'Hyper Potion' ? 120 : 15;
    m.cur = Math.min(m.maxhp, m.cur + healing);
    S.bag[n]--;
    sfx.heal();
    await say(`${malName(m)} recovered HP!`);
    return 'used';
  }
  if (n === 'Revive') {
    const fainted = S.party.filter((member) => member.cur <= 0);
    if (!fainted.length) {
      await say('It would have no effect.');
      return null;
    }
    const j = await choose(fainted.map(malLabel), 'Revive which partner?');
    if (j < 0) return null;
    const target = fainted[j];
    target.cur = Math.max(1, Math.floor(target.maxhp / 2));
    S.bag.Revive--;
    sfx.heal();
    await say(`${malName(target)} returned to the battle!`);
    return 'used';
  }
  if (TMS[n]) {
    if (inBattle) {
      await say('TMs can only be used outside of battle.');
      return null;
    }
    const move = TMS[n].move;
    const j = await choose(S.party.map(malLabel), `Teach ${move} to...`);
    if (j < 0) return null;
    const mal = S.party[j];
    if ((mal.moves || []).includes(move)) {
      await say(`${malName(mal)} already knows ${move}.`);
      return null;
    }
    if ((mal.moves || []).length < 4) {
      mal.moves.push(move);
      ensureMovePP(mal);
      S.bag[n]--;
      sfx.ok();
      await say(`${malName(mal)} learned ${move}!`);
      return 'used';
    }
    const forget = await choose(mal.moves.map((mv) => `Forget ${mv}`).concat(['Cancel']), `Replace which move with ${move}?`);
    if (forget < 0 || forget >= mal.moves.length) return null;
    const lost = mal.moves[forget];
    mal.moves[forget] = move;
    if (mal.pp) { delete mal.pp[lost]; mal.pp[move] = maxMovePP(move); }
    ensureMovePP(mal);
    S.bag[n]--;
    sfx.ok();
    await say(`1... 2... 3... Poof! ${malName(mal)} forgot ${lost} and learned ${move}!`);
    return 'used';
  }
  if (n === 'Repel') {
    if (!inBattle) {
      S.bag.Repel--;
      S.flags.repelSteps = 100;
      await say('A Repel is active. Wild encounters are kept away for 100 steps.');
      return 'used';
    }
    await say('Repel can only be used while exploring.');
    return null;
  }
  if (n === 'Escape Rope') {
    if (inBattle) {
      await say('You cannot use Escape Rope in battle.');
      return null;
    }
    S.bag[n]--;
    if (S.room) leaveRoom();
    S.map = 'pocketown';
    S.x = 4;
    S.y = 9;
    S.dir = 'down';
    moving = null;
    locationCard = { name: MAPS.pocketown.name, start: frame };
    flash = 0.72;
    musicTrack = '';
    sfx.ok();
    await say('You hurried back to Covo Town with the Escape Rope.');
    return 'used';
  }
  if (!inBattle) {
    await say('Use that in battle.');
    return null;
  }
  S.bag[n]--;
  return n;
}

// ---------- Battle ----------
function maxMovePP(move) {
  const power = MOVES[move]?.[1] || 40;
  return power >= 70 ? 10 : power >= 60 ? 15 : power >= 50 ? 20 : 25;
}
function ensureMovePP(mal) {
  if (!mal || !Array.isArray(mal.moves)) return;
  if (!mal.pp || typeof mal.pp !== 'object') mal.pp = {};
  for (const move of mal.moves) {
    if (!Number.isFinite(mal.pp[move])) mal.pp[move] = maxMovePP(move);
  }
}
function currentMovePP(mal, move) {
  ensureMovePP(mal);
  return Math.max(0, mal?.pp?.[move] ?? maxMovePP(move));
}

let B = null;
async function battle(foes, trainer) {
  const openingMal = S?.party?.find((m) => m && m.cur > 0);
  if (!openingMal) {
    await say('Your party has no healthy Pocketmals!');
    return false;
  }
  if (!Array.isArray(foes) || !foes.length || foes.some((mal) => !mal || !MALS[mal.name])) return false;
  const battleKind = trainer ? (trainer.kind || (trainer.name === 'Tessa' ? 'rival' : 'trainer')) : 'wild';
  battleMusicTrack = battleKind === 'wild' ? 'wildBattle'
    : battleKind === 'rival' ? 'rivalBattle'
      : battleKind === 'meridian' ? 'meridianBattle'
        : battleKind === 'gym' ? 'gymBattle'
          : battleKind === 'elite' ? 'eliteBattle'
            : battleKind === 'champion' ? 'championBattle'
              : 'trainerBattle';
  mode = 'battle';
  B = { foes, foe: foes[0], me: openingMal, trainer, shake: 0, intro: { start: frame, kind: trainer ? 'trainer' : 'wild', name: trainer?.name || malName(foes[0]), battleKind } };
  foes.forEach((f) => { S.seen[f.name] = true; ensureMovePP(f); });
  S.party.forEach(ensureMovePP);
  await say(trainer
    ? (String(trainer.name).includes('Meridian')
      ? `${trainer.name} steps forward!`
      : `${trainer.name} would like to battle!`)
    : `A wild ${malName(B.foe)} appeared!`);
  playMalCry(B.foe.name, 'wild');
  if (trainer) {
    await say(`${trainer.name} sent out ${malName(B.foe)}!`);
    playMalCry(B.foe.name, 'sendout');
  }
  await say(`Go, ${malName(B.me)}!`);
  playMalCry(B.me.name, 'sendout');
  let result = null;
  while (result === null) {
    const act = await choose(['Fight', 'Bag', 'Mals', 'Run'], `What will ${malName(B.me)} do?`);
    let playerMove = null;
    if (act === 0) {
      const usableMoves = B.me.moves.filter((move) => currentMovePP(B.me, move) > 0);
      const moveOptions = usableMoves.length ? usableMoves : ['Struggle'];
      const mi = await choose(moveOptions.map((n) => {
        if (n === 'Struggle') return 'Struggle (normal 50)  PP --';
        const [t, p] = MOVES[n] || ['normal', 40];
        const eff = B.foe ? effectiveness(t, MALS[B.foe.name].types) : 1;
        const mark = eff > 1 ? ' ★' : eff < 1 ? ' ·' : '';
        return `${n} (${t} ${p})${mark}  PP ${currentMovePP(B.me, n)}/${maxMovePP(n)}`;
      }), 'Moves');
      if (mi < 0) continue;
      playerMove = moveOptions[mi];
    } else if (act === 1) {
      const used = await bagMenu(true);
      if (!used) continue;
      if (used.includes('Malball')) {
        if (trainer) {
          S.bag[used]++;
          await say('You can\'t catch a trainer\'s mal!');
          continue;
        } else if (await throwBall(used)) {
          result = true;
          break;
        }
      }
    } else if (act === 2) {
      if (!(await switchMal(false))) continue;
    } else if (act === 3 || act < 0) {
      if (trainer) {
        await say('No running from a trainer battle!');
        continue;
      }
      if (Math.random() < 0.8) {
        await say('Got away safely!');
        result = 'ran';
        break;
      }
      await say('Couldn\'t escape!');
    }
    const playerActor = B.me;
    const foeActor = B.foe;
    const availableFoeMoves = foeActor.moves.filter((move) => currentMovePP(foeActor, move) > 0);
    const foeMove = availableFoeMoves.length
      ? availableFoeMoves[Math.floor(Math.random() * availableFoeMoves.length)]
      : 'Struggle';
    const order = playerMove && getBattleSpeed(playerActor) >= getBattleSpeed(foeActor) ? ['me', 'foe'] : ['foe', 'me'];
    for (const who of order) {
      if (who === 'me' && playerMove) {
        await attack(playerActor, foeActor, playerMove, true);
      } else if (who === 'foe') {
        await attack(foeActor, playerActor, foeMove, false);
      } else {
        continue;
      }
      result = await checkFaint();
      if (result !== null) break;
      // A replacement enters next round and cannot inherit the previous creature's queued action.
      if (B.me !== playerActor || B.foe !== foeActor) break;
    }
  }
  if (result === false) {
    await say('You have no mals left! You blacked out...');
    S.money = Math.floor(S.money / 2);
    healAll();
    changeMap('pocketown', 4, 9);
  } else if (result === true && trainer) {
    S.money += trainer.money;
    await say(`You defeated ${trainer.name}! Got $${trainer.money}.`);
  }
  mode = 'world';
  B = null;
  return result === true;
}
async function attack(a, d, move, mine) {
  if (a.cur <= 0 || d.cur <= 0) return;
  const [type, pow, acc] = MOVES[move] || ['normal', 50, 100];
  if (move !== 'Struggle') {
    ensureMovePP(a);
    if (a.pp[move] <= 0) return say(`${malName(a)} has no PP left for ${move}!`);
    a.pp[move]--;
  }
  await say(`${mine ? '' : 'Foe '}${malName(a)} used ${move}!`);
  const attackerSpecies = MALS[a.name];
  const defenderSpecies = MALS[d.name];
  const attackAbility = ABILITY_EFFECTS[attackerSpecies.ability] || {};
  const defendAbility = ABILITY_EFFECTS[defenderSpecies.ability] || {};
  B.abilityUses = B.abilityUses instanceof WeakSet ? B.abilityUses : new WeakSet();
  let dodgeChance = defendAbility.dodgeChance || 0;
  if (defendAbility.lowHpDodge && d.cur <= d.maxhp / 2) dodgeChance = defendAbility.lowHpDodge;
  if (defendAbility.oncePerBattle && B.abilityUses.has(d)) dodgeChance = 0;
  if (dodgeChance > 0) {
    const avoided = Math.random() < dodgeChance;
    if (defendAbility.oncePerBattle) B.abilityUses.add(d);
    if (avoided) {
      await say(`${malName(d)}'s ${defenderSpecies.ability} helped it avoid the move!`);
      return;
    }
  }
  if (!attackAbility.alwaysHit && Math.random() * 100 > acc) return say('It missed!');
  B.action = { side: mine ? 'me' : 'foe', type, started: frame };
  await new Promise((resolve) => setTimeout(resolve, 300));
  B.action = null;
  const sp = attackerSpecies;
  const stab = sp.types.includes(type) ? 1.5 : 1;
  const typePower = attackAbility.typeBoost === type ? (attackAbility.typePower || 1) : 1;
  const typeResistance = defendAbility.resistTypes?.includes(type) ? (defendAbility.resistMultiplier || 1) : 1;
  const eff = effectiveness(type, defenderSpecies.types);
  if (eff === 0) {
    await say(`It doesn't affect ${malName(d)}...`);
    return;
  }
  const critical = Math.random() < 0.0625;
  const baseDamage = ((2 * a.lv / 5 + 2) * pow * a.atk / d.def / 40 + 2)
    * stab * typePower * typeResistance * (defendAbility.damageMultiplier || 1)
    * (critical ? 1.5 : 1) * (0.85 + Math.random() * 0.15);
  let dmg = Math.max(1, Math.floor(baseDamage));
  if (defendAbility.sturdy && d.cur === d.maxhp && dmg >= d.cur && !B.abilityUses.has(d)) {
    dmg = Math.max(0, d.cur - 1);
    B.abilityUses.add(d);
    await say(`${malName(d)}'s Sturdy Shell kept it standing!`);
  }
  const hpBeforeHit = d.cur;
  d.cur = Math.max(0, d.cur - dmg);
  if (attackAbility.bonusType === type && d.cur > 0 && Math.random() < attackAbility.bonusChance) {
    const bonusDamage = Math.max(1, Math.floor(d.maxhp * (attackAbility.bonusDamage || 0.05)));
    d.cur = Math.max(0, d.cur - bonusDamage);
    await say(`${malName(a)}'s ${attackerSpecies.ability} added extra damage!`);
  }
  if (attackAbility.healOnHit && hpBeforeHit > d.cur) {
    const healing = Math.max(1, Math.floor(a.maxhp * attackAbility.healOnHit));
    const healed = Math.min(healing, a.maxhp - a.cur);
    a.cur += healed;
    if (healed > 0) await say(`${malName(a)} recovered a little HP with ${attackerSpecies.ability}!`);
  }
  if (attackAbility.healOnKnockout && d.cur <= 0) {
    const healing = Math.max(1, Math.floor(a.maxhp * attackAbility.healOnKnockout));
    const healed = Math.min(healing, a.maxhp - a.cur);
    a.cur += healed;
    if (healed > 0) await say(`${malName(a)} restored HP with ${attackerSpecies.ability}!`);
  }
  B.shake = mine ? -8 : 8;
  sfx.hit();
  if (critical) await say('A critical hit!');
  if (eff > 1) await say('It\'s super effective!');
  if (eff < 1) await say('It\'s not very effective...');
}
async function checkFaint() {
  if (B.foe.cur <= 0) {
    await say(`${B.trainer ? 'Foe ' : 'Wild '}${malName(B.foe)} fainted!`);
    await gainXp(B.me, Math.floor(B.foe.lv * 14 * (B.trainer ? 1.5 : 1)));
    const next = B.foes.find((f) => f.cur > 0);
    if (!next) return true;
    B.foe = next;
    await say(`${B.trainer?.name || 'The opponent'} sent out ${malName(next)}!`);
    playMalCry(next.name, 'sendout');
  }
  if (B.me.cur <= 0) {
    await say(`${malName(B.me)} fainted!`);
    if (!S.party.some((m) => m.cur > 0)) return false;
    await switchMal(true);
  }
  return null;
}
async function switchMal(forced) {
  while (true) {
    const i = await choose(S.party.map(malLabel), 'Choose a mal');
    if (i < 0 && !forced) return false;
    const m = S.party[i];
    if (m && m.cur > 0 && m !== B.me) {
      B.me = m;
      await say(`Go, ${malName(m)}!`);
      playMalCry(m.name, 'sendout');
      return true;
    }
  }
}
async function gainXp(m, xp) {
  m.xp += xp;
  await say(`${malName(m)} gained ${xp} XP!`);
  while (m.xp >= xpNeed(m.lv)) {
    m.xp -= xpNeed(m.lv);
    m.lv++;
    const old = m.maxhp;
    calc(m);
    m.cur += m.maxhp - old;
    sfx.heal();
    await say(`${malName(m)} grew to level ${m.lv}!`);
    const learn = MALS[m.name].moves[Math.floor(m.lv / 4)];
    if (learn && !m.moves.includes(learn)) {
      m.moves.push(learn);
      await say(`${malName(m)} learned ${learn}!`);
    }
    const evolution = EVOLUTIONS[m.name];
    if (evolution?.to && m.lv >= evolution.level) {
      await evolveMal(m, evolution.to);
    }
  }
}
async function evolveMal(m, nextName) {
  const oldName = m.name;
  await say(`Huh? ${malName(m)} is changing!`);
  const oldMax = m.maxhp;
  m.name = nextName;
  calc(m);
  m.cur = Math.min(m.maxhp, m.cur + (m.maxhp - oldMax));
  // Keep the nickname if there is one; the species beneath it has changed.
  const evolvedMove = MALS[nextName].moves[1] || MALS[nextName].moves[0];
  if (m.moves.length < 4 && !m.moves.includes(evolvedMove)) m.moves.push(evolvedMove);
  S.seen[nextName] = true;
  S.evolved = S.evolved || {};
  S.evolved[nextName] = true;
  sfx.catch();
  playMalCry(nextName, 'evolve');
  await sayAll([`Congratulations! ${oldName} evolved into ${nextName}!`, `${nextName}'s new form and full research notes are now recorded in your Maldex.`]);
  save();
}
const evolveMalOriginal = evolveMal;
evolveMal = async function(mal, nextName) {
  const result = await evolveMalOriginal(mal, nextName);
  if (mal.shiny) {
    S.shinyCaught = S.shinyCaught || {};
    S.shinyCaught[nextName] = true;
    save();
  }
  return result;
};

async function throwBall(ball) {
  await say(`You threw a ${ball}!`);
  const f = B.foe;
  const healthBonus = 0.28 * (1 - hpRatio(f));
  const levelBonus = Math.max(0, 12 - f.lv) * 0.008;
  const ballBonus = ball === 'Great Malball' ? 0.12 : 0;
  const catchRate = Math.min(0.92, 0.28 + healthBonus * 1.45 + levelBonus + ballBonus);
  const shakeRate = Math.cbrt(catchRate);
  B.ball = { shake: 0 };
  for (let i = 0; i < 3; i++) {
    B.ball.shake = i;
    beep(440 - i * 45, 0.08, 'triangle', 0.04);
    await say('...wobble...');
    if (Math.random() > shakeRate) {
      B.ball = 0;
      sfx.catchFail();
      await say(`Oh no! ${malName(f)} broke free!`);
      return false;
    }
  }
  B.ball = 0;
  sfx.catch();
  await say(`Gotcha! ${malName(f)} was caught!`);
  await addMal(f);
  save();
  await say(`${f.name}'s complete entry is now recorded in your paper Maldex. Open BAG > KEY ITEMS to read it.`);
  return true;
}

// ---------- Rendering ----------
let flash = 0, frame = 0;
let locationCard = null;
let teamArrival = null;
const TILE_COL = { T: '#285a38', '.': '#8fce6a', G: '#4ea53e', W: '#3b7fd8', '#': '#d8c08a', F: '#8fce6a', K: '#847d70', R: '#8fce6a', B: '#8fce6a' };
function drawTile(t, px, py, x, y) {
  const seed = (x * 17 + y * 31) >>> 0;
  if (world3DReady && t === 'T') {
    ctx.fillStyle = '#477b4b'; ctx.fillRect(px, py, TS, TS);
    ctx.fillStyle = '#659b55'; ctx.fillRect(px + (seed % 9), py + 3, 4, 2);
    return;
  }
  if (world3DReady && 'HLCSDYE'.includes(t)) {
    ctx.fillStyle = '#83bd76'; ctx.fillRect(px, py, TS, TS);
    return;
  }
  // Paint connected path and cliff terrain as continuous, softened shapes.
  // The logical tile grid remains unchanged for movement/collision.
  if (t === '#' || t === 'K') {
    const same = (nx, ny) => tileAt(nx, ny) === t;
    const n = same(x, y - 1), e = same(x + 1, y), so = same(x, y + 1), w = same(x - 1, y);
    const bleed = 3;
    const left = px - (w ? bleed : 0);
    const top = py - (n ? bleed : 0);
    const right = px + TS + (e ? bleed : 0);
    const bottom = py + TS + (so ? bleed : 0);
    const r = 4;
    ctx.beginPath();
    ctx.moveTo(left + (n || w ? 0 : r), top);
    ctx.lineTo(right - (n || e ? 0 : r), top);
    ctx.quadraticCurveTo(right, top, right, top + (n || e ? 0 : r));
    ctx.lineTo(right, bottom - (so || e ? 0 : r));
    ctx.quadraticCurveTo(right, bottom, right - (so || e ? 0 : r), bottom);
    ctx.lineTo(left + (so || w ? 0 : r), bottom);
    ctx.quadraticCurveTo(left, bottom, left, bottom - (so || w ? 0 : r));
    ctx.lineTo(left, top + (n || w ? 0 : r));
    ctx.quadraticCurveTo(left, top, left + (n || w ? 0 : r), top);
    ctx.closePath();
    ctx.fillStyle = t === '#' ? '#d8c08a' : '#77766e';
    ctx.fill();
    if (t === '#') {
      ctx.strokeStyle = '#f1dfb8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (!n) { ctx.moveTo(left + 3, top + 1); ctx.quadraticCurveTo((left + right) / 2, top - 1, right - 3, top + 1); }
      if (!w) { ctx.moveTo(left + 1, top + 3); ctx.quadraticCurveTo(left - 1, (top + bottom) / 2, left + 1, bottom - 3); }
      ctx.stroke();
    } else {
      ctx.fillStyle = '#a89a83';
      ctx.fillRect(left + 2, top + 2, Math.max(0, right - left - 4), 2);
      ctx.fillStyle = '#555b54';
      ctx.fillRect(left + 2, bottom - 3, Math.max(0, right - left - 4), 2);
    }
  } else {
    ctx.fillStyle = TILE_COL[t] || '#8fce6a';
    ctx.fillRect(px, py, TS, TS);
  }
  if (t === '.' || t === '#') {
    if (t === '.') {
      // Subtle checker-shading and varied grass flecks make ground tiles less flat.
      ctx.fillStyle = '#9bd978'; ctx.fillRect(px + (seed % 8), py + 1, 4, 1);
      ctx.fillStyle = '#78b85c'; ctx.fillRect(px + ((seed >>> 4) % 10), py + 14, 3, 1);
      ctx.fillStyle = '#b7e681';
      ctx.fillRect(px + 2 + seed % 11, py + 3 + seed % 9, 1, 1);
      ctx.fillStyle = '#6eaf59';
      ctx.fillRect(px + 4 + (seed >>> 3) % 9, py + 5 + (seed >>> 5) % 8, 1, 1);
      if (seed % 5 === 0) {
        ctx.fillStyle = '#79b95c';
        ctx.fillRect(px + 4 + seed % 7, py + 10, 1, 3);
        ctx.fillRect(px + 3 + seed % 7, py + 10, 2, 1);
      }
      if (seed % 13 === 0) {
        ctx.fillStyle = '#477d45';
        ctx.fillRect(px + 6, py + 11, 1, 3);
        ctx.fillRect(px + 4, py + 10, 2, 1);
        ctx.fillRect(px + 7, py + 9, 2, 1);
        ctx.fillStyle = '#f0d47a';
        ctx.fillRect(px + 5, py + 9, 1, 1);
      } else if (seed % 17 === 0) {
        ctx.fillStyle = '#887f68';
        ctx.fillRect(px + 9, py + 11, 3, 2);
        ctx.fillStyle = '#b2a88c';
        ctx.fillRect(px + 10, py + 11, 1, 1);
      }
    } else {
      ctx.fillStyle = '#ead6a6';
      ctx.fillRect(px + 2 + seed % 10, py + 3 + (seed >>> 2) % 8, 3, 1);
      ctx.fillStyle = '#b89d6e';
      ctx.fillRect(px + 7 + (seed >>> 4) % 6, py + 11 + (seed >>> 6) % 3, 2, 1);
      ctx.fillStyle = '#f3e2bd';
      ctx.fillRect(px, py, TS, 2);
      ctx.fillStyle = '#f2dcae';
      ctx.fillRect(px, py + 15, TS, 1);
      // Small worn stepping-stones and warm sand flecks.
      if (seed % 3 === 0) { ctx.fillStyle = '#b49b70'; ctx.fillRect(px + 2, py + 7, 3, 2); }
      if (seed % 4 === 1) { ctx.fillStyle = '#f6e6c4'; ctx.fillRect(px + 10, py + 4, 2, 1); }
      if (tileAt(x, y - 1) !== '#') {
        ctx.fillStyle = '#a98e65';
        ctx.fillRect(px, py, TS, 1);
      }
      if (tileAt(x - 1, y) !== '#') {
        ctx.fillStyle = '#bca074';
        ctx.fillRect(px, py, 1, TS);
      }
    }
  } else if (t === 'T') {
    ctx.fillStyle = '#71845a';
    ctx.fillRect(px, py, TS, TS);
    ctx.fillStyle = '#859268';
    ctx.fillRect(px + 2 + (seed % 9), py + 4 + (seed % 7), 2, 1);
    ctx.fillStyle = '#596f4d';
    ctx.fillRect(px + 4 + (seed % 5), py + 12, 3, 1);
    if (seed % 4 === 0) {
      ctx.fillStyle = '#8f8061';
      ctx.fillRect(px + 10, py + 8, 2, 1);
    }
  } else if (t === 'G') {
    ctx.fillStyle = '#286a34';
    for (let i = 0; i < 5; i++) {
      const sway = Math.round(Math.sin(frame / 12 + x * 2 + i) * 1.2);
      ctx.beginPath();
      ctx.moveTo(px + 1 + i * 3, py + 16);
      ctx.lineTo(px + 2 + i * 3 + sway, py + 3 + (i % 3) * 3);
      ctx.lineTo(px + 5 + i * 3, py + 16);
      ctx.fill();
    }
    ctx.fillStyle = '#76c95e';
    ctx.fillRect(px + 3, py + 11, 1, 3);
    ctx.fillRect(px + 10, py + 8, 1, 3);
    ctx.fillStyle = '#b1df76';
    ctx.fillRect(px + 6, py + 6, 1, 2);
    ctx.fillRect(px + 13, py + 11, 1, 2);
  } else if (t === 'W') {
    ctx.fillStyle = '#478bd0';
    ctx.fillRect(px, py, TS, TS);
    ctx.fillStyle = '#9cd0ff';
    ctx.fillRect(px + ((frame / 10 + x * 3) % 12), py + 5, 4, 1);
    ctx.fillStyle = '#c1e6ff';
    ctx.fillRect(px + ((frame / 13 + y * 2 + 6) % 13), py + 11, 3, 1);
    ctx.fillStyle = '#3977b7';
    ctx.fillRect(px, py + 15, TS, 1);
    ctx.fillStyle = '#b8e7f4';
    ctx.fillRect(px + ((frame / 17 + x * 5) % 10), py + 2, 3, 1);
  } else if (t === 'F') {
    const petal = (cx, cy, color) => {
      ctx.fillStyle = '#49884a';
      ctx.fillRect(px + cx, py + cy + 2, 1, 4);
      ctx.fillStyle = color;
      ctx.fillRect(px + cx - 1, py + cy, 3, 2);
      ctx.fillStyle = '#ffe986';
      ctx.fillRect(px + cx, py + cy, 1, 1);
    };
    petal(5, 5, (x + y) % 2 ? '#ff91a9' : '#fff0a0');
    petal(11, 9, (x + y) % 2 ? '#fff0a0' : '#ff91a9');
    ctx.fillStyle = '#477d45'; ctx.fillRect(px + 3, py + 12, 4, 2); ctx.fillRect(px + 10, py + 14, 3, 1);
    ctx.fillStyle = '#fff6d1'; ctx.fillRect(px + 4, py + 4, 1, 1); ctx.fillRect(px + 10, py + 8, 1, 1);
  } else if (t === 'K') {
    // Cliff face with a bright ledge, layered stone strata and grass at the lip.
    ctx.fillStyle = '#6f6d68'; ctx.fillRect(px, py, TS, TS);
    ctx.fillStyle = '#aaa18d'; ctx.fillRect(px, py, TS, 4);
    ctx.fillStyle = '#c8bea7'; ctx.fillRect(px + 1, py + 1, 8, 2);
    ctx.fillStyle = '#8b8578'; ctx.fillRect(px + 1, py + 5, 13, 3);
    ctx.fillStyle = '#77766e'; ctx.fillRect(px + 3, py + 9, 12, 3);
    ctx.fillStyle = '#535c53'; ctx.fillRect(px, py + 14, TS, 2);
    ctx.fillStyle = '#d8c9a7'; ctx.fillRect(px + 5, py + 5, 3, 1);
    ctx.fillStyle = '#6da65a'; ctx.fillRect(px + 1, py + 3, 4, 1);
  } else if (t === 'B') {
    ctx.fillStyle = '#746d65';
    ctx.fillRect(px + 3, py + 7, 11, 8);
    ctx.fillStyle = '#9b9181';
    ctx.fillRect(px + 5, py + 4, 7, 6);
    ctx.fillStyle = '#c0b39d';
    ctx.fillRect(px + 7, py + 4, 3, 2);
    ctx.fillStyle = frame % 60 < 30 ? '#fff6a0' : '#b0a890';
    ctx.fillRect(px + 8, py + 8, 2, 2);
  } else if (t === 'R') {
    ctx.fillStyle = '#755039';
    ctx.fillRect(px + 3, py + 4, 10, 8);
    ctx.fillStyle = '#d7ad63';
    ctx.fillRect(px + 4, py + 4, 8, 2);
    ctx.fillStyle = '#73503a';
    ctx.fillRect(px + 7, py + 12, 2, 4);
  } else if (t === 'P') {
    const prop = (CITY_PROPS[S.map] || []).find((item) => item.x === x && item.y === y);
    const kind = prop?.kind || 'lamp';
    ctx.fillStyle = '#233a34';
    ctx.fillRect(px + 3, py + 14, 10, 2);
    if (kind === 'lamp') {
      ctx.fillStyle = '#5a493d'; ctx.fillRect(px + 7, py + 6, 2, 9);
      ctx.fillStyle = '#9b7951'; ctx.fillRect(px + 5, py + 14, 6, 2);
      ctx.fillStyle = '#344b50'; ctx.fillRect(px + 4, py + 2, 8, 6);
      ctx.fillStyle = '#d7c18a'; ctx.fillRect(px + 5, py + 3, 6, 4);
      ctx.fillStyle = '#fff0b0'; ctx.fillRect(px + 7, py + 4, 2, 2);
      ctx.fillStyle = '#6d887c'; ctx.fillRect(px + 6, py + 1, 4, 1);
    } else if (kind === 'bench') {
      ctx.fillStyle = '#6a4935'; ctx.fillRect(px + 2, py + 8, 12, 3);
      ctx.fillStyle = '#b17a4d'; ctx.fillRect(px + 2, py + 7, 12, 2);
      ctx.fillStyle = '#d29a61'; ctx.fillRect(px + 3, py + 7, 4, 1);
      ctx.fillRect(px + 9, py + 7, 4, 1);
      ctx.fillStyle = '#5d4937'; ctx.fillRect(px + 4, py + 11, 2, 4);
      ctx.fillRect(px + 10, py + 11, 2, 4);
    } else if (kind === 'fountain') {
      ctx.fillStyle = '#6b7775'; ctx.fillRect(px + 1, py + 7, 14, 7);
      ctx.fillStyle = '#c3c5a9'; ctx.fillRect(px + 2, py + 6, 12, 2);
      ctx.fillStyle = '#4b8fbb'; ctx.fillRect(px + 3, py + 8, 10, 4);
      ctx.fillStyle = '#8ed2df'; ctx.fillRect(px + 5 + (Math.floor(frame / 12) % 3), py + 9, 3, 1);
      ctx.fillStyle = '#ddd6b8'; ctx.fillRect(px + 7, py + 3, 2, 4);
      ctx.fillStyle = '#a8e2ea'; ctx.fillRect(px + 7, py + 2, 2, 2);
      ctx.fillStyle = '#4a6461'; ctx.fillRect(px + 2, py + 14, 12, 1);
    } else if (kind === 'notice') {
      ctx.fillStyle = '#5c4735'; ctx.fillRect(px + 4, py + 5, 2, 10);
      ctx.fillRect(px + 11, py + 5, 2, 10);
      ctx.fillStyle = '#8a5f3e'; ctx.fillRect(px + 2, py + 2, 12, 8);
      ctx.fillStyle = '#d7b77f'; ctx.fillRect(px + 3, py + 3, 10, 6);
      ctx.fillStyle = '#f5ecd0'; ctx.fillRect(px + 4, py + 4, 8, 4);
      ctx.fillStyle = '#b15e50'; ctx.fillRect(px + 5, py + 5, 3, 1);
      ctx.fillStyle = '#628b85'; ctx.fillRect(px + 9, py + 6, 2, 1);
    }
  } else if ('HLCSDYE'.includes(t)) {
    const roof = { H:'#b9574f', L:'#5d77a9', C:'#398b79', S:'#4b86b1', Y:'#7560a2' };
    const wall = { H:'#e9d2ad', L:'#d9e5df', C:'#e6ead2', S:'#dce7df', Y:'#e5d2ae' };
    const isDoor = t === 'D' || t === 'E';
    const aboveSame = tileAt(x, y - 1) === t;
    const belowSame = tileAt(x, y + 1) === t;
    const leftSame = tileAt(x - 1, y) === t;
    const rightSame = tileAt(x + 1, y) === t;
    if (isDoor) {
      ctx.fillStyle = '#76513e'; ctx.fillRect(px + 2, py + 2, 12, 14);
      ctx.fillStyle = '#4a352f'; ctx.fillRect(px + 4, py + 4, 8, 12);
      ctx.fillStyle = '#d9ad6d'; ctx.fillRect(px + 5, py + 4, 6, 2);
      ctx.fillStyle = '#f4d887'; ctx.fillRect(px + 10, py + 10, 1, 1);
      ctx.fillStyle = '#9b7956'; ctx.fillRect(px, py + 15, TS, 1);
    } else if (!aboveSame) {
      ctx.fillStyle = roof[t] || '#b9574f'; ctx.fillRect(px, py, TS, TS);
      ctx.fillStyle = '#302f3a'; ctx.fillRect(px, py + 13, TS, 2);
      ctx.fillStyle = '#ffffff35'; ctx.fillRect(px + 1, py + 1, TS - 2, 2);
      ctx.fillStyle = '#00000020'; ctx.fillRect(px, py + 10, TS, 3);
      ctx.fillStyle = '#ffffff24';
      if (!leftSame) ctx.fillRect(px + 1, py + 4, 2, 6);
      if (!rightSame) ctx.fillRect(px + 13, py + 4, 2, 6);
      ctx.fillStyle = '#3b4144'; ctx.fillRect(px, py + 5, TS, 1);
      ctx.fillStyle = '#ffffff30'; ctx.fillRect(px + 2, py + 6, TS - 4, 1);
    } else {
      ctx.fillStyle = wall[t] || '#e9d2ad'; ctx.fillRect(px, py, TS, TS);
      ctx.fillStyle = '#ffffff35'; ctx.fillRect(px, py, TS, 2);
      ctx.fillStyle = '#927b61'; ctx.fillRect(px, py + 14, TS, 2);
      if (!belowSame) {
        ctx.fillStyle = '#6b8790'; ctx.fillRect(px + 3, py + 3, 10, 7);
        ctx.fillStyle = '#bfe1df'; ctx.fillRect(px + 4, py + 4, 8, 5);
        ctx.fillStyle = '#54717c'; ctx.fillRect(px + 7, py + 4, 1, 5);
        ctx.fillRect(px + 4, py + 6, 8, 1);
        ctx.fillStyle = '#f2e1b9'; ctx.fillRect(px + 2, py + 10, 12, 2);
      } else {
        ctx.fillStyle = '#d5c29f'; ctx.fillRect(px + 2, py + 3, 12, 9);
        ctx.fillStyle = '#a58b69'; ctx.fillRect(px + 2, py + 12, 12, 2);
      }
    }
    if (t === 'Y' && x === 16 && !aboveSame) {
      ctx.fillStyle = '#fff1bd'; ctx.fillRect(px + 5, py + 5, 6, 6);
      ctx.fillStyle = '#7568aa'; ctx.fillRect(px + 7, py + 6, 2, 4);
      ctx.fillRect(px + 6, py + 7, 4, 2);
    }
  }
}
function drawForestCanopies(firstRow, lastRow) {
  const mapRows = MAPS[S.map].rows;
  const mapHeight = mapRows.length;
  const mapWidth = Math.max(...mapRows.map((row) => row.length));
  for (let y = Math.max(0, firstRow); y <= Math.min(mapHeight - 1, lastRow); y++) {
    if (y === 0 || y === mapHeight - 1) continue;
    for (let x = 1; x < mapWidth - 1; x++) {
      if (tileAt(x, y) !== 'T'
        || (x > 0 && tileAt(x - 1, y) === 'T')) continue;
      let end = x;
      while (end < mapWidth - 1 && tileAt(end + 1, y) === 'T') end++;
      const length = end - x + 1;
      let root = x + (length > 4 ? 1 + ((x + y) % 2) : 0);
      while (root <= end) {
        const variant = (root * 7 + y * 11) % 3;
        const width = variant === 1 ? 20 : variant === 2 ? 26 : 23;
        const height = variant === 1 ? 29 : variant === 2 ? 25 : 27;
        const centerX = root * TS + TS / 2;
        const bottomY = (y + 1) * TS;
        const left = Math.round(centerX - width / 2);
        const top = bottomY - height;

        ctx.fillStyle = '#354a35';
        ctx.fillRect(Math.round(centerX - 3), bottomY - 12, 6, 12);
        ctx.fillStyle = '#76543a';
        ctx.fillRect(Math.round(centerX - 2), bottomY - 12, 4, 11);
        ctx.fillStyle = '#a27a4d';
        ctx.fillRect(Math.round(centerX - 2), bottomY - 10, 1, 7);
        ctx.fillStyle = '#604831';
        ctx.fillRect(Math.round(centerX - 6), bottomY - 3, 5, 2);
        ctx.fillRect(Math.round(centerX + 1), bottomY - 2, 5, 1);

        // Layered, stepped crowns give the route trees a rounded handheld-RPG silhouette.
        const crownRows = [
          [0.34, 0.58], [0.20, 0.80], [0.10, 0.90], [0.04, 0.96],
          [0.02, 0.98], [0.08, 0.92], [0.16, 0.84], [0.28, 0.72],
        ];
        const crownTop = top + (variant === 1 ? 1 : 0);
        const crownHeight = height - 8;
        const rowH = Math.max(2, Math.floor(crownHeight / crownRows.length));
        // Soft ground shadow and a deep outer silhouette.
        ctx.fillStyle = '#314a38';
        ctx.fillRect(left + 4, bottomY - 5, width - 8, 4);
        for (let band = 0; band < crownRows.length; band++) {
          const [insetA, insetB] = crownRows[band];
          const bandX = left + Math.round(width * insetA);
          const bandW = Math.max(3, Math.round(width * (insetB - insetA)));
          const bandY = crownTop + band * rowH;
          ctx.fillStyle = '#174b34';
          ctx.fillRect(bandX, bandY, bandW, rowH + 1);
          ctx.fillStyle = band < 3 ? '#2b7044' : '#24633d';
          ctx.fillRect(bandX + 1, bandY, Math.max(1, bandW - 3), Math.max(1, rowH - 1));
          if (band === 2 || band === 3) {
            ctx.fillStyle = '#438a50';
            ctx.fillRect(bandX + 3, bandY + 1, Math.max(2, bandW - 9), 2);
          }
        }
        // Distinct leaf clusters and tiny sunlit pixels keep each crown from reading as a flat blob.
        ctx.fillStyle = '#4b9654';
        ctx.fillRect(left + 5, crownTop + 8, 5, 3);
        ctx.fillRect(left + width - 10, crownTop + 13, 5, 3);
        ctx.fillRect(left + Math.floor(width / 2) - 3, crownTop + 4, 6, 3);
        ctx.fillStyle = '#75b965';
        ctx.fillRect(left + 6 + ((root + y) % 4), crownTop + 7, 3, 2);
        ctx.fillRect(left + width - 9, crownTop + 17, 3, 2);
        ctx.fillRect(left + 10, crownTop + 19, 3, 2);
        ctx.fillStyle = '#b5d77a';
        ctx.fillRect(left + 8 + ((root * 3 + y) % 7), crownTop + 6, 2, 2);
        ctx.fillRect(left + width - 8, crownTop + 12, 2, 1);
        ctx.fillStyle = '#d9e79a';
        ctx.fillRect(left + Math.floor(width / 2), crownTop + 5 + (variant === 1 ? 0 : 3), 2, 1);
        // Small dark gaps separate overlapping leaf clusters.
        ctx.fillStyle = '#1c5438';
        ctx.fillRect(left + 3, crownTop + 15, 2, 3);
        ctx.fillRect(left + width - 5, crownTop + 10, 2, 3);
        ctx.fillStyle = '#493f32';
        ctx.fillRect(Math.round(centerX - 2), bottomY - 7, 4, 7);
        ctx.fillStyle = '#a27a4d';
        ctx.fillRect(Math.round(centerX - 1), bottomY - 6, 1, 4);
        ctx.fillStyle = '#604831';
        ctx.fillRect(Math.round(centerX - 4), bottomY - 2, 3, 2);
        ctx.fillRect(Math.round(centerX + 1), bottomY - 1, 4, 1);

        root += 3 + ((root + y) % 2);
      }
    }
  }
}

const HUMAN_SPRITE_ASSETS = Object.create(null);
const HUMAN_SPRITE_ROLES = ['player', 'player-boy', 'player-girl', 'professor', 'mom', 'tessa', 'shy', 'mimi', 'nurse', 'gymLeader', 'trainer', 'meridian', 'villager', 'robot'];
const HUMAN_SPRITE_DIRECTIONS = ['down', 'up', 'left', 'right'];
const HUMAN_SPRITE_DESIGN = {
  player: 0,
  'player-boy': 0,
  'player-girl': 1,
  professor: 2,
  shy: 3
};
function loadHumanSpriteAssets() {
  if (typeof Image === 'undefined') return;
  const atlas = new Image();
  atlas.onload = () => { HUMAN_SPRITE_ASSETS.atlas = atlas; };
  atlas.onerror = () => { HUMAN_SPRITE_ASSETS.atlas = null; };
  atlas.src = './assets/sprites/humans/sprite-atlas.svg';
}
loadHumanSpriteAssets();

function humanIsSpeaking(role) {
  // Keep overworld NPCs expressionless like classic handheld RPG sprites.
  // Only trainer characters get a tiny speaking-frame accent during battles.
  if (mode !== 'battle' || ui?.kind !== 'say') return false;
  if (!['trainer', 'meridian', 'gymLeader'].includes(role)) return false;
  const line = String(ui.text || '');
  const speakers = {
    gymLeader: /Leader |Elite Four|Champion /i,
    trainer: /Youngster |Schoolkid |Camper |Hiker |Trainer /i,
    meridian: /Team Meridian|Grunt |Admin /i,
  };
  return !!speakers[role]?.test(line) && frame % 12 < 7;
}
function drawAtlasHumanGesture(g, x, y, role, direction, motion, speaking) {
  // No blinking, eye changes, cheek marks, or mouths on overworld people.
  // A tiny mouth movement is allowed only for a trainer speaking in battle.
  if (speaking && direction !== 'up') {
    g.save();
    g.imageSmoothingEnabled = false;
    g.fillStyle = role === 'meridian' ? '#4f303c' : '#965f58';
    g.fillRect(x + 8, y + 17, 2, 1);
    g.restore();
  }

  // Keep visible body gestures separate from facial animation.
  const wavePhase = Math.sin(frame / 4.2);
  if (motion === 'wave') {
    g.fillStyle = '#e9b48d';
    g.fillRect(x + 14, y + 14 - Math.round(Math.max(0, wavePhase) * 3), 2, 4);
    g.fillStyle = role === 'mimi' || role === 'tessa' ? '#c85d70' : '#4c7892';
    g.fillRect(x + 13, y + 17 - Math.round(Math.max(0, wavePhase) * 3), 3, 2);
  } else if (motion === 'research') {
    g.fillStyle = '#f8f2df';
    g.fillRect(x + 13, y + 17, 4, 5);
    g.fillStyle = '#79a9a8';
    g.fillRect(x + 14 + (Math.floor(frame / 20) % 2), y + 18, 2, 1);
    g.fillStyle = '#df936f';
    g.fillRect(x + 13, y + 15, 2, 2);
  } else if (motion === 'gesture') {
    g.fillStyle = '#e9b48d';
    g.fillRect(x + 14 + Math.round(Math.sin(frame / 8)), y + 16, 3, 2);
  }
}

function drawPerson(px, py, color, dir, role = 'villager', motion = 'idle') {
  const isMeridian = role === 'meridian';
  const spriteRole = isMeridian ? 'meridian'
    : role === 'player' ? (S?.gender === 'girl' ? 'player-girl' : 'player-boy')
      : role === 'mimi' ? 'shy'
        : (HUMAN_SPRITE_ROLES.includes(role) ? role : 'villager');
  const spriteDirection = ['down', 'up', 'left', 'right'].includes(dir) ? dir : 'down';
  const atlas = HUMAN_SPRITE_ASSETS.atlas;
  const approvedDesign = Object.prototype.hasOwnProperty.call(HUMAN_SPRITE_DESIGN, spriteRole)
    ? HUMAN_SPRITE_DESIGN[spriteRole] : null;
  // Use the role-specific chibi renderer below for every person. The old
  // shared atlas reused nearly identical silhouettes for unrelated characters.
  const isPlayer = role === 'player';
  const walking = (isPlayer && moving) || ['walk', 'run', 'bike'].includes(motion);
  const cadence = motion === 'run' ? 3 : motion === 'bike' ? 4 : 5;
  const gait = walking ? Math.floor(frame / cadence) % 4 : 0;
  const step = walking ? (gait === 0 ? -1 : gait === 2 ? 1 : 0) : 0;
  const palette = {
    professor: { hair: '#484657', hairLight: '#d8cbbd', coat: '#f4f0df', shade: '#b7d0ca', shirt: '#2f7780', accent: '#d98668', pants: '#425b70' },
    mom: { hair: '#704b48', hairLight: '#c48b78', coat: '#b96b79', shade: '#854e5b', shirt: '#f6e4d2', accent: '#e6c17d', pants: '#59657a' },
    shy: { hair: '#4a3d59', hairLight: '#a58bb0', coat: '#6689b5', shade: '#405d8a', shirt: '#dff2ed', accent: '#67c5be', pants: '#354b68' },
    mimi: { hair: '#493b4e', hairLight: '#a8757b', coat: '#c85d70', shade: '#803f57', shirt: '#fff0d8', accent: '#efc66e', pants: '#344b65' },
    nurse: { hair: '#bd806f', hairLight: '#e5b59a', coat: '#fff0e8', shade: '#d4dfe0', shirt: '#df7181', accent: '#df7181', pants: '#6a8291' },
    gymLeader: { hair: '#57434a', hairLight: '#9a7061', coat: '#d6a64c', shade: '#9b713e', shirt: '#f4e4b9', accent: '#8e6fa6', pants: '#46516a' },
    trainer: { hair: '#493d47', hairLight: '#8d6c60', coat: color, shade: '#354c60', shirt: '#f4e5c5', accent: '#e5bd70', pants: '#3a4a5e' },
    villager: { hair: '#493d47', hairLight: '#907366', coat: color, shade: '#39566a', shirt: '#f1e5c9', accent: '#e7bf72', pants: '#435268' },
    robot: { hair: '#657d82', hairLight: '#bdd1ce', coat: '#758c9a', shade: '#41596a', shirt: '#b9d9d2', accent: '#f1cc66', pants: '#344658' },
    // Team Meridian: indigo field coats, amber meridian stripe, dark boots.
    meridian: { hair: '#1c1a24', hairLight: '#4a4658', coat: '#2a3550', shade: '#1a2035', shirt: '#c9a227', accent: '#f0d56a', pants: '#151822' },
  }[role] || { hair: '#493d47', hairLight: '#907366', coat: color, shade: '#39566a', shirt: '#f1e5c9', accent: '#e7bf72', pants: '#435268' };
  const skin = role === 'robot' ? '#b7c9c8' : '#f1c4a0';

  ctx.save();
  // A 16x24 character sprite is drawn with a 1px pixel grid and a little extra height.
  const roleOffset = { player: 0, professor: 9, mom: 18, shy: 27, mimi: 36, nurse: 45, gymLeader: 54, trainer: 63, meridian: 72, robot: 81, villager: 90 }[role] || 0;
  const breathing = Math.sin((frame + roleOffset) / 22) * 0.42;
  const bob = Math.round(walking ? (Math.floor(frame / 6) % 2 ? -1 : 0)
    : motion === 'cheer' ? Math.abs(Math.sin(frame / 5)) * -1.5
      : motion === 'wave' ? Math.sin(frame / 9) * 1.5
        : motion === 'gesture' || motion === 'point' ? Math.sin(frame / 18) * 0.7
          : motion === 'think' ? Math.sin(frame / 24) * 0.35
            : motion === 'research' ? Math.sin(frame / 22) * 0.5 : breathing);
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(px - 4), Math.round(py - 11 + bob));
  const r = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const p = (points, fill, stroke = '#2f3946') => {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  };

  // ground shadow and shoes
  r(4, 25, 10, 2, '#23384a');
  r(4 + step, 23, 4, 3, '#293c50');
  r(9 - step, 23, 4, 3, '#293c50');
  r(3 + step, 25, 5, 1, '#e6d2ad');
  r(9 - step, 25, 5, 1, '#e6d2ad');

  ctx.save();
  // Compact handheld-RPG proportions stay aligned to the 1px character grid.

  // hair/back silhouette first, then face
  if (role === 'mom') {
    p([[2,4],[4,1],[8,0],[12,2],[14,5],[13,13],[11,15],[4,14],[2,9]], palette.hair);
    p([[4,3],[7,1],[10,2],[8,4],[5,5]], palette.hairLight, null);
    r(2, 7, 2, 7, palette.hair);
    r(12, 7, 2, 6, palette.hair);
    r(4, 2, 8, 1, '#e8c17a');
  } else if (role === 'professor') {
    p([[1,5],[3,2],[6,0],[11,1],[14,4],[15,9],[14,16],[15,19],[12,17],[11,10],[9,7],[7,7],[5,9],[4,16],[2,19],[1,14]], palette.hair);
    p([[3,3],[6,1],[9,1],[8,3],[5,4]], palette.hairLight, null);
    r(1, 8, 2, 8, palette.hair);
    r(13, 7, 2, 9, palette.hair);
    r(11, 2, 3, 1, '#e6c17d');
    r(3, 13, 1, 2, palette.hairLight);
    r(13, 4, 2, 2, '#4f9da0');
    r(2, 15, 2, 2, '#718d9e');
    r(13, 15, 2, 2, '#718d9e');
  } else if (role === 'shy') {
    p([[2,4],[4,1],[8,0],[12,2],[14,6],[13,13],[11,15],[4,14],[2,10]], palette.hair);
    r(3, 7, 2, 7, palette.hair);
    r(12, 6, 2, 8, palette.hair);
    p([[4,3],[7,1],[10,2],[8,4],[5,5]], palette.hairLight, null);
    // Mira's teal bow and tiny flower clip are her signature silhouette.
    p([[3,2],[0,0],[2,4],[0,6],[4,5]], '#64c7c1', '#315d68');
    r(4, 4, 2, 1, '#f3d78b');
  } else if (role === 'mimi') {
    p([[2,4],[4,1],[8,0],[12,2],[14,5],[13,12],[11,14],[4,13],[2,9]], palette.hair);
    p([[3,3],[6,1],[9,2],[7,4],[4,5]], palette.hairLight, null);
    r(2, 8, 2, 6, palette.hair);
    r(12, 7, 2, 6, palette.hair);
    // short cap, side ponytail and gold pin
    p([[2,3],[4,0],[11,0],[14,3],[12,5],[4,5]], '#e8bd73', '#574451');
    r(10, 1, 3, 1, '#fff0cc');
    r(13, 7, 2, 2, '#c66c79');
    r(4, 5, 8, 1, '#f7e9d1');
  } else if (role === 'robot') {
    // Latticebot's caretaker has a hard-edged metal cowl and lit side modules.
    p([[2,3],[4,0],[12,0],[15,4],[14,13],[11,16],[4,15],[1,11]], '#657d82', '#344958');
    r(2, 6, 2, 5, '#f1cc66');
    r(13, 6, 2, 5, '#f1cc66');
    r(4, 2, 8, 2, '#bdd1ce');
    r(6, 1, 4, 1, '#e7f3ed');
  } else if (isPlayer) {
    p([[2,3],[4,0],[11,0],[14,3],[13,6],[3,6]], '#344b67');
    r(3, 1, 9, 2, color);
    r(4, 0, 7, 2, '#e7f0ed');
    r(1, 4, 3, 2, '#344b67');
    r(12, 4, 3, 2, '#344b67');
    r(5, 5, 6, 2, skin);
    r(6, 6, 1, 1, '#fff');
  } else {
    p([[3,3],[5,0],[11,1],[14,4],[13,8],[3,8]], palette.hair);
    r(3, 5, 2, 5, palette.hair);
    r(12, 5, 2, 5, palette.hair);
    if (role === 'trainer') {
      p([[2,3],[4,0],[12,0],[14,3],[12,4],[4,4]], '#d7c58e', '#574b42');
    }
  }

  // Four distinct head directions: full face, profile, or back-of-head.
  // The eyes stay high on the oversized head so the tiny sprites read clearly at native scale.
  if (dir === 'down') {
    r(4, 4, 8, 6, skin);
    r(3, 6, 2, 3, skin);
    r(11, 6, 2, 3, skin);
    for (const eyeX of [5, 10]) {
      r(eyeX, 7, 1, 2, '#2b3543');
      r(eyeX, 7, 1, 1, '#fff7e9');
    }
  } else if (dir === 'left') {
    r(5, 4, 7, 7, skin);
    r(4, 7, 2, 3, skin);
    r(4, 8, 2, 1, '#d99d7e');
    r(5, 7, 1, 2, '#2b3543');
    r(5, 7, 1, 1, '#fff7e9');
    r(4, 10, 2, 1, '#d99d7e');
  } else if (dir === 'right') {
    r(4, 4, 7, 7, skin);
    r(10, 7, 2, 3, skin);
    r(10, 8, 2, 1, '#d99d7e');
    r(10, 7, 1, 2, '#2b3543');
    r(10, 7, 1, 1, '#fff7e9');
    r(11, 10, 2, 1, '#d99d7e');
  } else {
    // Back view is drawn as hair, cap, or hood only; no ghostly skin rectangle underneath.
    r(4, 4, 8, 7, palette.hair);
    r(5, 5, 6, 2, palette.hairLight);
    r(5, 8, 6, 2, palette.hair);
  }
  if (role === 'professor' && dir === 'down') {
    // Round spectacles and silver-streaked bob are Professor Lotus's signature details.
    r(4, 6, 3, 1, '#315d68'); r(3, 7, 1, 2, '#315d68');
    r(4, 9, 3, 1, '#315d68'); r(7, 7, 1, 2, '#315d68');
    r(9, 6, 3, 1, '#315d68'); r(8, 7, 1, 2, '#315d68');
    r(9, 9, 3, 1, '#315d68'); r(12, 7, 1, 2, '#315d68');
    r(7, 7, 2, 1, '#315d68');
    r(5, 7, 1, 1, '#d7f2eb'); r(10, 7, 1, 1, '#d7f2eb');
    r(4, 6, 1, 1, palette.hair);
    r(12, 6, 1, 1, palette.hair);
    r(10, 2, 3, 1, palette.hairLight);
    r(12, 3, 2, 1, '#eee8d8');
  }

  ctx.restore();

  ctx.save();
  // Keep the torso short and the limbs compact on the same pixel grid.
  ctx.translate(0, 3);

  // clothing: layered jacket, collar, cuffs and accessories
  p([[3,11],[5,10],[11,10],[13,12],[14,19],[2,19]], palette.shade);
  p([[4,11],[6,10],[10,10],[12,12],[12,18],[4,18]], palette.coat, '#344958');
  p([[6,10],[8,12],[10,10],[9,16],[7,16]], palette.shirt, null);
  r(7, 12, 2, 5, palette.accent);
  r(4, 13, 2, 4, '#ffffff');
  r(10, 13, 2, 4, '#ffffff');
  r(5, 18, 6, 2, palette.pants);
  r(4, 17, 2, 2, palette.pants);
  r(10, 17, 2, 2, palette.pants);

  if (role === 'mom') {
    // Mum's warm cardigan, cream blouse, apron pocket and small pendant.
    p([[3,11],[5,10],[11,10],[13,12],[13,19],[3,19]], '#b96b79', '#704653');
    p([[6,10],[8,12],[10,10],[10,15],[6,15]], '#f6e4d2', null);
    r(7, 12, 2, 4, '#e6c17d');
    r(10, 16, 3, 2, '#f1d9bd');
    r(5, 18, 6, 2, '#59657a');
  } else if (role === 'professor') {
    // Long research coat, fitted teal skirt, notebook, and pen.
    p([[3,11],[5,10],[7,12],[8,20],[3,19]], '#f8f5e7', '#607a83');
    p([[13,11],[11,10],[9,12],[9,20],[14,19]], '#e4ece1', '#607a83');
    p([[6,11],[8,13],[7,16],[5,13]], '#4f9da0', null);
    p([[10,11],[8,13],[9,16],[11,13]], '#4f9da0', null);
    r(5, 15, 2, 2, '#d2aa6c');
    r(11, 15, 2, 3, '#557b99');
    r(12, 12, 2, 5, '#df936f');
    r(10, 20, 4, 2, '#52677a');
    r(2, 14, 2, 5, '#f4f0df');
    r(11, 12, 2, 4, '#d98668');
    r(4, 18, 2, 2, '#c9aa73');
    r(5, 18, 6, 2, '#547c7c');
    r(6, 18, 1, 2, '#86aaa0');
    r(9, 18, 1, 2, '#86aaa0');
    r(5, 20, 6, 1, '#3e596c');
  } else if (role === 'shy') {
    // Mira: layered blue jacket, oversized aqua scarf and a small field satchel.
    p([[3,11],[5,10],[11,10],[13,12],[13,19],[3,19]], '#718fb9', '#344958');
    r(5, 12, 7, 5, '#a8c8dc');
    p([[5,10],[8,13],[11,10],[10,14],[7,14]], '#62c4c2', '#356c77');
    r(7, 14, 3, 2, '#edf1e2');
    r(2, 15, 3, 4, '#d3a878');
    r(3, 15, 3, 1, '#f1d48e');
    r(11, 16, 3, 2, '#5b7caa');
    r(5, 20, 3, 2, '#f4e6d4');
    r(9, 20, 3, 2, '#f4e6d4');
  } else if (role === 'mimi') {
    // Tessa's sporty rose-and-cream jacket, gold scarf and field satchel.
    p([[3,11],[5,10],[11,10],[13,12],[13,19],[3,19]], '#c85d70', '#704653');
    r(5, 11, 7, 2, '#f3d17f');
    r(7, 13, 2, 5, '#fff0d8');
    p([[10,12],[12,13],[13,17],[11,18]], '#efc66e', null);
    r(2, 15, 3, 3, '#e1aa78');
    r(11, 18, 3, 2, '#344b65');
    r(4, 20, 3, 2, '#f1d9bd');
    r(3, 12, 2, 5, '#f3d17f');
    r(11, 13, 2, 3, '#f3d17f');
    r(9, 15, 3, 1, '#fff0d8');
  } else if (role === 'nurse') {
    r(7, 11, 2, 6, '#d95f75');
    r(5, 13, 6, 2, '#d95f75');
    r(4, 18, 8, 1, '#f3c6c6');
  } else if (role === 'gymLeader') {
    r(4, 12, 9, 6, '#d8aa53');
    r(5, 11, 7, 2, '#fff0c0');
    r(10, 14, 3, 3, '#8d6eaa');
    r(3, 16, 2, 3, '#e8cb8d');
  } else if (role === 'meridian') {
    // Team Meridian uniform: dark field coat, gold centre stripe and crest.
    p([[3,11],[5,10],[11,10],[13,12],[13,19],[3,19]], '#2a3550', '#151c2e');
    r(7, 11, 2, 8, '#c9a227');
    r(4, 12, 2, 3, '#f0d56a');
    r(11, 12, 2, 3, '#f0d56a');
    r(5, 17, 6, 1, '#71809a');
  } else if (role === 'robot') {
    // Segmented body plates, dark joints and a small status-light panel.
    p([[3,11],[5,10],[11,10],[13,12],[13,19],[3,19]], '#758c9a', '#344958');
    r(5, 12, 2, 5, '#b9d9d2');
    r(9, 12, 2, 5, '#b9d9d2');
    r(7, 13, 2, 4, '#344958');
    r(7, 14, 1, 1, '#f1cc66');
    r(8, 16, 1, 1, '#6dc7bd');
    r(4, 18, 8, 1, '#41596a');
  } else if (role === 'trainer') {
    // A small pack and shoulder strap distinguish route trainers from townsfolk.
    r(2, 12, 3, 6, '#9b624d');
    r(3, 13, 2, 3, '#d9a16a');
    r(5, 11, 1, 6, '#e5bd70');
    r(11, 17, 2, 1, '#f2d48e');
  }

  if (motion === 'research' && role === 'professor') {
    const page = Math.floor(frame / 28) % 2;
    r(11, 13, 4, 6, '#6d8f99');
    r(12, 14, 3, 4, '#f8f2df');
    r(13 + page, 15, 1, 2, '#7eb5ae');
    r(12, 12, 2, 3, palette.coat);
    r(13, 10, 2, 3, skin);
    if (Math.floor(frame / 42) % 3 === 0) r(15, 9, 1, 1, '#f2d47e');
  } else if (motion === 'throw') {
    const throwPhase = Math.min(1, Math.max(0, frame % 100 / 24));
    r(11, 12, 3, 4, palette.coat);
    r(13, 10 - Math.round(throwPhase * 3), 3, 3, skin);
    r(15, 9 - Math.round(throwPhase * 3), 3, 2, skin);
    r(10, 13, 2, 4, palette.coat);
  } else if (motion === 'cheer') {
    // A two-arm celebration pose with a small rhythmic bounce.
    const lift = Math.floor((Math.sin(frame / 5) + 1) * 1.5);
    r(2, 12 - lift, 3, 4, palette.coat);
    r(1, 9 - lift, 3, 4, skin);
    r(0, 8 - lift, 2, 2, skin);
    r(11, 12 - lift, 3, 4, palette.coat);
    r(12, 9 - lift, 3, 4, skin);
    r(14, 8 - lift, 2, 2, skin);
  } else if (motion === 'point') {
    // A clear one-arm point, held steady with a tiny emphasis movement.
    const reach = Math.floor((Math.sin(frame / 11) + 1) * 0.5);
    r(11, 12, 3, 3, palette.coat);
    r(13, 11 - reach, 4, 2, skin);
    r(16, 10 - reach, 2, 1, skin);
    r(2, 13, 2, 4, palette.coat);
  } else if (motion === 'think') {
    // Hand-to-chin pose for a thoughtful pause.
    const tap = Math.floor((Math.sin(frame / 18) + 1) * 0.5);
    r(2, 13, 2, 4, palette.coat);
    r(11, 12, 3, 3, palette.coat);
    r(12, 9 - tap, 2, 4, skin);
    r(11, 8 - tap, 3, 2, skin);
  } else if (motion === 'wave' || motion === 'gesture') {
    const wave = motion === 'wave' ? Math.round(Math.sin(frame / 4) * 2) : Math.round(Math.sin(frame / 8) * 1);
    r(12, 12 - wave, 2, 4, palette.coat);
    r(13, 9 - wave, 2, 4, skin);
    r(12, 8 - wave, 3, 2, skin);
    if (motion === 'wave') {
      r(14, 7 - wave, 2, 2, skin);
      r(13, 6 - wave, 1, 2, '#f7d5b3');
    }
  } else if (walking) {
    r(2 - step, 13, 2, 5, palette.coat);
    r(12 + step, 13, 2, 5, palette.coat);
  }

  // movement detail and directional shading
  if (dir === 'up') {
    // Back view: replace the face with the back hair silhouette and a clear
    // part/highlight so it reads as a separate direction, not a blank face.
    r(3, 4, 10, 7, palette.hair);
    r(4, 5, 8, 2, palette.hairLight);
    r(5, 8, 6, 3, palette.hair);
  }
  if (walking) {
    r(4 + step, 23, 4, 2, '#293c50');
    r(9 - step, 23, 4, 2, '#293c50');
    if (gait === 1 || gait === 3) {
      r(3 + step, 22, 3, 2, '#e6d2ad');
      r(10 - step, 24, 3, 1, '#e6d2ad');
    }
  }
  if (motion === 'run' && isPlayer) {
    const dust = Math.floor(frame / 3) % 2;
    r(dir === 'left' ? 14 : 0, 24 + dust, 2, 1, '#c8b58d');
  }
  ctx.restore();
  ctx.restore();
}

function drawRoom() {
  const type = S.room.type;
  ctx.fillStyle = '#d8c8a0';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = type === 'center' ? '#a5d9d0' : type.startsWith('gym') ? '#c8b4d5' : type === 'house' ? '#f0d3a4' : type === 'lab' ? '#cce8d9' : '#d8c8a0';
  ctx.fillRect(0, 0, W, 62);
  ctx.fillStyle = type === 'center' ? '#48a999' : type.startsWith('gym') ? '#87709b' : type === 'house' ? '#b98259' : type === 'lab' ? '#73ad9d' : '#98734d';
  ctx.fillRect(0, 57, W, 5);
  for (let y = 64; y < H; y += TS) {
    for (let x = 0; x < W; x += TS) {
      ctx.fillStyle = type.startsWith('gym')
        ? ((x / TS + y / TS) % 2 ? '#e2d0b4' : '#d7c09d')
        : type === 'lab'
          ? ((x / TS + y / TS) % 2 ? '#f5f2eb' : '#e8e7df')
          : type === 'house'
            ? ((x / TS + y / TS) % 2 ? '#e9c995' : '#f2d9aa')
            : ((x / TS + y / TS) % 2 ? '#e9d8b3' : '#f0e3c4');
      ctx.fillRect(x, y, TS, TS);
    }
  }
  ctx.fillStyle = '#92c1d0';
  ctx.fillRect(24, 15, 32, 24);
  ctx.fillRect(264, 15, 32, 24);
  ctx.strokeStyle = '#fff3da';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 15, 32, 24);
  ctx.strokeRect(264, 15, 32, 24);
  ctx.lineWidth = 1;
  ctx.fillStyle = '#fff';
  ctx.fillRect(39, 15, 2, 24);
  ctx.fillRect(279, 15, 2, 24);
  if (type === 'center') {
    // A recognizable Pokémon-style healing center: red fascia, white walls,
    // central nurse station, six illuminated healing bays and a visible PC.
    ctx.fillStyle = '#fff7ed'; ctx.fillRect(0, 0, W, 64);
    ctx.fillStyle = '#c94d61'; ctx.fillRect(0, 0, W, 8);
    ctx.fillStyle = '#f28b98'; ctx.fillRect(0, 8, W, 5);
    ctx.fillStyle = '#9e4057'; ctx.fillRect(0, 58, W, 6);
    // Wall windows and the large center emblem.
    for (const wx of [12, 264]) {
      ctx.fillStyle = '#fff'; ctx.fillRect(wx - 3, 13, 48, 34);
      ctx.fillStyle = '#a9dbe0'; ctx.fillRect(wx, 16, 42, 28);
      ctx.fillStyle = '#eaf9f7'; ctx.fillRect(wx + 19, 16, 3, 28);
      ctx.fillStyle = '#78b9c5'; ctx.fillRect(wx, 29, 42, 2);
    }
    ctx.fillStyle = '#fff'; ctx.fillRect(91, 12, 138, 38);
    ctx.fillStyle = '#b9435d'; ctx.fillRect(95, 16, 130, 30);
    ctx.fillStyle = '#ffe7e7'; ctx.fillRect(100, 20, 120, 22);
    ctx.fillStyle = '#c94d61';
    ctx.fillRect(155, 23, 10, 16); ctx.fillRect(152, 26, 16, 10);
    text('POCKETMALS CENTER', 108, 20, '#fff', 7);
    // Waiting nook with a proper bench, potted plant and information board.
    ctx.fillStyle = '#6d4c48'; ctx.fillRect(14, 91, 65, 20);
    ctx.fillStyle = '#e88996'; ctx.fillRect(17, 86, 59, 17);
    ctx.fillStyle = '#f8c6cc'; ctx.fillRect(22, 89, 49, 9);
    ctx.fillStyle = '#6d4c48'; ctx.fillRect(20, 106, 5, 8); ctx.fillRect(68, 106, 5, 8);
    ctx.fillStyle = '#fdf3df'; ctx.fillRect(14, 120, 66, 24);
    ctx.strokeStyle = '#d8a0a4'; ctx.strokeRect(14.5, 120.5, 65, 23);
    text('TRAINER INFO', 20, 131, '#8e5360', 6);
    ctx.fillStyle = '#8c684d'; ctx.fillRect(82, 78, 5, 22);
    ctx.fillStyle = '#4d9564'; ctx.fillRect(73, 70, 22, 16);
    ctx.fillStyle = '#79b96d'; ctx.fillRect(77, 66, 7, 12); ctx.fillRect(87, 68, 8, 10);
    // Reception counter: layered red-and-white desk with a bright service panel.
    ctx.fillStyle = '#7f4655'; ctx.fillRect(94, 106, 132, 34);
    ctx.fillStyle = '#fff7ed'; ctx.fillRect(98, 101, 124, 28);
    ctx.fillStyle = '#df7887'; ctx.fillRect(98, 125, 124, 8);
    ctx.fillStyle = '#fff'; ctx.fillRect(103, 105, 114, 16);
    ctx.fillStyle = '#a8dfe0'; ctx.fillRect(107, 108, 106, 10);
    // Healing machine: six distinct capsules with a rhythmic scan light.
    const pulse = 0.62 + Math.sin(frame / 7) * 0.22;
    ctx.fillStyle = '#d8f2ed'; ctx.fillRect(110, 89, 100, 13);
    ctx.fillStyle = '#4e8792'; ctx.fillRect(112, 90, 96, 10);
    for (let i = 0; i < 6; i++) {
      const hx = 115 + i * 15;
      ctx.fillStyle = '#f7ffff'; ctx.fillRect(hx, 91, 10, 8);
      ctx.fillStyle = i % 2 ? '#e7798c' : '#63bfc0'; ctx.fillRect(hx + 2, 93, 6, 4);
      ctx.fillStyle = `rgba(255,255,255,${pulse})`; ctx.fillRect(hx + 3, 94, 4, 2);
    }
    drawPerson(10 * TS, 4 * TS, '#d95d72', 'down', 'nurse');
    text('NURSE FERN', 130, 62, '#8e4057', 7);
    // Malbox terminal with recognizable monitor, keyboard and storage icon.
    ctx.fillStyle = '#435c70'; ctx.fillRect(249, 78, 58, 43);
    ctx.fillStyle = '#1d354d'; ctx.fillRect(253, 82, 50, 29);
    ctx.fillStyle = '#9edfe0'; ctx.fillRect(257, 86, 42, 21);
    ctx.fillStyle = '#f6f6df'; ctx.fillRect(261, 90, 34, 2);
    ctx.fillStyle = '#e7c66d'; ctx.fillRect(272, 96, 12, 7);
    ctx.fillStyle = '#8196a5'; ctx.fillRect(266, 112, 25, 4);
    ctx.fillStyle = '#31485c'; ctx.fillRect(258, 118, 40, 5);
    text('MALBOX PC', 255, 132, '#40586b', 7);
    // Floor mat and clearly marked player approach to the healing counter.
    ctx.fillStyle = '#d7c5b3'; ctx.fillRect(112, 158, 96, 43);
    ctx.fillStyle = '#f5e9df'; ctx.fillRect(117, 163, 86, 33);
    ctx.strokeStyle = '#d77b89'; ctx.strokeRect(120.5, 166.5, 79, 26);
    ctx.fillStyle = '#e98b9b'; ctx.fillRect(156, 174, 8, 13);
    ctx.fillStyle = '#fff'; ctx.fillRect(159, 171, 2, 18);
    ctx.fillRect(151, 179, 18, 2);
    text('HEALING STATION', 128, 207, '#985563', 6);
    // Side decor: a small potted flower and a framed service notice.
    ctx.fillStyle = '#fff5e8'; ctx.fillRect(16, 158, 70, 29);
    ctx.strokeStyle = '#d5a1a0'; ctx.strokeRect(16.5, 158.5, 69, 28);
    text('WELCOME, TRAINER', 20, 170, '#8e5360', 6);
    text('REST YOUR PARTNERS', 20, 179, '#8e5360', 5);
    ctx.fillStyle = '#a36b50'; ctx.fillRect(276, 164, 22, 13);
    ctx.fillStyle = '#4e9964'; ctx.fillRect(279, 151, 4, 15);
    ctx.fillRect(285, 147, 4, 18); ctx.fillRect(291, 153, 4, 12);
  } else if (type.startsWith('gym')) {
    ctx.fillStyle = '#584b69';
    ctx.fillRect(25, 71, 55, 38);
    ctx.fillStyle = '#d8cfeb';
    ctx.fillRect(29, 75, 47, 30);
    ctx.fillStyle = '#735f86';
    ctx.fillRect(35, 81, 8, 10);
    ctx.fillRect(51, 81, 8, 10);
    ctx.fillRect(59, 94, 12, 6);
    ctx.fillStyle = '#fff0bd';
    ctx.fillRect(62, 88, 6, 6);
    ctx.fillStyle = '#75608a';
    ctx.fillRect(69, 78, 20, 30);
    ctx.fillStyle = '#f6d974';
    ctx.fillRect(74, 82, 10, 3);
    ctx.fillStyle = '#f4e1bd';
    ctx.fillRect(230, 71, 60, 34);
    ctx.fillStyle = '#a68cb6';
    ctx.fillRect(234, 75, 52, 26);
    ctx.fillStyle = '#fff2c7';
    ctx.fillRect(246, 82, 28, 3);
    ctx.fillStyle = '#75608a';
    ctx.fillRect(245, 85, 30, 12);
    ctx.fillStyle = '#e9bd5d';
    ctx.fillRect(250, 88, 20, 4);
    ctx.fillStyle = '#8c6350';
    ctx.fillRect(89, 127, 142, 55);
    ctx.fillStyle = '#d09a69';
    ctx.fillRect(94, 132, 132, 45);
    ctx.strokeStyle = '#f2d7a0';
    ctx.strokeRect(100.5, 138.5, 119, 32);
    ctx.fillStyle = '#f5d781';
    ctx.fillRect(156, 145, 8, 8);
    ctx.fillStyle = '#fff0bd';
    ctx.fillRect(159, 141, 2, 16);
    ctx.fillRect(152, 148, 16, 2);
    drawPerson(10 * TS, 4 * TS, type === 'gym2' ? '#68a8b8' : '#edbd58', 'down', 'gymLeader');
    text(type === 'gym2' ? 'LEADER MARINA' : 'LEADER ROWAN', 119, 60, '#65517b', 7);
  } else if (type === 'lab') {
    ctx.fillStyle = '#d9f0e4'; ctx.fillRect(4, 5, 312, 51);
    ctx.fillStyle = '#b4dcca'; ctx.fillRect(4, 54, 312, 6);
    ctx.fillStyle = '#f2f7ee'; ctx.fillRect(9, 10, 65, 34);
    ctx.fillStyle = '#9dd2df'; ctx.fillRect(13, 14, 57, 26);
    ctx.fillStyle = '#d9eff0'; ctx.fillRect(39, 14, 2, 26);
    ctx.fillStyle = '#faf8ed'; ctx.fillRect(86, 10, 148, 42);
    ctx.fillStyle = '#596f7b'; ctx.fillRect(95, 14, 58, 31);
    ctx.fillStyle = '#9fe2d1'; ctx.fillRect(99, 18, 50, 23);
    ctx.fillStyle = '#f0de8c'; ctx.fillRect(103, 23, 18, 3);
    ctx.fillStyle = '#74b6a4'; ctx.fillRect(103, 30, 37, 2);
    ctx.fillRect(103, 35, 29, 2);
    ctx.fillStyle = '#c7a86f'; ctx.fillRect(161, 17, 63, 5);
    ctx.fillStyle = '#e1bd7d'; ctx.fillRect(165, 22, 55, 22);
    ctx.fillStyle = '#f8edc8'; ctx.fillRect(171, 27, 8, 13);
    ctx.fillStyle = '#83b8bd'; ctx.fillRect(183, 26, 13, 15);
    ctx.fillStyle = '#e6c879'; ctx.fillRect(201, 27, 12, 14);
    text('MELLORA FIELD LAB', 106, 51, '#526b69', 6);

    ctx.fillStyle = '#9c7658'; ctx.fillRect(13, 73, 72, 12);
    ctx.fillStyle = '#e6c38c'; ctx.fillRect(16, 70, 66, 7);
    ctx.fillStyle = '#c4e3d6'; ctx.fillRect(21, 64, 10, 6);
    ctx.fillStyle = '#f4f4e8'; ctx.fillRect(36, 64, 18, 6);
    ctx.fillStyle = '#7eb5ae'; ctx.fillRect(61, 63, 14, 7);
    ctx.fillStyle = '#9c7658'; ctx.fillRect(235, 73, 72, 12);
    ctx.fillStyle = '#e6c38c'; ctx.fillRect(238, 70, 66, 7);
    ctx.fillStyle = '#e4a66f'; ctx.fillRect(244, 62, 11, 8);
    ctx.fillStyle = '#d5e7ee'; ctx.fillRect(260, 62, 17, 8);
    ctx.fillStyle = '#84c0b5'; ctx.fillRect(283, 62, 13, 8);

    ctx.fillStyle = '#9eb6bd'; ctx.fillRect(91, 68, 29, 22);
    ctx.fillStyle = '#e8f4ee'; ctx.fillRect(94, 70, 23, 16);
    ctx.fillStyle = '#86b9ae'; ctx.fillRect(101, 87, 9, 5);
    ctx.fillStyle = '#9eb6bd'; ctx.fillRect(200, 68, 29, 22);
    ctx.fillStyle = '#e8f4ee'; ctx.fillRect(203, 70, 23, 16);
    ctx.fillStyle = '#86b9ae'; ctx.fillRect(210, 87, 9, 5);

    ctx.fillStyle = '#8b664d'; ctx.fillRect(93, 107, 134, 13);
    ctx.fillStyle = '#d6b27b'; ctx.fillRect(96, 104, 128, 5);
    ctx.fillStyle = '#6e9a9d'; ctx.fillRect(100, 120, 6, 17);
    ctx.fillRect(214, 120, 6, 17);
    for (let i = 0; i < 3; i++) {
      const sx = 103 + i * 43;
      ctx.fillStyle = '#8c735e'; ctx.fillRect(sx, 94, 30, 11);
      ctx.fillStyle = '#bddbd7'; ctx.fillRect(sx + 2, 90, 26, 5);
      ctx.fillStyle = '#f7fff0'; ctx.fillRect(sx + 5, 91, 20, 2);
      const name = STARTER_NAMES[i];
      const choosingStarter = ui?.kind === 'choose' && ui.title === 'Choose your first partner';
      const revealAge = starterReveal ? frame - starterReveal.start : -1;
      const isRevealing = starterReveal?.all
        || (starterReveal?.name === name && revealAge >= 0 && revealAge < 150);
      const isSelected = choosingStarter && ui.idx === i;
      const podPulse = 0.45 + Math.sin(frame / 5 + i * 1.7) * 0.18;
      ctx.fillStyle = `rgba(151, 231, 219, ${isRevealing ? podPulse : 0.18})`;
      ctx.fillRect(sx + 3, 85, 24, 3);
      drawMalball(ctx, sx + 15, 86, 7);
      if (isRevealing || isSelected) {
        const pulse = 0.28 + Math.sin(frame / 4 + i) * 0.14;
        ctx.save();
        ctx.globalAlpha = 0.45 + pulse;
        ctx.fillStyle = '#fff3b2';
        ctx.fillRect(sx + 13, 62, 4, 23);
        ctx.fillRect(sx + 7, 70, 16, 2);
        ctx.fillStyle = '#d5fff0';
        for (let spark = 0; spark < 4; spark++) {
          const sxSpark = sx + 6 + ((frame * 2 + spark * 9 + i * 5) % 20);
          const sySpark = 59 + ((frame + spark * 11 + i * 7) % 25);
          ctx.fillRect(sxSpark, sySpark, 2, 2);
        }
        ctx.restore();
        drawMal(name, sx + 1, 53 + Math.sin(frame / 7 + i) * 2, 28, 31, Math.floor(frame / 6 + i * 2) % 8);
      }
    }

    const drawPlant = (x, y) => {
      ctx.fillStyle = '#d4bb93'; ctx.fillRect(x, y + 15, 20, 8);
      ctx.fillStyle = '#a36d50'; ctx.fillRect(x + 2, y + 10, 16, 8);
      ctx.fillStyle = '#468660'; ctx.fillRect(x + 9, y, 3, 14);
      ctx.fillStyle = '#579b68'; ctx.fillRect(x + 2, y + 3, 9, 7);
      ctx.fillRect(x + 11, y + 1, 8, 8);
      ctx.fillStyle = '#85bc70'; ctx.fillRect(x + 5, y + 2, 4, 3);
      ctx.fillRect(x + 13, y, 4, 3);
    };
    drawPlant(35, 175);
    drawPlant(265, 175);

    ctx.fillStyle = '#d3e2e7'; ctx.fillRect(6, 130, 72, 30);
    ctx.fillStyle = '#87afb9'; ctx.fillRect(10, 134, 64, 22);
    ctx.fillStyle = '#f4f2e7'; ctx.fillRect(14, 138, 56, 14);
    text('FIELD NOTES', 18, 148, '#51717a', 6);
    ctx.fillStyle = '#d3e2e7'; ctx.fillRect(242, 130, 72, 30);
    ctx.fillStyle = '#87afb9'; ctx.fillRect(246, 134, 64, 22);
    ctx.fillStyle = '#f4f2e7'; ctx.fillRect(250, 138, 56, 14);
    text('SPECIMENS', 258, 148, '#51717a', 6);

    // Research-room details: a framed region map, specimen shelf, lab plaque,
    // warm task lights and a floor runner give the lab a clear visual identity.
    ctx.fillStyle = '#486e78'; ctx.fillRect(116, 4, 88, 12);
    ctx.fillStyle = '#e8e0bf'; ctx.fillRect(119, 7, 82, 6);
    ctx.fillStyle = '#4e7780'; ctx.fillRect(122, 8, 76, 1);
    ctx.fillStyle = '#7bb3a4'; ctx.fillRect(125, 10, 13, 2);
    ctx.fillStyle = '#d9b66f'; ctx.fillRect(143, 10, 9, 2);
    ctx.fillStyle = '#8aaf9d'; ctx.fillRect(157, 10, 12, 2);
    ctx.fillStyle = '#d9b66f'; ctx.fillRect(174, 10, 17, 2);

    // Wall-mounted habitat map with small route pins.
    ctx.fillStyle = '#6e8790'; ctx.fillRect(13, 60, 62, 31);
    ctx.fillStyle = '#edf1dc'; ctx.fillRect(16, 63, 56, 25);
    ctx.fillStyle = '#b9d9c8'; ctx.fillRect(19, 66, 50, 19);
    ctx.fillStyle = '#78a98c'; ctx.fillRect(24, 69, 12, 7);
    ctx.fillRect(43, 74, 17, 6);
    ctx.fillStyle = '#d6a85f'; ctx.fillRect(31, 72, 3, 3);
    ctx.fillRect(51, 69, 3, 3);
    ctx.fillStyle = '#e58a7d'; ctx.fillRect(60, 78, 3, 3);

    // Specimen shelf: four glass jars, labels and a tiny desk lamp.
    ctx.fillStyle = '#805e4a'; ctx.fillRect(242, 91, 65, 5);
    ctx.fillStyle = '#d6bd91'; ctx.fillRect(245, 88, 59, 3);
    for (let i = 0; i < 4; i++) {
      const bx = 247 + i * 14;
      ctx.fillStyle = '#d9eee2'; ctx.fillRect(bx, 78, 8, 10);
      ctx.fillStyle = ['#79b6a9','#e5c778','#91a9d3','#d58a83'][i];
      ctx.fillRect(bx + 2, 81, 4, 5);
      ctx.fillStyle = '#fff6d7'; ctx.fillRect(bx + 2, 77, 4, 2);
    }
    ctx.fillStyle = '#d8bd83'; ctx.fillRect(292, 69, 3, 9);
    ctx.fillStyle = '#f7e5a5'; ctx.fillRect(288, 67, 11, 3);

    // A soft runner and compass emblem mark the centre work area.
    ctx.fillStyle = '#d1dfd1'; ctx.fillRect(108, 166, 104, 43);
    ctx.fillStyle = '#a7c8b8'; ctx.fillRect(112, 170, 96, 35);
    ctx.fillStyle = '#eaf0df'; ctx.fillRect(118, 174, 84, 27);
    ctx.fillStyle = '#6eaaa0'; ctx.fillRect(157, 181, 7, 13);
    ctx.fillStyle = '#e1bd70'; ctx.fillRect(153, 185, 15, 4);
    ctx.fillStyle = '#f7e9bb'; ctx.fillRect(159, 178, 3, 19);

    // Small alternating status lights and rising specimen bubbles.
    const labPulse = Math.floor(frame / 12) % 2;
    ctx.fillStyle = labPulse ? '#fff0a8' : '#8ed6c5';
    ctx.fillRect(143, 24, 3, 3);
    ctx.fillStyle = labPulse ? '#8ed6c5' : '#fff0a8';
    ctx.fillRect(147, 24, 3, 3);
    for (let i = 0; i < 3; i++) {
      const bubbleY = 88 - ((frame / 8 + i * 5) % 10);
      ctx.fillStyle = '#ffffffaa';
      ctx.fillRect(107 + i * 43, bubbleY, 2, 2);
    }

    drawPerson(8 * TS, 6 * TS, '#d96d78', 'down', 'mimi', 'wave');
    drawPerson(11 * TS, 5 * TS, '#f5f0d8', 'down', 'professor', 'research');
    text('TESSA', 112, 99, '#8a4e61', 6);
    text('PROF. LOTUS', 172, 81, '#425f71', 6);
  } else {
    ctx.fillStyle = '#8b664d';
    ctx.fillRect(22, 68, 52, 34);
    ctx.fillStyle = '#c49b6d';
    ctx.fillRect(24, 70, 48, 3);
    ctx.fillRect(24, 82, 48, 3);
    ctx.fillRect(24, 94, 48, 3);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = ['#e77e75', '#e6c75f', '#80bb9a', '#8b9fd0'][i % 4];
      ctx.fillRect(27 + (i % 4) * 11, 74 + Math.floor(i / 4) * 12, 7, 7);
    }
  }
  if (type === 'house') {
    // A lived-in Pokémon NPC home: warm rug, dining table, kitchen and bookcase.
    ctx.fillStyle = '#8c6248'; ctx.fillRect(18, 67, 74, 8);
    ctx.fillStyle = '#c69a6b'; ctx.fillRect(21, 70, 68, 4);
    ctx.fillStyle = '#6f5140'; ctx.fillRect(20, 80, 70, 7);
    ctx.fillStyle = '#e8d6b5'; ctx.fillRect(23, 83, 64, 2);
    ctx.fillStyle = '#8a654b'; ctx.fillRect(224, 70, 82, 9);
    ctx.fillStyle = '#e6c58f'; ctx.fillRect(227, 73, 76, 4);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ['#b8d6d0','#d8a36f','#9bb1d2','#d7c48b'][i];
      ctx.fillRect(231 + i * 17, 57, 12, 13);
      ctx.fillStyle = '#fff0d5'; ctx.fillRect(233 + i * 17, 59, 8, 2);
    }
    // dining table and two chairs
    ctx.fillStyle = '#78523b'; ctx.fillRect(113, 94, 94, 35);
    ctx.fillStyle = '#c18a59'; ctx.fillRect(117, 90, 86, 28);
    ctx.fillStyle = '#e8c18a'; ctx.fillRect(122, 95, 76, 17);
    ctx.fillStyle = '#78523b'; ctx.fillRect(123, 118, 7, 13); ctx.fillRect(190, 118, 7, 13);
    ctx.fillStyle = '#b3c6a1'; ctx.fillRect(151, 99, 18, 9);
    ctx.fillStyle = '#f2e7c7'; ctx.fillRect(155, 101, 10, 5);
    // kitchen counter and sink
    ctx.fillStyle = '#a36e4d'; ctx.fillRect(16, 147, 86, 28);
    ctx.fillStyle = '#ead6b3'; ctx.fillRect(19, 144, 80, 8);
    ctx.fillStyle = '#8eb9b7'; ctx.fillRect(28, 153, 24, 15);
    ctx.fillStyle = '#d8f0e8'; ctx.fillRect(31, 156, 18, 9);
    ctx.fillStyle = '#6f9d80'; ctx.fillRect(67, 155, 18, 12);
    // soft rug, plant and a made bed
    ctx.fillStyle = '#b66e69'; ctx.fillRect(119, 157, 91, 48);
    ctx.fillStyle = '#e8b5a2'; ctx.fillRect(124, 162, 81, 38);
    ctx.fillStyle = '#f5dfbd'; ctx.fillRect(145, 171, 39, 19);
    ctx.fillStyle = '#a8c8b8'; ctx.fillRect(148, 173, 14, 8);
    ctx.fillStyle = '#8b664d'; ctx.fillRect(244, 157, 61, 45);
    ctx.fillStyle = '#f1dfbf'; ctx.fillRect(248, 161, 53, 37);
    ctx.fillStyle = '#c98f91'; ctx.fillRect(250, 164, 49, 10);
    ctx.fillStyle = '#fff0d5'; ctx.fillRect(253, 166, 17, 7);
    ctx.fillStyle = '#4f8c62'; ctx.fillRect(25, 190, 4, 17);
    ctx.fillRect(16, 183, 21, 11);
    ctx.fillStyle = '#79b76e'; ctx.fillRect(18, 180, 9, 8); ctx.fillRect(27, 177, 10, 9);
    text('WELCOME HOME', 119, 61, '#765642', 7);
  } else {
    ctx.fillStyle = '#98734d';
    ctx.fillRect(144, 224, 32, 16);
    ctx.fillStyle = '#654a37';
    ctx.fillRect(150, 228, 20, 11);
    ctx.fillStyle = '#fff1cf';
    ctx.fillRect(150, 228, 20, 2);
  }
  const px = moving ? (moving.fx + (S.x - moving.fx) * moving.t) * TS : S.x * TS;
  const py = moving ? (moving.fy + (S.y - moving.fy) * moving.t) * TS : S.y * TS;
  drawPerson(px, py, S.look, S.dir, 'player');
  ctx.fillStyle = '#17273b';
  ctx.fillRect(4, 4, 150, 14);
  const roomTitle = type === 'center' ? 'POCKETMALS CENTER'
    : type.startsWith('gym') ? (type === 'gym2' ? 'SOLARA CITY GYM' : 'COVO TOWN GYM')
    : type === 'lab' ? "PROFESSOR LOTUS' LAB"
    : type === 'house' ? 'RESIDENT HOME' : 'BUILDING';
  text(roomTitle, 8, 14, '#fff', 7);
}
function drawBattleLower(g) {
  const player = B.me, foe = B.foe;
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#14243a'; g.fillRect(0, 0, 320, 240);
  g.fillStyle = '#25465a'; g.fillRect(4, 4, 312, 232);
  g.fillStyle = '#f1ead2'; g.fillRect(9, 9, 302, 222);
  g.fillStyle = '#2d4b61'; g.fillRect(9, 9, 302, 23);
  g.fillStyle = '#f8edcf'; g.font = 'bold 9px "Pokemon DS", Arial, sans-serif';
  g.fillText('POCKETMALS BATTLE CONSOLE', 17, 23);

  const cards = [
    { mal: player, x: 16, label: 'YOUR PARTNER' },
    { mal: foe, x: 166, label: 'OPPONENT' },
  ];
  for (const card of cards) {
    const m = card.mal, hp = Math.max(0, Math.min(1, m.cur / Math.max(1, m.maxhp)));
    g.fillStyle = '#e3e6d5'; g.fillRect(card.x, 39, 138, 39);
    g.strokeStyle = '#728982'; g.strokeRect(card.x + .5, 39.5, 137, 38);
    g.fillStyle = '#263d50'; g.font = 'bold 7px "Pokemon DS", Arial, sans-serif';
    g.fillText(card.label, card.x + 6, 50);
    g.fillStyle = '#263d50'; g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
    g.fillText(`${malName(m).slice(0, 12)} Lv${m.lv}`, card.x + 6, 61);
    g.fillStyle = '#405765'; g.fillRect(card.x + 6, 66, 125, 5);
    g.fillStyle = hp > .5 ? '#59a86b' : hp > .2 ? '#d5ad4f' : '#c76561';
    g.fillRect(card.x + 6, 66, 125 * hp, 5);
    g.fillStyle = '#536b77'; g.font = '6px "Pokemon DS", Arial, sans-serif';
    g.fillText(`${m.cur}/${m.maxhp} HP`, card.x + 6, 75);
  }

  const command = ui?.kind === 'choose' && ui.title.startsWith('What will');
  const moves = ui?.kind === 'choose' && ui.title === 'Moves';
  const otherList = ui?.kind === 'choose' && !command && !moves;
  if (command) {
    const labels = ['FIGHT', 'BAG', 'POCKETMALS', 'RUN'];
    const hints = ['Choose a move', 'Use an item', 'Switch partner', 'Try to escape'];
    const colors = ['#cf765d', '#d7a74e', '#549cac', '#8a84ad'];
    for (let i = 0; i < 4; i++) {
      const x = 16 + (i % 2) * 145, y = 88 + Math.floor(i / 2) * 61;
      const selected = ui.idx === i;
      g.fillStyle = selected ? '#294d63' : '#dfe7dc'; g.fillRect(x, y, 139, 54);
      g.strokeStyle = selected ? '#e4b85e' : '#8fa19a'; g.lineWidth = selected ? 3 : 1;
      g.strokeRect(x + .5, y + .5, 138, 53); g.lineWidth = 1;
      g.fillStyle = colors[i]; g.fillRect(x + 8, y + 8, 23, 23);
      g.fillStyle = '#fff'; g.font = 'bold 11px "Pokemon DS", Arial, sans-serif'; g.fillText(['F','B','P','R'][i], x + 16, y + 24);
      g.fillStyle = selected ? '#fff1cf' : '#2d4352'; g.font = 'bold 9px "Pokemon DS", Arial, sans-serif'; g.fillText(labels[i], x + 39, y + 20);
      g.fillStyle = selected ? '#d6e2dc' : '#657a7c'; g.font = '7px "Pokemon DS", Arial, sans-serif'; g.fillText(hints[i], x + 39, y + 35);
    }
  } else if (moves) {
    for (let i = 0; i < Math.min(4, player.moves.length); i++) {
      const name = player.moves[i], info = MOVES[name] || ['normal', 40, 100];
      const x = 16 + (i % 2) * 145, y = 88 + Math.floor(i / 2) * 59;
      const selected = ui.idx === i, pp = currentMovePP(player, name);
      g.fillStyle = selected ? '#294d63' : '#dfe7dc'; g.fillRect(x, y, 139, 52);
      g.strokeStyle = selected ? '#e4b85e' : '#8fa19a'; g.lineWidth = selected ? 3 : 1;
      g.strokeRect(x + .5, y + .5, 138, 51); g.lineWidth = 1;
      g.fillStyle = TYPE_COLORS[info[0]] || '#aaa'; g.fillRect(x + 7, y + 8, 5, 34);
      g.fillStyle = selected ? '#fff1cf' : '#2d4352'; g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
      g.fillText(name.toUpperCase().slice(0, 17), x + 18, y + 18);
      g.fillStyle = selected ? '#d6e2dc' : '#657a7c'; g.font = '6px "Pokemon DS", Arial, sans-serif';
      g.fillText(`${info[0].toUpperCase()}  PWR ${info[1]}  ACC ${info[2]}`, x + 18, y + 31);
      g.fillText(`PP ${pp}/${maxMovePP(name)}`, x + 18, y + 43);
      if (pp === 0) { g.fillStyle = '#c35d5b'; g.fillText('EMPTY', x + 99, y + 43); }
    }
  } else if (otherList) {
    g.fillStyle = '#263e50'; g.font = 'bold 9px "Pokemon DS", Arial, sans-serif';
    g.fillText(String(ui.title).toUpperCase().slice(0, 32), 18, 96);
    for (let i = 0; i < Math.min(6, ui.items.length); i++) {
      const y = 111 + i * 17;
      g.fillStyle = i === ui.idx ? '#d8e5d5' : '#f6f3e7'; g.fillRect(17, y - 10, 286, 15);
      g.fillStyle = i === ui.idx ? '#ad6255' : '#30495b'; g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
      const cursorBob = i === ui.idx ? Math.sin(frame * 0.18) * 1.5 : 0;
      g.fillText(`${i === ui.idx ? '▶' : ' '} ${String(ui.items[i]).slice(0, 39)}`, 23, y + cursorBob);
      if (i === ui.idx && ui.title && (ui.title.toLowerCase().includes('mal') || ui.title.toLowerCase().includes('swap with') || ui.title.toLowerCase().includes('use on')) && S.party[i]) {
        const chosen = S.party[i];
        g.drawImage(malSprite(chosen.name, Math.floor(frame / 6) % 8, 'front', !!chosen.shiny), 279, y - 10 + cursorBob, 14, 14);
      }
    }
  } else {
    g.fillStyle = '#30495b'; g.font = 'bold 9px "Pokemon DS", Arial, sans-serif';
    g.fillText('BATTLE STATUS', 20, 102);
    g.font = '8px "Pokemon DS", Arial, sans-serif';
    g.fillText(`PARTNER  ${malName(player).slice(0, 16)}`, 20, 126);
    g.fillText(`OPPONENT ${malName(foe).slice(0, 16)}`, 20, 144);
    g.fillText(`TURN ${B.turn || 1}`, 20, 162);
    g.fillStyle = '#72877e'; g.fillRect(20, 173, 280, 1);
    g.font = '7px "Pokemon DS", Arial, sans-serif'; g.fillText('Z / ENTER CONFIRM     X / ESC BACK', 20, 192);
  }
  g.fillStyle = '#58717a'; g.fillRect(10, 224, 300, 1);
  g.fillStyle = '#617879'; g.font = '6px "Pokemon DS", Arial, sans-serif';
  g.fillText('POCKETMALS FIELD BATTLE SYSTEM  /  MELLORA', 17, 235);
}

function drawStarterSelection(g) {
  const starters = STARTER_NAMES;
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#14243a'; g.fillRect(0, 0, 320, 240);
  g.fillStyle = '#25465a'; g.fillRect(4, 4, 312, 232);
  g.fillStyle = '#f5f0df'; g.fillRect(9, 9, 302, 222);
  g.fillStyle = '#2d4b61'; g.fillRect(9, 9, 302, 25);
  g.fillStyle = '#fff0c8'; g.font = 'bold 11px "Pokemon DS", Arial, sans-serif';
  g.fillText('CHOOSE YOUR FIRST PARTNER', 17, 25);

  starters.forEach((name, index) => {
    const species = MALS[name];
    const profile = STARTER_PROFILES[name];
    const x = 12 + index * 99;
    if (!species || !profile) {
      // A missing starter record should show a clear placeholder, not stop the render loop.
      g.fillStyle = '#e5ece0';
      g.fillRect(x, 41, 94, 143);
      g.strokeStyle = '#78928a';
      g.strokeRect(x + 1.5, 42.5, 91, 140);
      g.fillStyle = '#a04442';
      g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
      g.fillText('DATA MISSING', x + 9, 105);
      return;
    }
    const speciesTypes = Array.isArray(species.types) && species.types.length
      ? species.types : [species.type].filter(Boolean);
    const selected = ui.idx === index;
    const y = 41;
    g.fillStyle = selected ? '#f8eab9' : '#e5ece0';
    g.fillRect(x, y, 94, 143);
    g.strokeStyle = selected ? '#c87945' : '#78928a';
    g.lineWidth = selected ? 3 : 1;
    g.strokeRect(x + 1.5, y + 1.5, 91, 140);
    g.lineWidth = 1;
    g.fillStyle = selected ? '#fff8df' : '#f5f7ea';
    g.fillRect(x + 5, y + 5, 84, 15);
    g.fillStyle = '#506c70';
    g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
    g.fillText(`PARTNER 0${index + 1}`, x + 10, y + 16);
    g.drawImage(malSprite(name, Math.floor(frame / 6 + index * 2) % 8, 'front'), x + 21, y + 23, 52, 52);
    g.fillStyle = '#2a3d4d';
    g.font = 'bold 9px "Pokemon DS", Arial, sans-serif';
    g.fillText(name.toUpperCase(), x + 7, y + 87);
    g.fillStyle = TYPE_COLORS[species.type];
    g.fillRect(x + 8, y + 94, 78, 13);
    g.fillStyle = '#172c3c';
    g.font = 'bold 7px "Pokemon DS", Arial, sans-serif';
    g.fillText(`${speciesTypes.map((type) => String(type).toUpperCase()).join('/') || 'UNKNOWN'}`, x + 22, y + 103);
    g.fillStyle = '#597174';
    g.font = '8px "Pokemon DS", Arial, sans-serif';
    g.fillText(`HP ${species.hp}  ATK ${species.atk}`, x + 11, y + 119);
    g.fillStyle = '#536b73';
    g.font = '7px "Pokemon DS", Arial, sans-serif';
    g.fillText(profile.cardTag || 'STANDARD', x + 8, y + 132);
    drawMalball(g, x + 82, y + 132, 5);
  });

  g.fillStyle = '#314d60';
  g.fillRect(14, 192, 292, 1);
  g.fillStyle = '#536b73';
  g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
  const selectedStarter = STARTER_NAMES[ui.idx] || STARTER_NAMES[0];
  const selectedProfile = STARTER_PROFILES[selectedStarter] || { label: 'STANDARD', description: 'A new partner for your journey.', statText: '' };
  g.fillText(`${selectedStarter.toUpperCase()}  /  ${selectedProfile.label} NATURE`, 22, 204);
  g.font = '7px "Pokemon DS", Arial, sans-serif';
  g.fillText(String(selectedProfile.description || '').slice(0, 54), 22, 216);
  g.fillText(String(selectedProfile.statText || ''), 22, 228);
}

function drawLowerScreen() {
  if (mode === 'battle' && B) { drawBattleLower(lowerCtx); return; }
  const g = lowerCtx;
  if (mode === 'title') {
    g.fillStyle = '#10213a';
    g.fillRect(0, 0, 320, 240);
    g.fillStyle = '#1c3550';
    g.fillRect(5, 5, 310, 230);
    g.fillStyle = '#ffd45a';
    g.font = 'bold 16px "Pokemon DS", Arial, sans-serif';
    g.fillText('MELLORA REGION', 16, 25);
    g.fillStyle = '#8197ae';
    g.fillRect(16, 33, 288, 1);

    const hasSave = hasValidSave();
    const profile = getTitleSaveProfile();
    const choices = titleChoices();
    if (titleSel >= choices.length) titleSel = 0;
    g.fillStyle = '#d8e8e5';
    g.fillRect(16, 42, 288, 44);
    g.fillStyle = '#31566b';
    g.fillRect(16, 42, 288, 13);
    g.font = 'bold 10px "Pokemon DS", Arial, sans-serif';
    g.fillStyle = '#fff';
    g.fillText(hasSave ? 'ADVENTURE DATA' : 'NO SAVE YET', 23, 52);
    if (profile && hasSave) {
      g.fillStyle = profile.look || '#427fc0';
      g.fillRect(24, 60, 16, 20);
      g.fillStyle = '#f2d3ad';
      g.fillRect(27, 58, 10, 7);
      g.fillStyle = '#273645';
      g.fillRect(27, 70, 10, 9);
      g.fillStyle = '#203e4e';
      g.font = 'bold 10px "Pokemon DS", Arial, sans-serif';
      g.fillText((profile.name || 'Trainer').slice(0, 12), 49, 68);
      g.font = '9px "Pokemon DS", Arial, sans-serif';
      g.fillText(`${(MAPS[profile.map]?.name || 'Mellora').toUpperCase()}  ·  ${profile.badges?.length || 0} BADGES`, 49, 80);
    } else {
      g.fillStyle = '#203e4e';
      g.font = 'bold 10px "Pokemon DS", Arial, sans-serif';
      g.fillText('Start fresh and meet Professor Lotus.', 23, 73);
    }

    choices.forEach((choice, index) => {
      const y = 96 + index * 31;
      const selected = titleSel === index;
      g.fillStyle = selected ? '#f8e9a9' : '#f4f2e5';
      g.fillRect(24, y, 272, 25);
      g.strokeStyle = selected ? '#2f6577' : '#8da5aa';
      g.lineWidth = selected ? 2 : 1;
      g.strokeRect(24.5, y + 0.5, 271, 24);
      g.font = 'bold 12px "Pokemon DS", Arial, sans-serif';
      g.fillStyle = '#203e4e';
      g.fillText(`${selected ? '▶  ' : '   '}${choice.label}`, 34, y + 17);
    });

    g.fillStyle = '#b8c9da';
    g.font = 'bold 9px "Pokemon DS", Arial, sans-serif';
    g.fillText('PRESS START  ·  Z / ENTER SELECT', 18, 229);
    if (saveMessage) {
      g.fillStyle = '#ffe29a';
      g.fillText(saveMessage.slice(0, 30), 18, 215);
    }
    return;
  }
  if (mode === 'opening') {
    const elapsed = Math.max(0, frame - openingStartedAt);
    const scene = Math.min(3, Math.floor(elapsed / 210));
    g.fillStyle = '#10213a';
    g.fillRect(0, 0, 320, 240);
    g.fillStyle = '#1c3550';
    g.fillRect(5, 5, 310, 230);
    g.fillStyle = '#e8c77d';
    g.font = 'bold 11px "Pokemon DS", Arial, sans-serif';
    g.fillText('MELLORA REGION', 17, 25);
    g.fillStyle = '#8197ae';
    g.fillRect(16, 33, 288, 1);
    // A simple animated region chart makes the lower screen feel like a DS companion display.
    g.fillStyle = '#263e54';
    g.fillRect(17, 44, 286, 118);
    g.fillStyle = '#71977a';
    g.beginPath();
    g.moveTo(35, 126); g.lineTo(61, 88); g.lineTo(91, 99); g.lineTo(123, 65);
    g.lineTo(156, 92); g.lineTo(192, 70); g.lineTo(229, 101); g.lineTo(278, 83);
    g.lineTo(287, 143); g.lineTo(42, 146); g.closePath(); g.fill();
    g.fillStyle = '#4b7d72';
    g.beginPath();
    g.moveTo(17, 132); g.lineTo(69, 113); g.lineTo(109, 128); g.lineTo(161, 105);
    g.lineTo(219, 130); g.lineTo(303, 111); g.lineTo(303, 162); g.lineTo(17, 162); g.closePath(); g.fill();
    g.strokeStyle = '#80c0c3';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(154, 159); g.lineTo(141, 135); g.lineTo(165, 117); g.lineTo(180, 103);
    g.lineTo(166, 82); g.stroke();
    g.strokeStyle = '#d9c38f';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(65, 153); g.lineTo(104, 137); g.lineTo(130, 119); g.lineTo(163, 117);
    g.lineTo(208, 133); g.stroke();
    const markerX = [65, 130, 177, 224][scene] + Math.sin(frame / 8) * 2;
    const markerY = [132, 119, 96, 108][scene];
    g.fillStyle = '#f8e8a3';
    g.fillRect(markerX - 4, markerY - 4, 9, 9);
    g.fillStyle = '#344b60';
    g.fillRect(markerX - 2, markerY - 2, 5, 5);
    g.fillStyle = '#f8e8a3';
    g.font = 'bold 9px "Pokemon DS", Arial, sans-serif';
    const labels = ['THE REGION', 'ROUTES & WILDS', 'LOTUS RESEARCH LAB', 'ANCIENT RIDGE'];
    g.fillText(labels[scene], 19, 181);
    g.fillStyle = '#c5d8d1';
    g.font = '8px "Pokemon DS", Arial, sans-serif';
    const details = [
      'A land of towns, forests and distant peaks.',
      'Wild Pocketmals live beyond every town.',
      'Professor Lotus is studying a new discovery.',
      'Something ancient is watching over Mellora.'
    ];
    g.fillText(details[scene], 19, 196);
    g.fillStyle = '#8197ae';
    g.fillRect(17, 207, 286, 1);
    g.fillStyle = '#e8c77d';
    g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
    g.fillText('A / START  SKIP INTRO', 19, 224);
    g.fillStyle = '#9db5c2';
    g.fillText('ORIGINAL POCKETMALS ADVENTURE', 176, 224);
    return;
  }
  if (mode === 'menu' && menuState) {
    drawGameMenu(g);
    return;
  }
  if (ui?.kind === 'choose' && ui.title === 'Choose your first partner') {
    drawStarterSelection(g);
    return;
  }
  const type = S && S.room ? S.room.type : 'world';
  g.fillStyle = '#10213a';
  g.fillRect(0, 0, 320, 240);
  g.fillStyle = '#293e59';
  g.fillRect(3, 3, 314, 234);
  g.fillStyle = '#ffd45a';
  g.font = 'bold 9px "Pokemon DS", Arial, sans-serif';
  g.fillText(type === 'center' ? 'POCKETMALS CENTER'
    : type === 'lab' ? 'PROFESSOR LOTUS\'S LAB'
      : type.startsWith('gym') ? (type === 'gym2' ? 'SOLARA CITY GYM' : 'COVO TOWN GYM')
      : MAPS[S ? S.map : 'pocketown'].name.toUpperCase(), 12, 17);
  g.fillStyle = '#8197ae';
  g.fillRect(12, 23, 296, 1);
  g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
  if (S && S.party.length) {
    g.fillStyle = '#b8c9da';
    g.fillText('POCKETMALS FIELD GUIDE', 12, 37);
    const miniMap = S.room ? null : MAPS[S.map];
    if (miniMap) {
      const tileColors = { T: '#315b44', '.': '#a7d17b', G: '#54994b', W: '#68a9d7', '#': '#d8bd83', F: '#edb866', K: '#8b8578', B: '#978c78', R: '#d8bd83', H: '#c77a68', L: '#8d85c0', C: '#60bca4', S: '#6d9dc2', Y: '#7769a7', D: '#655c56', E: '#655c56' };
      g.fillStyle = '#14243a';
      g.fillRect(12, 45, 111, 95);
      const mapWidth = Math.max(...miniMap.rows.map((row) => row.length));
      const mapHeight = miniMap.rows.length;
      const cell = Math.min(5, 108 / mapWidth, 92 / mapHeight);
      const mapX = 17 + (108 - mapWidth * cell) / 2;
      const mapY = 50 + (92 - mapHeight * cell) / 2;
      for (let y = 0; y < mapHeight; y++) {
        for (let x = 0; x < miniMap.rows[y].length; x++) {
          g.fillStyle = tileColors[miniMap.rows[y][x]] || '#a7d17b';
          g.fillRect(mapX + x * cell, mapY + y * cell, cell + 0.2, cell + 0.2);
        }
      }
      g.fillStyle = '#ffef75';
      const markerSize = Math.max(2, cell * 0.68);
      g.fillRect(mapX + S.x * cell + (cell - markerSize) / 2, mapY + S.y * cell + (cell - markerSize) / 2, markerSize, markerSize);
      g.strokeStyle = '#8297aa';
      g.strokeRect(12.5, 45.5, 111, 95);
    } else {
      g.fillStyle = '#20384c';
      g.fillRect(12, 45, 111, 95);
      g.fillStyle = '#c8e8ed';
      g.fillRect(23, 57, 89, 5);
      g.fillStyle = '#d8c8a0';
      for (let i = 0; i < 6; i++) g.fillRect(23 + i * 14, 74, 12, 12);
      g.fillStyle = type === 'center' ? '#ee8f9a' : '#f5f0d8';
      g.fillRect(66, 96, 16, 16);
      g.strokeStyle = '#8297aa';
      g.strokeRect(12.5, 45.5, 111, 95);
    }
    g.fillStyle = '#b8c9da';
    g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
    g.fillText('YOUR TEAM', 139, 51);
    g.font = '7px "Pokemon DS", Arial, sans-serif';
    S.party.slice(0, 6).forEach((mal, i) => {
      const y = 58 + i * 26;
      g.fillStyle = '#1b2b40';
      g.fillRect(136, y, 171, 23);
      g.fillStyle = TYPE_COLORS[MALS[mal.name].type];
      g.fillRect(141, y + 4, 15, 15);
      g.imageSmoothingEnabled = false;
      g.drawImage(malSprite(mal.name, Math.floor(frame / 6) % 8, 'front', !!mal.shiny), 142, y + 5, 13, 13);
      g.fillStyle = '#edf1e7';
      g.fillText(malName(mal).slice(0, 13), 161, y + 10);
      g.fillStyle = '#91a5b8';
      g.fillText(`Lv${mal.lv}`, 161, y + 19);
      g.fillStyle = '#425665';
      g.fillRect(199, y + 6, 96, 5);
      g.fillStyle = hpRatio(mal) > 0.5 ? '#74c97a' : '#e5b65c';
      g.fillRect(199, y + 6, 96 * hpRatio(mal), 5);
      g.fillStyle = '#bac8cf';
      g.fillText(`${mal.cur}/${mal.maxhp} HP`, 199, y + 19);
    });
  } else {
    g.fillStyle = '#b8c9da';
    g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
    g.fillText('YOUR ADVENTURE IS WAITING', 12, 37);
    g.fillStyle = '#8fa8bc';
    g.font = '7px "Pokemon DS", Arial, sans-serif';
    g.fillText('Choose NEW GAME to meet Professor Lotus', 12, 54);
  }
  if (S) {
    g.fillStyle = '#ffd45a';
    g.font = 'bold 7px "Pokemon DS", Arial, sans-serif';
    g.fillText(`REGIONAL MARKS ${S.badges.length}/3   SHOES ${S.flags.running ? 'RUN' : 'WALK'}`, 139, 202);
    if (S.flags.repelSteps > 0) g.fillText(`REPEL ${S.flags.repelSteps} STEPS`, 139, 214);
  }
  g.fillStyle = '#9cadc0';
  g.fillRect(12, 211, 296, 1);
  g.font = '7px "Pokemon DS", Arial, sans-serif';
  g.fillText(S && S.room ? 'A TALK / HEAL   B MENU   DOWN AT DOOR TO EXIT' : 'ARROWS / WASD MOVE   SHIFT SHOES   Z A   X B', 12, 226);
}
function drawIntroRoom() {
  const sceneAge = frame - introSceneStarted;
  // The opening uses fixed, composed pixel-art scenes rather than a blank map screen.
  const drawWindow = (x, y, w, h, sky = '#8cc4dd') => {
    ctx.fillStyle = '#f4eddb'; ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#edf5dd'; ctx.fillRect(x, y + Math.floor(h * 0.56), w, 3);
    ctx.fillStyle = '#6b9b75'; ctx.fillRect(x, y + Math.floor(h * 0.72), w, Math.ceil(h * 0.28));
    ctx.fillStyle = '#f9f0d8'; ctx.fillRect(x + Math.floor(w / 2) - 2, y, 4, h);
    ctx.fillRect(x, y + Math.floor(h / 2), w, 3);
  };
  const introHeader = (left, right = 'MELLORA REGION') => {
    ctx.fillStyle = '#20384c'; ctx.fillRect(5, 5, 310, 17);
    text(left, 11, 17, '#fff0c5', 8);
    text(right, 220, 17, '#c9e4e1', 6);
  };

  if (introScene === 'town') {
    ctx.fillStyle = '#8dc6df'; ctx.fillRect(0, 0, W, 116);
    ctx.fillStyle = '#b5d9cf'; ctx.fillRect(0, 102, W, 22);
    // layered distant hills
    ctx.fillStyle = '#7ab28a';
    ctx.beginPath(); ctx.moveTo(0, 116); ctx.lineTo(35, 75); ctx.lineTo(72, 113); ctx.lineTo(121, 67); ctx.lineTo(165, 115); ctx.lineTo(213, 82); ctx.lineTo(269, 113); ctx.lineTo(300, 78); ctx.lineTo(320, 104); ctx.lineTo(320, 150); ctx.lineTo(0, 150); ctx.fill();
    ctx.fillStyle = '#55956b'; ctx.fillRect(0, 132, W, 108);
    ctx.fillStyle = '#d7c18c'; ctx.fillRect(0, 157, W, 83);
    ctx.fillStyle = '#f0dba8'; ctx.fillRect(0, 157, W, 5);
    // homes, flower beds, lamps and footpath
    ctx.fillStyle = '#efe0bd'; ctx.fillRect(15, 77, 67, 54);
    ctx.fillStyle = '#b86d61'; ctx.fillRect(10, 70, 77, 17);
    ctx.fillStyle = '#9d544d'; ctx.beginPath(); ctx.moveTo(8, 73); ctx.lineTo(48, 47); ctx.lineTo(90, 73); ctx.fill();
    ctx.fillStyle = '#87bdd0'; ctx.fillRect(24, 91, 18, 17); ctx.fillRect(55, 91, 17, 17);
    ctx.fillStyle = '#815d49'; ctx.fillRect(43, 105, 13, 26);
    ctx.fillStyle = '#f2e4c8'; ctx.fillRect(241, 69, 62, 62);
    ctx.fillStyle = '#668eaa'; ctx.fillRect(236, 62, 72, 15);
    ctx.fillStyle = '#527b98'; ctx.beginPath(); ctx.moveTo(235, 65); ctx.lineTo(272, 40); ctx.lineTo(309, 65); ctx.fill();
    ctx.fillStyle = '#a7d6d2'; ctx.fillRect(251, 88, 16, 16); ctx.fillRect(278, 88, 16, 16);
    ctx.fillStyle = '#f7d58b'; ctx.fillRect(15, 138, 5, 9); ctx.fillRect(297, 139, 5, 9);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? '#f7e9a2' : '#f2a1a7';
      ctx.fillRect(104 + i * 13, 146 + (i % 3) * 4, 3, 3);
      ctx.fillStyle = '#438b59'; ctx.fillRect(105 + i * 13, 149 + (i % 3) * 4, 1, 5);
    }
    const walkProgress = Math.min(1, sceneAge / 180);
    drawPerson(88 + walkProgress * 86, 145, S.look, 'right', 'player', walkProgress < 1 ? 'walk' : 'think');
    drawPerson(48 + walkProgress * 86, 145, '#d96d78', 'right', 'mimi', walkProgress < 1 ? 'walk' : 'wave');
    introHeader('COVO TOWN  /  MORNING', 'A NEW DAY');
    ctx.fillStyle = '#20384c'; ctx.fillRect(5, 197, 310, 37);
    text('THE ROAD TO THE LAB', 15, 211, '#fff0c5', 8);
    text('Two friends. Three partners. One new adventure.', 15, 225, '#d7e9e3', 7);
    return;
  }

  // bedroom scene
  ctx.fillStyle = '#8bbbd5'; ctx.fillRect(0, 0, W, 104);
  ctx.fillStyle = '#c8dfdd'; ctx.fillRect(0, 104, W, 136);
  for (let y = 112; y < 240; y += 16) {
    for (let x = 0; x < 320; x += 16) {
      ctx.fillStyle = ((x / 16 + y / 16) % 2) ? '#e8d8bb' : '#f0e5ce';
      ctx.fillRect(x, y, 16, 16);
    }
  }
  // window and curtains
  drawWindow(24, 30, 91, 57, '#8cc5df');
  ctx.fillStyle = '#d27f83'; ctx.fillRect(17, 25, 12, 71); ctx.fillRect(111, 25, 12, 71);
  ctx.fillStyle = '#f3d49d'; ctx.fillRect(17, 91, 106, 5);
  // wall shelf, books and framed map poster
  ctx.fillStyle = '#8c674c'; ctx.fillRect(190, 33, 93, 5);
  ctx.fillStyle = '#d5ae77'; ctx.fillRect(196, 19, 12, 14); ctx.fillRect(212, 22, 10, 11); ctx.fillRect(227, 16, 13, 17);
  ctx.fillStyle = '#f3ead4'; ctx.fillRect(255, 42, 47, 39);
  ctx.fillStyle = '#6f9ca6'; ctx.fillRect(259, 46, 39, 31);
  ctx.fillStyle = '#83b777'; ctx.fillRect(263, 58, 30, 15);
  ctx.fillStyle = '#f0d58f'; ctx.fillRect(278, 50, 3, 3);
  // bed with quilt and pillow
  ctx.fillStyle = '#8b6558'; ctx.fillRect(25, 145, 116, 55);
  ctx.fillStyle = '#f4e9d6'; ctx.fillRect(30, 137, 105, 52);
  ctx.fillStyle = '#7ea9bf'; ctx.fillRect(33, 153, 99, 31);
  ctx.fillStyle = '#f0d7ad'; ctx.fillRect(39, 141, 40, 16);
  ctx.fillStyle = '#d98d90'; ctx.fillRect(33, 177, 99, 8);
  ctx.fillStyle = '#a66f58'; ctx.fillRect(21, 195, 124, 7);
  // desk and a small field notebook
  ctx.fillStyle = '#9a7251'; ctx.fillRect(185, 145, 112, 9); ctx.fillRect(194, 154, 7, 48); ctx.fillRect(282, 154, 7, 48);
  ctx.fillStyle = '#f5efd9'; ctx.fillRect(220, 130, 28, 16);
  ctx.fillStyle = '#d0bd91'; ctx.fillRect(223, 133, 22, 10);
  ctx.fillStyle = '#4c8194'; ctx.fillRect(225, 135, 15, 1); ctx.fillRect(225, 138, 12, 1);
  // door and morning sunbeam
  ctx.fillStyle = '#9f7658'; ctx.fillRect(155, 83, 27, 91);
  ctx.fillStyle = '#d8b98d'; ctx.fillRect(159, 88, 19, 82);
  ctx.fillStyle = '#e9c77f'; ctx.fillRect(171, 126, 3, 3);
  ctx.fillStyle = '#f7e6ae'; ctx.globalAlpha = 0.18;
  ctx.beginPath(); ctx.moveTo(119, 88); ctx.lineTo(191, 88); ctx.lineTo(245, 179); ctx.lineTo(102, 179); ctx.fill();
  ctx.globalAlpha = 1;

  const bedroomProgress = Math.min(1, sceneAge / 180);
  drawPerson(86 + bedroomProgress * 52, 158, S.look, 'right', 'player', bedroomProgress < 1 ? 'walk' : 'think');
  drawPerson(222, 157, '#b96b79', 'down', 'mom', 'wave');
  drawPerson(177, 157, '#d96d78', 'left', 'mimi', 'cheer');
  introHeader('COVO TOWN  /  YOUR ROOM', '07:30 AM');
  ctx.fillStyle = '#20384c'; ctx.fillRect(5, 207, 310, 27);
  text('A LETTER FROM PROFESSOR LOTUS IS ON THE DESK.', 13, 224, '#fff0c5', 7);
}
function drawFallbackMap() {
  ctx.fillStyle = '#78b8dc'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#c2dca1'; ctx.fillRect(0, 126, W, H - 126);
  ctx.fillStyle = '#6caa72'; ctx.fillRect(0, 158, W, H - 158);
  // Native-resolution blocky scenery so a bad map entry never crashes the game.
  for (let x = 0; x < W; x += 32) {
    ctx.fillStyle = '#548d5c'; ctx.fillRect(x + 5, 100, 22, 30);
    ctx.fillStyle = '#39754a'; ctx.fillRect(x, 88, 32, 24);
    ctx.fillStyle = '#7dbb67'; ctx.fillRect(x + 4, 92, 24, 16);
  }
  ctx.fillStyle = '#23374c'; ctx.fillRect(8, 8, W - 16, 24);
  text('MELLORA REGION', 16, 24, '#fff', 9);
  ctx.fillStyle = '#24394b'; ctx.fillRect(8, H - 36, W - 16, 28);
  text('map data unavailable', 16, H - 18, '#fff', 8);
}
function drawWorld() {
  if (S.room) return drawRoom();
  const md = MAPS[S.map];
  if (!md || !Array.isArray(md.rows) || !md.rows.length) { drawFallbackMap(); return; }
  let px = S.x * TS, py = S.y * TS;
  if (moving) {
    px = (moving.fx + (S.x - moving.fx) * moving.t) * TS;
    py = (moving.fy + (S.y - moving.fy) * moving.t) * TS;
  }
  // A close, player-centred camera reveals the route gradually instead of showing
  // the entire 20 x 15 map at once, like a handheld monster-catching RPG.
  const zoom = 1.5;
  const screenCtx = ctx;
  groundCtx.clearRect(0, 0, W, H);
  ctx = groundCtx;
  groundCtx.save();
  groundCtx.translate(Math.round(W / 2 - (px + TS / 2) * zoom), Math.round(H / 2 - (py + TS / 2) * zoom));
  groundCtx.scale(zoom, zoom);
  const left = Math.max(0, Math.floor((px - W / zoom / 2) / TS) - 2);
  const mapWidth = Math.max(...md.rows.map((row) => row.length));
  const mapHeight = md.rows.length;
  const right = Math.min(mapWidth - 1, Math.ceil((px + W / zoom / 2) / TS) + 2);
  const top = Math.max(0, Math.floor((py - H / zoom / 2) / TS) - 2);
  const bottom = Math.min(mapHeight - 1, Math.ceil((py + H / zoom / 2) / TS) + 2);
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) drawTile(md.rows[y][x], x * TS, y * TS, x, y);
  }
  if (!world3DReady) drawForestCanopies(top - 2, bottom + 1);
  groundCtx.restore();
  ctx = screenCtx;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(Math.round(W / 2 - (px + TS / 2) * zoom), Math.round(H / 2 - (py + TS / 2) * zoom));
  ctx.scale(zoom, zoom);
  for (const n of (NPCS[S.map] || [])) {
    if (npcAt(n.x, n.y)) {
      const role = n.id === 'mimi' ? 'mimi'
        : n.id === 'lumi' || n.id === 'lumi2' ? 'shy'
        : (n.meridian || n.boss) ? 'meridian'
        : n.champion ? 'gymLeader'
        : n.eliteFour ? 'gymLeader'
        : n.trainer ? 'trainer' : 'villager';
      drawPerson(n.x * TS, n.y * TS, n.c, 'down', role);
    }
  }
  // Tessa steps up beside the player for the first Ombra Woods story scene.
  if (teamArrival && S.map === 'whisperwood') {
    const sideX = Math.min(18, S.x + (S.x < 16 ? 1 : -1));
    drawPerson(sideX * TS, (S.y + 0.15) * TS, '#d96d78', 'left', 'mimi');
  }
  if (S.party.length) {
    const follower = S.party[0];
    let fx = px + 2, fy = py + 2;
    if (S.dir === 'up') fy += 11;
    if (S.dir === 'down') fy -= 11;
    if (S.dir === 'left') fx += 11;
    if (S.dir === 'right') fx -= 11;
    drawMal(follower.name, fx, fy, 12, 12, undefined, null, !!follower.shiny);
  }
  const playerMotion = moving
    ? (S.flags.bicycle && S.flags.bikeOn ? 'bike'
      : (S.flags.runningShoes && (S.flags.running || keys.run) ? 'run' : 'walk'))
    : 'idle';
  drawPerson(px, py, S.look, S.dir, 'player', playerMotion);
  ctx.restore();
  ctx.fillStyle = '#101b2cdd';
  ctx.fillRect(0, 0, 116, 17);
  ctx.fillStyle = '#e6edf0';
  ctx.fillRect(0, 16, 116, 1);
  text(md.name.toUpperCase() + (S.flags.chapter1 ? '  *' : ''), 6, 11, '#fff', 8);
  drawAreaTitleCard();
}
function text(s, x, y, c = '#222', size = 8) {
  ctx.fillStyle = c;
  ctx.font = `bold ${Math.max(9, Math.round(size * 1.45))}px "Pokemon DS", Arial, sans-serif`;
  ctx.textRendering = 'geometricPrecision';
  ctx.fillText(s, x, y);
}
function hpRatio(m) {
  const current = Number(m?.cur);
  const maximum = Number(m?.maxhp);
  if (!Number.isFinite(current) || !Number.isFinite(maximum) || maximum <= 0) return 0;
  return Math.max(0, Math.min(1, current / maximum));
}
function hpBar(m, x, y, showXp = false) {
  const boxH = showXp ? 38 : 30;
  ctx.fillStyle = '#182638';
  ctx.fillRect(x + 2, y + 2, 120, boxH);
  ctx.fillStyle = '#fff9e9';
  ctx.fillRect(x, y, 120, boxH);
  ctx.strokeStyle = '#314d60';
  ctx.strokeRect(x + 0.5, y + 0.5, 119, boxH - 1);
  text(`${malName(m)}  Lv${m.lv}`, x + 5, y + 10, '#24384b');
  const r = Math.max(0, Math.min(1, m.cur / Math.max(1, m.maxhp)));
  ctx.fillStyle = '#364451';
  ctx.fillRect(x + 5, y + 15, 108, 6);
  ctx.fillStyle = r > 0.5 ? '#60b96b' : r > 0.2 ? '#e8b943' : '#db6861';
  ctx.fillRect(x + 5, y + 15, 108 * r, 6);
  ctx.fillStyle = '#526276';
  ctx.fillRect(x + 5, y + 15, 108 * r, 1);
  text(`${m.cur} / ${m.maxhp} HP`, x + 5, y + 28, '#526276', 7);
  if (showXp) {
    const xpProgress = Math.max(0, Math.min(1, m.xp / xpNeed(m.lv)));
    ctx.fillStyle = '#34445b';
    ctx.fillRect(x + 5, y + 32, 108, 3);
    ctx.fillStyle = '#55a9f5';
    ctx.fillRect(x + 5, y + 32, 108 * xpProgress, 3);
  }
}
function drawBattleStatus(mal, x, y, width, isPlayer = false) {
  const height = isPlayer ? 47 : 39;
  ctx.fillStyle = '#263e4b'; ctx.fillRect(x + 2, y + 2, width, height);
  ctx.fillStyle = '#f3efd9'; ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#4c6870'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(x + 3, y + 3, width - 6, height - 6);
  text(malName(mal).toUpperCase().slice(0, 14), x + 7, y + 13, '#273c4a', 8);
  text(`Lv${mal.lv}`, x + width - 33, y + 13, '#273c4a', 7);
  ctx.fillStyle = '#475b62'; ctx.fillRect(x + 7, y + 19, width - 14, 6);
  const ratio = Math.max(0, Math.min(1, mal.cur / Math.max(1, mal.maxhp)));
  ctx.fillStyle = ratio > .5 ? '#62b673' : ratio > .2 ? '#e2b74b' : '#d86e63';
  ctx.fillRect(x + 8, y + 20, (width - 16) * ratio, 4);
  text('HP', x + 7, y + 34, '#52676b', 6);
  text(`${mal.cur}/${mal.maxhp}`, x + width - 49, y + 34, '#52676b', 6);
  if (isPlayer) {
    const xp = Math.max(0, Math.min(1, (mal.xp || 0) / xpNeed(mal.lv)));
    ctx.fillStyle = '#587082'; ctx.fillRect(x + 7, y + 39, width - 14, 3);
    ctx.fillStyle = '#55a8ec'; ctx.fillRect(x + 7, y + 39, (width - 14) * xp, 3);
  }
}

function drawBattle() {
  // layered sky, far ridge, and pixel vegetation create depth without smoothing.
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#8bc7e2'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#b8dfeb'; ctx.fillRect(0, 54, W, 42);
  for (let i = 0; i < 4; i++) {
    const x = ((i * 103 + Math.floor(frame * 0.12)) % (W + 54)) - 35;
    const y = 23 + (i % 2) * 23;
    ctx.fillStyle = '#e9f4e7';
    ctx.fillRect(x + 7, y, 20, 4); ctx.fillRect(x, y + 4, 33, 5); ctx.fillRect(x + 5, y + 9, 24, 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 9, y + 1, 12, 2);
  }
  ctx.fillStyle = '#79b09b';
  ctx.beginPath(); ctx.moveTo(0,118); ctx.lineTo(35,88); ctx.lineTo(72,113); ctx.lineTo(111,84); ctx.lineTo(153,116); ctx.lineTo(206,91); ctx.lineTo(255,116); ctx.lineTo(292,95); ctx.lineTo(320,111); ctx.lineTo(320,145); ctx.lineTo(0,145); ctx.fill();
  ctx.fillStyle = '#4d8b66';
  for (let i = 0; i < 18; i++) {
    const x = i * 19 - 2, y = 112 + (i % 3) * 6;
    ctx.fillRect(x + 5, y - 13, 4, 17); ctx.fillRect(x + 1, y - 7, 12, 8); ctx.fillRect(x + 3, y - 12, 8, 7);
  }
  ctx.fillStyle = '#6ca45e'; ctx.fillRect(0, 139, W, 101);
  ctx.fillStyle = '#91bf71'; ctx.fillRect(0, 139, W, 4);
  for (let i = 0; i < 48; i++) {
    const x = (i * 43 + 17) % W, y = 147 + (i * 31) % 86;
    ctx.fillStyle = i % 3 ? '#4f8d52' : '#b0d17b';
    ctx.fillRect(x, y, 2, 3); ctx.fillRect(x + 2, y + 1, 2, 2);
  }
  // opponent's upper platform and player's larger foreground platform
  ctx.fillStyle = '#3e7651'; ctx.fillRect(181, 116, 107, 7); ctx.fillRect(190, 111, 90, 5);
  ctx.fillStyle = '#a4cb77'; ctx.fillRect(188, 109, 91, 5); ctx.fillRect(199, 106, 70, 3);
  ctx.fillStyle = '#d3e39a'; ctx.fillRect(207, 107, 54, 2);
  ctx.fillStyle = '#346d4c'; ctx.fillRect(12, 194, 148, 8); ctx.fillRect(22, 186, 128, 8);
  ctx.fillStyle = '#9fc96f'; ctx.fillRect(18, 184, 132, 6); ctx.fillRect(30, 183, 94, 2);
  ctx.fillStyle = '#d0e18e'; ctx.fillRect(42, 184, 71, 1);

  if (B.entered !== undefined && frame - B.entered < 24) {
    const alpha = 0.22 * (1 - (frame - B.entered) / 24);
    ctx.fillStyle = `rgba(255,255,240,${alpha})`; ctx.fillRect(0, 0, W, H);
  }
  if (B.shake) B.shake *= -0.78;
  if (Math.abs(B.shake) < 0.45) B.shake = 0;
  const introAge = B.intro ? frame - B.intro.start : 999;
  if (B.trainer && introAge < 132) {
    const important = ['rival', 'gym', 'elite', 'champion'].includes(B.intro?.battleKind);
    ctx.save();
    ctx.fillStyle = 'rgba(12, 20, 34, 0.9)'; ctx.fillRect(0, 0, W, H);
    if (introAge < 52) {
      const alpha = Math.min(1, introAge / 7) * Math.min(1, (52 - introAge) / 8);
      ctx.globalAlpha = alpha;
      ctx.save(); ctx.translate(238, 37); ctx.scale(2.25, 2.25);
      const role = B.intro?.battleKind === 'meridian' ? 'meridian' : B.intro?.battleKind === 'gym' ? 'gymLeader' : B.intro?.battleKind === 'rival' ? 'mimi' : 'trainer';
      drawPerson(0, 0, '#d18b68', 'down', role); ctx.restore();
      ctx.fillStyle = '#f4f1df'; ctx.fillRect(25, 112, 270, 48);
      ctx.fillStyle = '#1b2938'; ctx.fillRect(29, 116, 262, 40);
      ctx.fillStyle = '#f7f0d6'; ctx.font = 'bold 9px "Pokemon DS", Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(B.trainer.name.toUpperCase(), 160, 132, 250);
      ctx.font = 'bold 10px "Pokemon DS", Arial, sans-serif'; ctx.fillText(important ? 'WANTS TO BATTLE!' : 'CHALLENGES YOU!', 160, 147, 250);
      if (important) { ctx.font = 'bold 20px "Pokemon DS", Arial, sans-serif'; ctx.fillStyle = '#f3c96a'; ctx.fillText('VS', 160, 91); }
    } else {
      // The player is shown only from behind, in the classic battle send-out position.
      const throwAge = introAge - 52;
      ctx.save(); ctx.translate(46, 106); ctx.scale(2.5, 2.5);
      drawPerson(0, 0, S.look, 'up', 'player', throwAge < 24 ? 'throw' : 'idle'); ctx.restore();
      if (throwAge < 45) {
        const t = Math.max(0, Math.min(1, throwAge / 38));
        const bx = 82 + t * 102; const by = 112 - Math.sin(t * Math.PI) * 48;
        ctx.fillStyle = '#26394b'; ctx.fillRect(bx - 6, by - 6, 12, 12);
        ctx.fillStyle = '#e7645a'; ctx.fillRect(bx - 5, by - 5, 10, 5);
        ctx.fillStyle = '#f7f0dc'; ctx.fillRect(bx - 5, by + 1, 10, 4);
        ctx.fillStyle = '#26394b'; ctx.fillRect(bx - 6, by - 1, 12, 2);
        ctx.fillStyle = '#fff'; ctx.fillRect(bx - 2, by - 2, 4, 4);
      }
      if (throwAge >= 38 && throwAge < 62) {
        const pulse = (throwAge - 38) / 24;
        ctx.strokeStyle = `rgba(255,244,190,${1-pulse})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(184, 64, 5 + pulse * 26, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,235,${1-pulse})`; ctx.fillRect(174, 54, 20, 20);
      }
    }
    ctx.restore();
  } else if (!B.trainer && introAge < 56) {
    const alpha = Math.max(0, 0.72 * (1 - introAge / 56));
    ctx.fillStyle = `rgba(255,255,245,${alpha})`;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(25, 39, 48, ${Math.max(0, 0.84 - introAge / 64)})`;
    ctx.fillRect(0, 87, W, 44);
    ctx.fillStyle = '#f9f4df';
    ctx.font = 'bold 10px "Pokemon DS", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('A WILD POCKETMAL APPEARED!', 160, 105, 306);
    ctx.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
    ctx.fillText(malName(B.foe).toUpperCase(), 160, 120, 270);
    ctx.textAlign = 'left';
    for (let i = 0; i < 8; i++) {
      const sx = (i * 47 + frame * 9) % 350 - 15;
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.fillRect(sx, 137 + (i % 3) * 24, 13, 2);
    }
  }
  if (B.foe.cur > 0 && !B.ball) {
    drawMal(B.foe.name, 203 + (B.shake > 0 ? B.shake : 0), 42, 70, 70, Math.floor(frame / 5) % 8, 'foe', !!B.foe.shiny);
    if (B.foe.shiny) {
      // Persistent, unmistakable shiny indicator in addition to the palette swap.
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 10px "Pokemon DS", Arial, sans-serif';
      ctx.fillStyle = '#fff2a1';
      ctx.strokeStyle = '#684d24';
      ctx.lineWidth = 2;
      ctx.strokeText('★ SHINY ★', 238, 34);
      ctx.fillText('★ SHINY ★', 238, 34);
      ctx.restore();
    }
  }
  if (B.ball) {
    const cx = 237, cy = 111, angle = Math.sin(frame / 2 + B.ball.shake * Math.PI) * (B.ball.shake + 1) * 0.09;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    ctx.fillStyle = '#273a4b'; ctx.fillRect(-9, -9, 18, 18);
    ctx.fillStyle = '#e7645a'; ctx.fillRect(-8, -8, 16, 8);
    ctx.fillStyle = '#f7f0dc'; ctx.fillRect(-8, 1, 16, 7);
    ctx.fillStyle = '#273a4b'; ctx.fillRect(-9, -1, 18, 3);
    ctx.fillStyle = '#fff'; ctx.fillRect(-3, -3, 6, 6);
    ctx.fillStyle = '#273a4b'; ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  if (B.me.cur > 0) drawMal(B.me.name, 33 + (B.shake < 0 ? B.shake : 0), 99, 87, 87, Math.floor(frame / 5 + 3) % 8, 'me', !!B.me.shiny);

  if (B.action) {
    const colors = {
      normal:'#d0c4aa', fire:'#ff9a42', water:'#74dcf5', grass:'#8cdb64', electric:'#fff27a',
      ice:'#b8f5ff', fighting:'#f07b67', poison:'#d998de', ground:'#d5b16b', flying:'#d9fff4',
      psychic:'#ed9bf5', bug:'#c2d76d', rock:'#c8a77b', ghost:'#ab98dd', dragon:'#8d83f5',
      steel:'#bdc9d6', dark:'#8e7883', fairy:'#f6b6d0',
    };
    const targetX = B.action.side === 'me' ? 234 : 93;
    const targetY = B.action.side === 'me' ? 81 : 157;
    const progress = Math.min(1, (frame - B.action.started) / 16);
    for (let i = 0; i < 12; i++) {
      const angle = frame * 0.2 + i * Math.PI * 2 / 12;
      const radius = 8 + progress * 19 + (i % 3) * 3;
      const x = Math.round(targetX + Math.cos(angle) * radius);
      const y = Math.round(targetY + Math.sin(angle) * radius * .65);
      ctx.fillStyle = i % 3 === 0 ? '#fff8d6' : colors[B.action.type] || '#fff';
      ctx.fillRect(x, y, i % 2 ? 3 : 4, i % 2 ? 3 : 4);
    }
  }
  drawBattleStatus(B.foe, 9, 9, 143, false);
  drawBattleStatus(B.me, 168, 145, 143, true);
}

function drawUI() {
  if (!ui) return;
  if (mode === 'battle' && ui.kind === 'choose') return;
  if (ui.kind === 'say') {
    // Classic handheld message box: ivory panel, dual border, dark ink text.
    const style = { fill: '#f7f3e4', border: '#2f4a56', highlight: '#ffffff', shadow: '#1a2c35', text: '#1e2f3a', cursor: '#2f6577' };
    ctx.fillStyle = style.shadow;
    ctx.fillRect(6, 166, W - 8, 70);
    ctx.fillStyle = style.fill;
    ctx.fillRect(4, 164, W - 8, 70);
    ctx.lineWidth = 2;
    ctx.strokeStyle = style.border;
    ctx.strokeRect(5.5, 165.5, W - 11, 67);
    ctx.lineWidth = 1;
    ctx.strokeStyle = style.highlight;
    ctx.strokeRect(8.5, 168.5, W - 17, 61);
    // corner accents like DS dialogue chrome
    ctx.fillStyle = '#c5d8de';
    ctx.fillRect(8, 168, 6, 6);
    ctx.fillRect(W - 14, 168, 6, 6);
    ctx.fillRect(8, 226, 6, 6);
    ctx.fillRect(W - 14, 226, 6, 6);
    const hasProfessorPortrait = /^PROFESSOR LOTUS:/i.test(ui.text);
    const visibleText = ui.text.slice(0, ui.revealed);
    wrap(visibleText, 14, 188, style.text, hasProfessorPortrait ? 236 : 282);
    if (hasProfessorPortrait) {
      ctx.fillStyle = '#d9e7df';
      ctx.fillRect(264, 170, 47, 62);
      ctx.strokeStyle = '#526f79';
      ctx.lineWidth = 2;
      ctx.strokeRect(264.5, 170.5, 46, 61);
      ctx.fillStyle = '#2f6577';
      ctx.fillRect(266, 172, 43, 9);
      text('PROF. LOTUS', 268, 180, '#fff3d4', 5);
      ctx.save();
      ctx.translate(269, 181);
      ctx.scale(1.6, 1.6);
      drawPerson(8, 10, '#f4f0df', 'down', 'professor', 'gesture');
      ctx.restore();
    }
    if (ui.revealed >= ui.text.length && frame % 40 < 20) {
      const bob = Math.sin(frame * 0.22) * 1.5;
      text('▼', W - 18, 229 + bob, style.cursor);
    }
  } else {
    const n = ui.items.length, vis = Math.min(n, 9);
    const start = Math.max(0, Math.min(ui.idx - 4, n - vis));
    const h = vis * 14 + (ui.title ? 18 : 6);
    const x = W - 186, y = H - h - 4;
    ctx.fillStyle = '#1a2c35';
    ctx.fillRect(x + 2, y + 2, 182, h);
    ctx.fillStyle = '#fbf8ee';
    ctx.fillRect(x, y, 182, h);
    ctx.strokeStyle = '#2f4a56';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 0.5, y + 0.5, 181, h - 1);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(x + 2.5, y + 2.5, 177, h - 5);
    let yy = y + 12;
    if (ui.title) {
      text(ui.title.slice(0, 32), x + 6, yy, '#2f6577');
      yy += 12;
    }
    for (let i = start; i < start + vis; i++) {
      const selectedBob = i === ui.idx ? Math.sin(frame * 0.18) * 1.6 : 0;
      text((i === ui.idx ? '▶ ' : '  ') + ui.items[i], x + 6, yy + 2 + selectedBob);
      yy += 14;
    }
    if (ui.title && (ui.title.toLowerCase().includes('mal') || ui.title.toLowerCase().includes('swap with') || ui.title.toLowerCase().includes('use on')) && S?.party?.[ui.idx]) {
      const chosen = S.party[ui.idx];
      const bob = Math.sin(frame * 0.18) * 2.2;
      const px = Math.max(6, x - 44), py = Math.max(40, Math.min(190, y + 22));
      ctx.fillStyle = '#f1ead4';
      ctx.fillRect(px, py, 38, 38);
      ctx.strokeStyle = '#677f8b';
      ctx.strokeRect(px + 0.5, py + 0.5, 37, 37);
      ctx.drawImage(malSprite(chosen.name, Math.floor(frame / 6) % 8, 'front', !!chosen.shiny), px + 2, py + 2 + bob, 34, 34);
    }
  }
}
function wrap(s, x, y, color = '#fffdf3', maxWidth = 282) {
  const maxLines = 3;
  const makeLines = (fontSize) => {
    ctx.font = `bold ${fontSize}px "Pokemon DS", Arial, sans-serif`;
    const words = String(s).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines;
  };
  let fontSize = 12;
  let lines = makeLines(fontSize);
  while (lines.length > maxLines && fontSize > 9) {
    fontSize -= 0.5;
    lines = makeLines(fontSize);
  }
  ctx.fillStyle = color;
  ctx.font = `bold ${fontSize}px "Pokemon DS", Arial, sans-serif`;
  ctx.textRendering = 'geometricPrecision';
  ctx.textBaseline = 'alphabetic';
  lines.slice(0, maxLines).forEach((line, index) => {
    ctx.fillText(line, x, y + index * 15, maxWidth);
  });
}
function drawPixelCloud(x, y) {
  ctx.fillStyle = '#6c9fb4';
  ctx.fillRect(Math.round(x + 4), Math.round(y + 5), 22, 8);
  ctx.fillRect(Math.round(x + 9), Math.round(y + 1), 14, 12);
  ctx.fillRect(Math.round(x + 1), Math.round(y + 7), 7, 5);
  ctx.fillStyle = '#f2f8ec';
  ctx.fillRect(Math.round(x + 7), Math.round(y + 3), 14, 5);
  ctx.fillRect(Math.round(x + 4), Math.round(y + 7), 7, 3);
}

function getTitleSaveProfile() {
  if (S) return S;
  if (!hasValidSave()) return null;
  if (!titleSaveProfileLoaded) {
    const raw = readStoredSaveRaw();
    if (!raw) return null;
    try {
      titleSaveProfile = parseSaveText(raw);
      titleSaveProfileLoaded = true;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      console.error('Could not read the saved Pocketmals profile.', error);
      return null;
    }
  }
  return titleSaveProfile;
}

function drawTitle() {
  // Title-screen illustration: layered Mellora valley and a mysterious
  // legendary silhouette above an ancient ridge landmark.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#263d63'); sky.addColorStop(0.48, '#6c9fb0'); sky.addColorStop(1, '#e6c995');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 22; i++) {
    const x = (i * 47 + 13) % W, y = 12 + (i * 29) % 82;
    ctx.fillStyle = `rgba(245,248,220,${0.18 + (Math.sin(frame / 34 + i) + 1) * 0.13})`;
    ctx.fillRect(x, y, i % 4 === 0 ? 2 : 1, 1);
  }
  drawPixelCloud((frame * 0.12) % 390 - 55, 42);
  drawPixelCloud(180 + (frame * 0.07) % 390 - 55, 70);
  ctx.fillStyle = '#536f82';
  ctx.beginPath();
  ctx.moveTo(0,145); ctx.lineTo(38,105); ctx.lineTo(66,128); ctx.lineTo(112,74);
  ctx.lineTo(151,125); ctx.lineTo(205,88); ctx.lineTo(250,124); ctx.lineTo(291,91);
  ctx.lineTo(320,116); ctx.lineTo(320,190); ctx.lineTo(0,190); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d596c';
  ctx.beginPath();
  ctx.moveTo(0,163); ctx.lineTo(58,128); ctx.lineTo(95,153); ctx.lineTo(153,111);
  ctx.lineTo(205,157); ctx.lineTo(262,119); ctx.lineTo(320,151); ctx.lineTo(320,210);
  ctx.lineTo(0,210); ctx.closePath(); ctx.fill();
  // Ancient observatory ruins on the ridge.
  ctx.fillStyle = '#334a5d';
  ctx.fillRect(223,105,7,39); ctx.fillRect(268,99,8,45); ctx.fillRect(220,99,59,8);
  ctx.fillStyle = '#a7b8a7'; ctx.fillRect(226,108,2,27); ctx.fillRect(271,104,2,31);
  ctx.fillStyle = '#d8c99e'; ctx.fillRect(240,116,18,2);
  ctx.fillStyle = '#507b60';
  ctx.beginPath(); ctx.moveTo(0,166); ctx.lineTo(320,158); ctx.lineTo(320,240); ctx.lineTo(0,240); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6d9868';
  ctx.beginPath(); ctx.moveTo(0,191); ctx.lineTo(82,174); ctx.lineTo(138,194); ctx.lineTo(212,174);
  ctx.lineTo(320,191); ctx.lineTo(320,240); ctx.lineTo(0,240); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6aacc0';
  ctx.beginPath(); ctx.moveTo(116,240); ctx.lineTo(147,205); ctx.lineTo(174,192); ctx.lineTo(190,199);
  ctx.lineTo(166,220); ctx.lineTo(151,240); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a6d7d1'; ctx.fillRect(150,214,12,2); ctx.fillRect(137,229,10,2);
  for (let i=0;i<19;i++) {
    const x=i*18-3, y=169+(i%3)*8;
    ctx.fillStyle='#315b4a'; ctx.fillRect(x+6,y+8,5,17);
    ctx.fillStyle='#244c43'; ctx.fillRect(x+1,y,15,13); ctx.fillRect(x+4,y-5,9,8);
    ctx.fillStyle='#56845b'; ctx.fillRect(x+3,y+2,4,4);
  }
  // Keep the legendary mysterious until its final species design is approved.
  const breath=Math.sin(frame/18)*2, wing=Math.sin(frame/13)*3;
  ctx.save(); ctx.translate(246,91+breath); ctx.globalAlpha=0.94;
  ctx.fillStyle='#172b48';
  ctx.beginPath();
  ctx.moveTo(-5,-18); ctx.lineTo(-18,-35); ctx.lineTo(-15,-13); ctx.lineTo(-47,-28);
  ctx.lineTo(-34,-4); ctx.lineTo(-58,10); ctx.lineTo(-29,12); ctx.lineTo(-22,34);
  ctx.lineTo(-8,22); ctx.lineTo(0,38); ctx.lineTo(9,22); ctx.lineTo(24,34);
  ctx.lineTo(29,12); ctx.lineTo(57,9); ctx.lineTo(34,-5); ctx.lineTo(47,-29);
  ctx.lineTo(16,-13); ctx.lineTo(18,-35); ctx.lineTo(5,-18); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#213e5c';
  ctx.beginPath(); ctx.moveTo(-13,-4); ctx.quadraticCurveTo(-21,-25,0,-31);
  ctx.quadraticCurveTo(22,-24,13,-4); ctx.lineTo(18,17); ctx.lineTo(0,31);
  ctx.lineTo(-18,17); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#b5f3df'; ctx.fillRect(-10,-9,5,3); ctx.fillRect(5,-9,5,3);
  ctx.fillStyle='#e4f5d0'; ctx.fillRect(-8,-9,2,2); ctx.fillRect(7,-9,2,2);
  ctx.fillStyle='#75c7c0'; ctx.fillRect(-2,1,4,13);
  ctx.strokeStyle='rgba(174,239,225,0.42)'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(-39,-20+wing); ctx.quadraticCurveTo(-58,-2,-36,15);
  ctx.moveTo(39,-20-wing); ctx.quadraticCurveTo(58,-2,36,15); ctx.stroke();
  ctx.restore();
  // Custom framed wordmark. The actual menu remains on the lower DS screen.
  ctx.fillStyle='rgba(17,35,55,0.82)'; ctx.fillRect(17,14,190,47);
  ctx.strokeStyle='#e7d7a8'; ctx.lineWidth=2; ctx.strokeRect(18,15,188,45);
  ctx.fillStyle='#f6edcf'; ctx.font='bold 25px "Pokemon DS", Arial, sans-serif';
  ctx.fillText('POCKETMALS',27,46);
  ctx.fillStyle='#e6d5a7'; ctx.font='bold 7px "Pokemon DS", Arial, sans-serif';
  ctx.fillText('A JOURNEY THROUGH MELLORA',22,72);
  for(let i=0;i<5;i++){
    const a=frame/42+i*Math.PI*2/5, x=246+Math.cos(a)*48, y=91+Math.sin(a)*31;
    ctx.fillStyle=`rgba(218,248,218,${0.3+(Math.sin(frame/12+i)+1)*0.25})`;
    ctx.fillRect(Math.round(x),Math.round(y),2,2);
  }
}

function drawOpening() {
  const elapsed = Math.max(0, frame - openingStartedAt);
  const sceneLength = 210;
  const scene = Math.min(3, Math.floor(elapsed / sceneLength));
  const t = Math.max(0, Math.min(1, (elapsed - scene * sceneLength) / sceneLength));
  const ease = t * t * (3 - 2 * t);
  const fadeIn = Math.max(0, 1 - t * 9);
  const fadeOut = Math.max(0, 1 - (1 - t) * 9);
  const pixel = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
  };
  const caption = (eyebrow, headline, detail) => {
    pixel(9, 183, 302, 48, '#101e31');
    pixel(11, 185, 298, 44, '#263e54');
    pixel(15, 189, 3, 36, '#e8c77d');
    ctx.fillStyle = '#e8c77d';
    ctx.font = 'bold 7px "Pokemon DS", Arial, sans-serif';
    ctx.fillText(eyebrow, 25, 198);
    ctx.fillStyle = '#fff2d2';
    ctx.font = 'bold 12px "Pokemon DS", Arial, sans-serif';
    ctx.fillText(headline, 25, 213);
    ctx.fillStyle = '#c5d8d1';
    ctx.font = '7px "Pokemon DS", Arial, sans-serif';
    ctx.fillText(detail, 25, 224);
  };
  const cloud = (x, y, scale = 1) => {
    pixel(x + 5 * scale, y, 13 * scale, 4 * scale, '#eff0d9');
    pixel(x, y + 4 * scale, 25 * scale, 5 * scale, '#eff0d9');
    pixel(x + 4 * scale, y + 8 * scale, 18 * scale, 2 * scale, '#c8d9d1');
  };
  const tree = (x, y, scale = 1, tone = 0) => {
    const greens = tone ? ['#244c45', '#356b55', '#67976a'] : ['#315747', '#477b59', '#83a96d'];
    pixel(x + 6 * scale, y + 13 * scale, 5 * scale, 14 * scale, '#594d3d');
    pixel(x + 2 * scale, y + 7 * scale, 14 * scale, 12 * scale, greens[0]);
    pixel(x, y + 3 * scale, 18 * scale, 12 * scale, greens[1]);
    pixel(x + 4 * scale, y, 10 * scale, 8 * scale, greens[2]);
    pixel(x + 3 * scale, y + 5 * scale, 4 * scale, 3 * scale, '#a3bd7b');
  };
  const house = (x, y, wall, roof, width = 39) => {
    pixel(x + 3, y + 14, width - 6, 24, wall);
    pixel(x, y + 11, width, 6, roof);
    pixel(x + 4, y + 5, width - 8, 8, roof);
    pixel(x + 9, y, width - 18, 7, roof);
    pixel(x + 8, y + 21, 8, 9, '#83b9c7');
    pixel(x + width - 16, y + 21, 8, 9, '#83b9c7');
    pixel(x + Math.floor(width / 2) - 4, y + 25, 8, 13, '#705344');
    pixel(x + Math.floor(width / 2) - 1, y + 30, 1, 1, '#e6ca83');
  };

  ctx.fillStyle = '#101e32';
  ctx.fillRect(0, 0, W, H);
  ctx.save();

  if (scene === 0) {
    const drift = ease * 9;
    const sky = ctx.createLinearGradient(0, 0, 0, 184);
    sky.addColorStop(0, '#345c83');
    sky.addColorStop(0.52, '#8bb8b4');
    sky.addColorStop(1, '#efd3a0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#78999a';
    ctx.beginPath();
    ctx.moveTo(0, 131); ctx.lineTo(38, 83); ctx.lineTo(74, 119); ctx.lineTo(119, 63);
    ctx.lineTo(164, 118); ctx.lineTo(215, 72); ctx.lineTo(261, 122); ctx.lineTo(302, 82);
    ctx.lineTo(320, 104); ctx.lineTo(320, 184); ctx.lineTo(0, 184); ctx.closePath(); ctx.fill();
    pixel(0, 139, 320, 45, '#527d70');
    ctx.fillStyle = '#416b5b';
    ctx.beginPath();
    ctx.moveTo(0, 161); ctx.lineTo(70, 135); ctx.lineTo(127, 158); ctx.lineTo(191, 128);
    ctx.lineTo(255, 153); ctx.lineTo(320, 132); ctx.lineTo(320, 184); ctx.lineTo(0, 184); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5598ae';
    ctx.beginPath();
    ctx.moveTo(112, 184); ctx.lineTo(143, 163); ctx.lineTo(173, 158); ctx.lineTo(195, 167);
    ctx.lineTo(178, 176); ctx.lineTo(157, 184); ctx.closePath(); ctx.fill();
    pixel(151, 166, 24, 2, '#a8d5ce');
    pixel(132, 176, 13, 2, '#a8d5ce');
    house(27, 129, '#e7d9b8', '#a95e55', 42);
    house(246, 124, '#e4dfc6', '#587d99', 48);
    house(190, 143, '#d9cba8', '#9a7656', 31);
    for (let i = 0; i < 9; i++) tree(i * 42 - 9 - drift * 0.35, 143 + (i % 3) * 5, 0.8, i % 2);
    cloud((frame * 0.12) % 390 - 42, 35, 1);
    cloud(168 + (frame * 0.07) % 390 - 42, 62, 0.8);
    pixel(254, 30, 2, 2, '#fff1c4');
    pixel(260, 26, 1, 1, '#fff1c4');
    caption('THE MELLORA REGION', 'A world full of wonder', 'Where people and Pocketmals have grown together.');
  } else if (scene === 1) {
    const pan = Math.round(ease * 16);
    const sky = ctx.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#78b2d0'); sky.addColorStop(1, '#c6d9bb');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    pixel(0, 105, 320, 79, '#a7c982');
    pixel(0, 150, 320, 34, '#5f9364');
    for (let i = 0; i < 13; i++) {
      const x = i * 29 - 12 - pan * 0.35;
      tree(x, 91 + (i % 3) * 5, 0.95, i % 2);
    }
    ctx.fillStyle = '#d7c18e';
    ctx.beginPath();
    ctx.moveTo(100, 184); ctx.lineTo(123, 159); ctx.lineTo(145, 142);
    ctx.lineTo(173, 137); ctx.lineTo(198, 147); ctx.lineTo(183, 160);
    ctx.lineTo(156, 164); ctx.lineTo(139, 184); ctx.closePath(); ctx.fill();
    pixel(119, 172, 17, 2, '#f1dfb0');
    pixel(157, 149, 22, 2, '#f1dfb0');
    for (let i = 0; i < 28; i++) {
      const x = (i * 43 + frame * 0.7) % 340 - 10;
      const y = 145 + (i % 4) * 9;
      pixel(x, y, 2, 7, '#39734f');
      pixel(x - 3, y + 2, 3, 3, '#4c8958');
      pixel(x + 2, y - 1, 3, 4, '#79a866');
    }
    drawMal('Jayble', 45 - pan * 0.25, 119 + Math.sin(frame / 12) * 2, 36, 36, Math.floor(frame / 8) % 8);
    drawMal('Rascoon', 235 - pan * 0.2, 111 + Math.sin(frame / 15 + 1) * 2, 43, 43, Math.floor(frame / 8 + 2) % 8);
    drawPerson(157 - pan, 144, '#4e83b6', 'right', 'player', 'walk');
    caption('LIFE ON THE ROUTES', 'Every path has a story', 'Meet new species, explore, and find your own way.');
  } else if (scene === 2) {
    const wall = ctx.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#d9e7df'); wall.addColorStop(1, '#8eafa8');
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H);
    pixel(0, 0, 320, 22, '#456d76');
    pixel(0, 22, 320, 4, '#719a98');
    pixel(14, 39, 105, 75, '#f2ead7');
    pixel(19, 45, 95, 62, '#8eb7ad');
    pixel(22, 49, 89, 54, '#6d9b7d');
    for (let i = 0; i < 5; i++) {
      const x = 25 + i * 17;
      pixel(x, 59 + (i % 2) * 4, 8, 37, '#355f4d');
      pixel(x - 3, 55 + (i % 2) * 4, 14, 12, '#477d5b');
      pixel(x, 52 + (i % 2) * 4, 7, 6, '#8ebc79');
    }
    pixel(126, 42, 76, 48, '#f3ecd9');
    pixel(131, 47, 66, 38, '#b5d6d1');
    pixel(136, 52, 56, 28, '#31596a');
    pixel(142, 58, 44, 16, '#6ca6a8');
    pixel(148, 63, 28, 5, '#d5e7d6');
    pixel(207, 39, 98, 75, '#f2ead7');
    pixel(212, 45, 88, 62, '#9abbb0');
    for (let i = 0; i < 4; i++) {
      pixel(219 + i * 20, 54, 10, 45, i % 2 ? '#d3e4d4' : '#6f9e8d');
      pixel(222 + i * 20, 49, 4, 5, '#e9d99d');
    }
    pixel(29, 145, 262, 12, '#806b57');
    pixel(35, 157, 250, 5, '#51493f');
    pixel(51, 162, 8, 22, '#5c5148');
    pixel(261, 162, 8, 22, '#5c5148');
    const pulse = Math.sin(frame / 9);
    ctx.fillStyle = 'rgba(123,231,210,' + (0.15 + (pulse + 1) * 0.08) + ')';
    ctx.beginPath(); ctx.ellipse(160, 130, 31 + pulse * 2, 22 + pulse, 0, 0, Math.PI * 2); ctx.fill();
    pixel(144, 105, 32, 43, '#3b6d79');
    pixel(148, 109, 24, 34, '#a9d9cb');
    pixel(153, 116, 14, 22, '#e8e4b9');
    pixel(158, 122, 4, 10, '#fff5d4');
    drawPerson(88, 112, '#f4f0df', 'right', 'professor', 'research');
    drawPerson(226, 115, '#d96d78', 'left', 'mimi', 'gesture');
    caption('PROFESSOR LOTUS', 'A discovery is waiting', 'At the research lab, a new journey is taking shape.');
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#101d38'); sky.addColorStop(0.56, '#354d70'); sky.addColorStop(1, '#a0a18e');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 44; i++) {
      const x = (i * 53 + 17) % W, y = (i * 31 + 9) % 132;
      pixel(x, y, i % 5 === 0 ? 2 : 1, 1, 'rgba(237,244,220,' + (0.24 + (Math.sin(frame / 15 + i) + 1) * 0.18) + ')');
    }
    ctx.fillStyle = '#354e65';
    ctx.beginPath();
    ctx.moveTo(0, 158); ctx.lineTo(42, 119); ctx.lineTo(80, 146); ctx.lineTo(127, 78);
    ctx.lineTo(174, 140); ctx.lineTo(224, 96); ctx.lineTo(271, 143); ctx.lineTo(320, 105);
    ctx.lineTo(320, 240); ctx.lineTo(0, 240); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1d324a';
    ctx.beginPath();
    ctx.moveTo(0, 190); ctx.lineTo(82, 156); ctx.lineTo(134, 179); ctx.lineTo(211, 143);
    ctx.lineTo(320, 177); ctx.lineTo(320, 240); ctx.lineTo(0, 240); ctx.closePath(); ctx.fill();
    pixel(17, 136, 8, 73, '#566a70'); pixel(12, 132, 18, 6, '#82958a');
    pixel(292, 125, 9, 86, '#566a70'); pixel(287, 121, 19, 6, '#82958a');
    pixel(118, 116, 5, 28, '#263b50'); pixel(198, 111, 5, 31, '#263b50');
    pixel(113, 111, 95, 6, '#263b50');
    const lift = Math.sin(frame / 17) * 3;
    const wing = Math.sin(frame / 12) * 4;
    ctx.save();
    ctx.translate(164 + Math.sin(frame / 48) * 3, 96 + lift);
    ctx.scale(1 + Math.sin(frame / 29) * 0.025, 1);
    ctx.fillStyle = 'rgba(151,232,221,0.12)';
    ctx.beginPath(); ctx.ellipse(0, 13, 78, 52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#101b31';
    ctx.beginPath();
    ctx.moveTo(-7,-25); ctx.lineTo(-22,-48); ctx.lineTo(-17,-20); ctx.lineTo(-65,-36);
    ctx.lineTo(-43,-8); ctx.lineTo(-75,9); ctx.lineTo(-38,13); ctx.lineTo(-29,38);
    ctx.lineTo(-10,24); ctx.lineTo(0,48); ctx.lineTo(11,24); ctx.lineTo(30,38);
    ctx.lineTo(39,13); ctx.lineTo(75,9); ctx.lineTo(44,-8); ctx.lineTo(65,-36);
    ctx.lineTo(18,-20); ctx.lineTo(23,-48); ctx.lineTo(8,-25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#203b5a';
    ctx.beginPath(); ctx.moveTo(-18,-8); ctx.quadraticCurveTo(-26,-34,0,-39);
    ctx.quadraticCurveTo(27,-32,18,-8); ctx.lineTo(23,21); ctx.lineTo(0,39);
    ctx.lineTo(-23,21); ctx.closePath(); ctx.fill();
    pixel(-11, -12, 6, 3, '#a9f0df'); pixel(5, -12, 6, 3, '#a9f0df');
    pixel(-3, 2, 6, 15, '#75c7c0');
    ctx.strokeStyle = 'rgba(174,239,225,0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-39, -20 + wing); ctx.quadraticCurveTo(-58, -2, -36, 15);
    ctx.moveTo(39, -20 - wing); ctx.quadraticCurveTo(58, -2, 36, 15);
    ctx.stroke();
    ctx.restore();
    const sweepX = -70 + ease * 460;
    ctx.fillStyle = 'rgba(196,245,229,0.07)';
    ctx.beginPath(); ctx.moveTo(sweepX, 0); ctx.lineTo(sweepX + 24, 0);
    ctx.lineTo(sweepX - 32, 183); ctx.lineTo(sweepX - 56, 183); ctx.closePath(); ctx.fill();
    caption('BEYOND THE KNOWN', 'A legend stirs above Mellora', 'Your story begins with the mysteries still ahead.');
  }

  ctx.restore();
  pixel(0, 0, 320, 5, '#101725');
  pixel(0, 235, 320, 5, '#101725');
  if (fadeIn > 0) {
    ctx.fillStyle = 'rgba(8,17,31,' + (fadeIn * 0.78) + ')';
    ctx.fillRect(0, 0, W, H);
  } else if (fadeOut > 0) {
    ctx.fillStyle = 'rgba(8,17,31,' + (fadeOut * 0.84) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}
function playOpening(returnMode = 'title') {
  // The title cinematic is a once-per-page-load event. A second call must
  // never restart it over itself or make the intro appear to play twice.
  if (mode === 'opening') return null;
  if (returnMode === 'title' && openingBootStarted) return null;
  if (returnMode === 'title') openingBootStarted = true;
  openingIndex = 0;
  openingStartedAt = frame;
  openingReturnMode = returnMode;
  mode = 'opening';
  sfx.opening();
  return returnMode === 'title' ? null : new Promise((resolve) => { finishOpening = resolve; });
}
function finishOpeningSequence() {
  if (mode !== 'opening') return;
  mode = openingReturnMode;
  flash = Math.max(flash, 0.82);
  titleSel = 0;
  const resolve = finishOpening;
  finishOpening = null;
  if (resolve) resolve();
}

async function startNew() {
  mode = 'select';
  if (hasValidSave()) {
    const firstConfirm = await choose(['Yes, start over', 'No, keep my save'], 'Start a new game?');
    if (firstConfirm !== 0) { mode = 'title'; return; }
    const finalConfirm = await choose(['Yes, erase save', 'No, go back'], 'This replaces your saved game. Continue?');
    if (finalConfirm !== 0) { mode = 'title'; return; }
  }

  let gender = -1;
  while (gender < 0) gender = await choose(['Boy', 'Girl'], 'Choose your trainer');
  const name = await askTrainerName();
  newGame(gender === 0 ? 'boy' : 'girl', name || 'Trainer');

  // A short, story-led opening: wake up at home, hear from Mom, meet Mimi,
  // then hand control to the player. The starter is deliberately not given here.
  mode = 'intro';
  introScene = 'bedroom';
  introSceneStarted = frame;
  moving = null;
  musicTrack = '';
  await sayAll([
    'A new morning begins in Covo Town.',
    'Mom: Good morning, ' + S.name + '! You have a big day ahead.',
    'Mom: Professor Lotus sent a letter yesterday. She asked you to visit her research lab.',
    'Mom: Mimi is already waiting outside. You should go say hello before you leave.',
    'You picked up the letter from Professor Lotus. It reads: “There is so much left to discover. I hope you are ready to begin.”'
  ]);

  introScene = 'town';
  introSceneStarted = frame;
  musicTrack = '';
  sfx.sceneCue();
  await sayAll([
    'Mimi: ' + S.name + '! Finally! I was starting to think you had forgotten.',
    'Mimi: Professor Lotus said she has something important to show us at the lab.',
    'Mimi: I heard it has something to do with the Pocketmals that live all across Mellora.',
    'Mimi: Come on. Let us find out what she knows!'
  ]);

  S.room = null;
  S.map = 'pocketown';
  musicTrack = '';
  sfx.mapEnter();
  S.x = 9;
  S.y = 12;
  S.dir = 'up';
  moving = null;
  S.flags.worldIntroSeen = true;
  flash = 0.35;
  mode = 'world';
  locationCard = { name: MAPS.pocketown.name, start: frame };
  await sayAll([
    'Mellora is a region where people and Pocketmals have grown together for generations.',
    'Pocketmals make their homes in forests, rivers, mountains and towns. Each species has its own habits and story.',
    'Trainers explore the region, learn about the Pocketmals they meet, and build lasting bonds with their partners.',
    'Professor Lotus is waiting at the research lab. Your first partner will be chosen there, when she is ready to introduce the three Pocketmals she has prepared.'
  ]);
  save();
}
function update() {
  frame++;
  if (starterReveal && !starterReveal.all && frame - starterReveal.start > 150) starterReveal = null;
  const k = pressed;
  pressed = null;
  if (mode === 'opening') {
    if (k === 'a' || k === 'start') {
      sfx.ok();
      finishOpeningSequence();
      return;
    }
    if (frame - openingStartedAt >= 840) finishOpeningSequence();
    return;
  }
  if (ui) {
    if (ui.kind === 'say') {
      const framesPerCharacter = [4, 2, 1][gameSettings.textSpeed];
      const revealTo = Math.min(ui.text.length, Math.floor((frame - ui.started) / framesPerCharacter));
      while (ui.revealed < revealTo) {
        sfx.typeTick(ui.revealed);
        ui.revealed++;
      }
      const promptCycle = Math.floor(frame / 80);
      if (ui.revealed >= ui.text.length && promptCycle > ui.lastPromptCycle) {
        sfx.prompt();
        ui.lastPromptCycle = promptCycle;
      }
    }
    if (k) handleUI(k);
    return;
  }
  if (mode === 'title') {
    const choices = titleChoices();
    if (titleSel >= choices.length) titleSel = 0;
    if (k === 'up' || k === 'down') {
      const dir = k === 'up' ? -1 : 1;
      titleSel = (titleSel + dir + choices.length) % choices.length;
      sfx.menu();
    }
    if (k === 'select') {
      titleSel = (titleSel + 1) % choices.length;
      sfx.menu();
    }
    if (k === 'b') return;
    if (k === 'a' || k === 'start') {
      const choice = choices[titleSel];
      if (!choice) return;
      if (choice.id === 'continue' && load()) mode = 'world';
      else if (choice.id === 'new') startNew().catch(showGameFailure);
      else if (choice.id === 'import') promptImportSave();
      else if (choice.id === 'export') exportSaveFile();
    }
    return;
  }
  if (mode === 'intro') return;
  if (mode === 'menu') {
    if (k) handleMenuKey(k);
    return;
  }
  if (mode !== 'world') return;
  if (k === 'start') return void pauseMenu();
  if (k === 'select') return void openQuickMenu('world');
  if (k === 'run') {
    if (S.flags.runningShoes) S.flags.running = !S.flags.running;
    return;
  }
  if (moving) {
    const stepSpeed = S.flags.bicycle && S.flags.bikeOn ? 0.5 : (S.flags.runningShoes && (S.flags.running || keys.run) ? 0.25 : 0.125);
    moving.t += stepSpeed;
    if (moving.t >= 1) {
      moving = null;
      afterStep().catch(showGameFailure);
    }
    return;
  }
  if (k === 'a') return void interact().catch(showGameFailure);
  if (k === 'b' || k === 'x') return void pauseMenu();
  for (const d of ['up', 'down', 'left', 'right']) {
    if (keys[d] || k === d) {
      const moveAction = tryMove(d);
      if (moveAction && typeof moveAction.catch === 'function') moveAction.catch(showGameFailure);
      break;
    }
  }
}
function render() {
  const showFieldLayers = mode !== 'opening' && mode !== 'title' && mode !== 'select'
    && mode !== 'battle' && !(mode === 'intro') && !S.room;
  groundCanvas.style.visibility = showFieldLayers ? 'visible' : 'hidden';
  // The optional 3D layer was removed; the 2D pixel-art renderer owns the field scene.
  ctx.imageSmoothingEnabled = false;
  if (mode === 'opening') drawOpening();
  else if (mode === 'title' || mode === 'select') drawTitle();
  else if (mode === 'battle' && B) drawBattle();
  else if (mode === 'intro' && (introScene === 'bedroom' || introScene === 'town')) drawIntroRoom();
  else if (mode === 'intro' && S.room) drawRoom();
  else drawWorld();
  if (flash > 0) {
    ctx.fillStyle = `rgba(0,0,0,${flash})`;
    ctx.fillRect(0, 0, W, H);
    flash -= 0.05;
  }
  drawUI();
  drawLowerScreen();
  updateWorldAmbience();
}
// ============================================================
// POCKETMALS FIELD UPDATE: SHINIES, KEY ITEMS, QUICK MENU, SFX
// ============================================================

// The charm improves the standard shiny rate from 1/1,024 to 1/256.
const POCKETMALS_SHINY_ODDS = 1024;
function pocketmalShinyOdds() {
  return S?.bag?.['Shiny Charm'] > 0 ? 256 : POCKETMALS_SHINY_ODDS;
}
let activeMoveTypeForSfx = 'normal';
let shinyRenderContext = false;
const shinySpriteCache = {};
let quickState = null;
let quickReturnMode = 'world';
let bicycleStepCount = 0;

// Additional original, synthesized effects. No external audio samples are used.
function sfxNotes(notes, waveform = 'square', gap = 0.055, volume = 0.024) {
  if (!actx || !gameSettings.soundEffects) return;
  const start = actx.currentTime + 0.012;
  notes.forEach((note, index) => {
    if (Array.isArray(note)) {
      beep(note[0], note[1] ?? 0.075, note[2] || waveform, note[3] ?? volume, start + index * gap);
    } else {
      beep(note, 0.075, waveform, volume, start + index * gap);
    }
  });
}

Object.assign(sfx, {
  // Dedicated Pokémon Center-style recovery fanfare: soft ascending bells,
  // a short answering phrase, then a warm resolved final note.
  centerHeal: () => sfxNotes([
    [523, 0.09, 'triangle', 0.020],
    [659, 0.09, 'triangle', 0.022],
    [784, 0.12, 'sine', 0.024],
    [1047, 0.18, 'sine', 0.026],
    [784, 0.10, 'triangle', 0.020],
    [1047, 0.13, 'triangle', 0.024],
    [1318, 0.24, 'sine', 0.028],
  ], 'triangle', 0.085, 0.02),
  opening: () => sfxNotes([[392, 0.11, 'sine', 0.016], [587, 0.13, 'triangle', 0.018], [784, 0.19, 'sine', 0.016]], 'triangle', 0.085, 0.016),
  openingStep: () => sfxNotes([[659, 0.055, 'triangle', 0.012], [880, 0.075, 'sine', 0.012]], 'triangle', 0.045, 0.012),
  ok: () => sfxNotes([880, 1175], 'square', 0.045, 0.018),
  menu: () => sfxNotes([740, 988], 'triangle', 0.04, 0.018),
  release: () => sfxNotes([[392, 0.07, 'sine', 0.025], [784, 0.09, 'triangle', 0.03], [1175, 0.12, 'sine', 0.025]], 'triangle', 0.045, 0.02),
  bump: () => sfxNotes([[220, 0.045, 'sine', 0.006]], 'sine', 0.04, 0.006),
  pickup: () => sfxNotes([659, 784, 988], 'triangle', 0.065, 0.026),
  itemGet: () => sfxNotes([523, 659, 784, 1047, 1318], 'triangle', 0.075, 0.03),
  shiny: () => sfxNotes([784, 988, 1175, 1568, 1760], 'sine', 0.07, 0.031),
  bicycle: () => sfxNotes([[1320, 0.07, 'sine', 0.025], [1760, 0.09, 'sine', 0.018]], 'sine', 0.065, 0.02),
  bikeStep: () => {
    bicycleStepCount++;
    if (bicycleStepCount % 3 === 0) sfxNotes([[880, 0.035, 'triangle', 0.008], [660, 0.035, 'triangle', 0.006]], 'triangle', 0.03, 0.008);
  },
  levelUp: () => sfxNotes([523, 659, 784, 1047, 1318], 'square', 0.07, 0.025),
  typeTick: (index) => {
    if (!actx || !gameSettings.soundEffects || index % 3 !== 0) return;
    const when = actx.currentTime;
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(560 + (index % 5) * 24, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(0.0025, when + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.018);
    osc.connect(gain).connect(actx.destination);
    osc.start(when);
    osc.stop(when + 0.02);
  },
  prompt: () => {
    if (!actx || !gameSettings.soundEffects) return;
    const when = actx.currentTime;
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, when);
    osc.frequency.exponentialRampToValueAtTime(350, when + 0.075);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(0.01, when + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.1);
    osc.connect(gain).connect(actx.destination);
    osc.start(when);
    osc.stop(when + 0.11);
  },
  footstep: (map, tile, onBike = false) => {
    if (!actx || !gameSettings.soundEffects) return;
    townStepCount++;
    if (townStepCount % 2 !== 0) return;
    const root = onBike ? 260 : tile === '#' ? 138 : tile === 'G' ? 188 : 162;
    beep(root, 0.027, onBike ? 'sine' : 'triangle', onBike ? 0.006 : 0.0045);
  },
  doorOpen: () => sfxNotes([[330, 0.045, 'triangle', 0.009], [494, 0.06, 'sine', 0.008]], 'triangle', 0.04, 0.008),
  doorClose: () => sfxNotes([[494, 0.04, 'triangle', 0.007], [330, 0.05, 'sine', 0.006]], 'triangle', 0.04, 0.006),
  shopBell: () => sfxNotes([[1175, 0.08, 'sine', 0.009], [1568, 0.12, 'sine', 0.008]], 'sine', 0.07, 0.008),
  cityProp: (kind) => {
    if (kind === 'fountain') return sfxNotes([[880, 0.055, 'sine', 0.004], [1175, 0.07, 'sine', 0.004], [988, 0.09, 'triangle', 0.003]], 'sine', 0.06, 0.004);
    if (kind === 'notice') return sfxNotes([[660, 0.04, 'triangle', 0.006], [784, 0.05, 'triangle', 0.005]], 'triangle', 0.045, 0.005);
    return sfxNotes([[523, 0.045, 'sine', 0.005], [659, 0.055, 'sine', 0.005]], 'sine', 0.045, 0.005);
  },
  birdChirp: () => {
    if (!actx || !gameSettings.soundEffects) return;
    const start = actx.currentTime + 0.015;
    [[1760, 0, 0.075], [2093, 0.095, 0.06], [1568, 0.22, 0.09]].forEach(([frequency, offset, duration]) => {
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      const when = start + offset;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, when);
      osc.frequency.exponentialRampToValueAtTime(frequency * 1.18, when + duration * 0.45);
      osc.frequency.exponentialRampToValueAtTime(frequency * 0.94, when + duration);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(0.0048, when + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      osc.connect(gain).connect(actx.destination);
      osc.start(when);
      osc.stop(when + duration + 0.01);
    });
  },
  fountainDrip: () => {
    if (!actx || !gameSettings.soundEffects) return;
    const when = actx.currentTime + 0.015;
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, when);
    osc.frequency.exponentialRampToValueAtTime(390, when + 0.11);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(0.004, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
    osc.connect(gain).connect(actx.destination);
    osc.start(when);
    osc.stop(when + 0.13);
  },
  leafRustle: () => sfxNotes([[392, 0.12, 'sine', 0.003], [494, 0.14, 'triangle', 0.0025]], 'sine', 0.1, 0.003),
  hit: () => {
    const roots = {
      normal: 440, fire: 330, water: 520, grass: 740, electric: 1245, ice: 987, fighting: 392,
      poison: 587, ground: 220, flying: 880, psychic: 1046, bug: 784, rock: 196, ghost: 659,
      dragon: 523, steel: 294, dark: 349, fairy: 1175,
    };
    const root = roots[activeMoveTypeForSfx] || 440;
    beep(root, 0.075, activeMoveTypeForSfx === 'rock' || activeMoveTypeForSfx === 'ground' ? 'triangle' : 'square', 0.025);
    beep(root * 0.72, 0.095, 'triangle', 0.018, actx ? actx.currentTime + 0.035 : undefined);
    if (actx && gameSettings.soundEffects) {
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(root * 1.7, actx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(65, root * 0.42), actx.currentTime + 0.09);
      gain.gain.setValueAtTime(0.013, actx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.1);
      osc.connect(gain).connect(actx.destination);
      osc.start();
      osc.stop(actx.currentTime + 0.11);
    }
  },
});
let townStepCount = 0;
let ambientArea = '';
let nextAmbientCue = 0;
function updateWorldAmbience() {
  if (!actx || !gameSettings.soundEffects || mode !== 'world' || ui || !S || S.room) {
    ambientArea = '';
    return;
  }
  const area = ['pocketown', 'sunmeadow', 'whisperwood'].includes(S.map) ? S.map : '';
  if (!area) { ambientArea = ''; return; }
  const now = actx.currentTime;
  if (ambientArea !== area) {
    ambientArea = area;
    nextAmbientCue = now + 2.8;
    return;
  }
  if (now < nextAmbientCue) return;
  nextAmbientCue = now + (area === 'sunmeadow' ? 11 : 15) + Math.random() * 6;
  if (area === 'pocketown') {
    sfx.birdChirp();
  } else if (area === 'sunmeadow') {
    if (Math.random() < 0.62) sfx.fountainDrip();
    else sfx.birdChirp();
  } else {
    if (Math.random() < 0.56) sfx.leafRustle();
    else sfx.birdChirp();
  }
}

// Add a bright alternate palette treatment while keeping each creature's own markings.
const malSpriteOriginal = malSprite;
malSprite = function(name, pose = 0, view = 'front', shiny = false) {
  const shouldShine = !!shiny || shinyRenderContext;
  if (!shouldShine) return malSpriteOriginal(name, pose, view);
  const key = `${name}:${pose}:${view}:shiny`;
  if (shinySpriteCache[key]) return shinySpriteCache[key];
  const normal = malSpriteOriginal(name, pose, view);
  const canvas = document.createElement('canvas');
  canvas.width = normal.width;
  canvas.height = normal.height;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  // Palette-shift the completed hand-drawn sprite: each species keeps its silhouette and detail.
  const filters = {
    normal: 'hue-rotate(75deg) saturate(1.35) brightness(1.12)',
    fire: 'hue-rotate(175deg) saturate(1.35) brightness(1.10)',
    water: 'hue-rotate(-42deg) saturate(1.55) brightness(1.08)',
    grass: 'hue-rotate(92deg) saturate(1.45) brightness(1.08)',
    electric: 'hue-rotate(115deg) saturate(1.35) brightness(1.10)',
    ice: 'hue-rotate(-70deg) saturate(1.4) brightness(1.08)',
    fighting: 'hue-rotate(155deg) saturate(1.3) brightness(1.08)',
    poison: 'hue-rotate(250deg) saturate(1.45) brightness(1.08)',
    ground: 'hue-rotate(35deg) saturate(1.2) brightness(1.08)',
    flying: 'hue-rotate(115deg) saturate(1.3) brightness(1.12)',
    psychic: 'hue-rotate(145deg) saturate(1.35) brightness(1.10)',
    bug: 'hue-rotate(65deg) saturate(1.3) brightness(1.1)',
    rock: 'hue-rotate(70deg) saturate(1.2) brightness(1.12)',
    ghost: 'hue-rotate(205deg) saturate(1.25) brightness(1.08)',
    dragon: 'hue-rotate(215deg) saturate(1.35) brightness(1.08)',
    steel: 'hue-rotate(45deg) saturate(0.7) brightness(1.15)',
    dark: 'hue-rotate(280deg) saturate(0.9) brightness(1.05)',
    fairy: 'hue-rotate(315deg) saturate(1.4) brightness(1.12)',
  };
  g.filter = filters[MALS[name]?.type] || 'hue-rotate(70deg) saturate(1.35) brightness(1.10)';
  g.drawImage(normal, 0, 0);
  g.filter = 'none';
  shinySpriteCache[key] = canvas;
  return canvas;
};

// Shiny Pocketmals use a palette change only; no sparkle overlay.

// Preserve shiny data on newly created Pocketmals and safely migrate older saves.
const makeMalOriginal = makeMal;
makeMal = function(name, lv, personality = null, shiny = false) {
  // The third argument has always been personality data. Keep it intact;
  // shiny is an explicit fourth argument so personality objects never make
  // every starter or scripted Pocketmal accidentally shiny.
  const mal = makeMalOriginal(name, lv, personality);
  mal.shiny = !!shiny;
  ensureMovePP(mal);
  return mal;
};

const loadOriginal = load;
load = function() {
  const ok = loadOriginal();
  if (!ok || !S) return ok;
  S.flags = S.flags || {};
  S.bag = S.bag || {};
  S.wishbits = Array.isArray(S.wishbits) ? S.wishbits : [];
  S.shinyCaught = S.shinyCaught && typeof S.shinyCaught === 'object' ? S.shinyCaught : {};
  S.flags.bikeOn = !!S.flags.bikeOn;
  S.flags.expShareOn = !!S.flags.expShareOn;
  S.flags.bicycle = !!S.flags.bicycle;
  S.flags.expShare = !!S.flags.expShare;
  for (const mal of [...(S.party || []), ...(S.box || [])].filter((entry) => entry && typeof entry === 'object')) {
    mal.shiny = !!mal.shiny;
    if (mal.shiny) S.shinyCaught[mal.name] = true;
  }
  // Repair a save interrupted during the older Wispurr nickname step.
  const hasWispurr = [...(S.party || []), ...(S.box || [])].some((mal) => mal && mal.name === 'Wispurr');
  if (hasWispurr || S.caught.Wispurr) S.flags.wispurr = true;
  else if (S.flags.wispurr) S.flags.wispurr = false;
  return ok;
};

// A caught shiny is permanently recorded in the player's field research.
const addMalOriginal = addMal;
addMal = async function(mal, options = {}) {
  mal.shiny = !!mal.shiny;
  S.seen[mal.name] = true;
  S.caught[mal.name] = true;
  S.shinyCaught = S.shinyCaught || {};
  if (mal.shiny) {
    S.shinyCaught[mal.name] = true;
    sfx.shiny();
    await say(`A rare shiny ${mal.name}! Its colours shimmer in the light!`);
  }
  if (options.askNickname === false) {
    if (S.party.length < 6) S.party.push(mal);
    else S.box.push(mal);
    playMalCry(mal.name, 'caught');
    save();
    return;
  }
  await addMalOriginal(mal);
  save();
};

// Collecting a Wishbit now saves immediately, so the three-piece quest cannot vanish on refresh.
const interactTileOriginal = interactTile;
interactTile = async function(tile, x, y) {
  if (tile === 'D' && S.map === 'pocketown' && x === 4 && y === 3 && S.badges?.includes('Meadow Badge') && !S.flags.bicycle) {
    healAll();
    S.flags.bicycle = true;
    S.flags.bikeOn = false;
    save();
    sfx.itemGet();
    await sayAll([
      'Mom: You have earned your first Gym Badge! I am so proud of you.',
      'Mom: You have been travelling all over Mellora. Take this Bicycle to make the longer routes easier.',
      'You received the BICYCLE! Open BAG > KEY ITEMS or press Y for your quick menu.'
    ]);
    return;
  }
  if (tile === 'B') {
    const wishbitKey = S.map + x + y;
    const alreadyFound = S.wishbits.includes(wishbitKey);
    const result = await interactTileOriginal(tile, x, y);
    if (!alreadyFound) {
      save();
      sfx.pickup();
    }
    return result;
  }
  return interactTileOriginal(tile, x, y);
};

// Gift sequence is shown BEFORE the Pocketmal is added. Wispurr keeps its species name,
// avoiding the old nickname-form interruption that could leave the professor interaction stuck.
const pipOriginal = pip;
pip = async function() {
  if (canClaimWishbitGift()) return claimWishbitGift();

  const caughtCount = Object.keys(S.caught || {}).length;
  if (S.flags.starter && caughtCount >= 3 && !S.flags.expShare) {
    S.flags.expShare = true;
    S.flags.expShareOn = true;
    save();
    sfx.itemGet();
    return sayAll([
      'Professor Lotus: Your field research is coming along nicely. You have recorded three different Pocketmals!',
      'Take this EXP Share. It lets Pocketmals elsewhere in your party gain experience after battles.',
      'The EXP Share is now active. Press Y to open your quick menu and switch it on or off.'
    ]);
  }
  return pipOriginal();
};

// Dynamic key-item pocket. Bicycle and EXP Share are permanent registered key items.
const menuBagItemsOriginal = menuBagItems;
menuBagItems = function() {
  const normalItems = Object.keys(S.bag || {}).filter((name) => S.bag[name] > 0);
  if (menuState.category === 0) return normalItems.filter((name) => ['Potion', 'Super Potion', 'Berry', 'Revive', 'Repel'].includes(name));
  if (menuState.category === 1) return normalItems.filter((name) => name.includes('Malball'));
  if (menuState.category === 2) {
    return [
      ...(S.flags.maldex ? ['Maldex'] : []),
      ...(S.flags.runningShoes ? ['Running Shoes'] : []),
      ...(S.flags.bicycle ? ['Bicycle'] : []),
      ...(S.flags.expShare ? ['EXP Share'] : []),
      ...(S.bag['Shiny Charm'] > 0 ? ['Shiny Charm'] : []),
    ];
  }
  return normalItems.filter((name) => !['Potion', 'Super Potion', 'Berry', 'Revive', 'Repel'].includes(name) && !name.includes('Malball'));
};

const useMenuBagItemOriginal = useMenuBagItem;
useMenuBagItem = function(name) {
  if (name === 'Bicycle') {
    if (!S.flags.bicycle) return;
    S.flags.bikeOn = !S.flags.bikeOn;
    sfx.bicycle();
    save();
    return;
  }
  if (name === 'EXP Share') {
    if (!S.flags.expShare) return;
    S.flags.expShareOn = !S.flags.expShareOn;
    sfx.menu();
    save();
    return;
  }
  if (name === 'Running Shoes') {
    S.flags.running = !S.flags.running;
    sfx.menu();
    save();
    return;
  }
  if (name === 'Repel') {
    if ((S.bag.Repel || 0) < 1) return;
    S.bag.Repel--;
    S.flags.repelSteps = 100;
    sfx.menu();
    save();
    return;
  }
  if (name === 'Revive') {
    const fainted = S.party.find((member) => member.cur <= 0);
    if (!fainted || (S.bag.Revive || 0) < 1) return;
    fainted.cur = Math.max(1, Math.floor(fainted.maxhp / 2));
    S.bag.Revive--;
    sfx.heal();
    save();
    return;
  }
  return useMenuBagItemOriginal(name);
};

// EXP Share awards half of the active Pocketmal's battle XP to each other party member.
async function gainXpCore(mal, xp) {
  if (!mal || xp <= 0) return;
  mal.xp = (mal.xp || 0) + xp;
  await say(`${malName(mal)} gained ${xp} XP!`);
  while (mal.xp >= xpNeed(mal.lv)) {
    mal.xp -= xpNeed(mal.lv);
    mal.lv++;
    const oldMax = mal.maxhp;
    calc(mal);
    mal.cur = Math.min(mal.maxhp, mal.cur + mal.maxhp - oldMax);
    sfx.levelUp();
    await say(`${malName(mal)} grew to level ${mal.lv}!`);
    const learn = MALS[mal.name].moves[Math.floor(mal.lv / 4)];
    if (learn && !mal.moves.includes(learn)) {
      if (mal.moves.length < 4) {
        mal.moves.push(learn);
        ensureMovePP(mal);
        await say(`${malName(mal)} learned ${learn}!`);
      } else {
        await say(`${malName(mal)} wants to learn ${learn}, but it already knows four moves.`);
        const replaceIndex = await choose([...mal.moves.map((move) => `Forget ${move}`), 'Keep current moves'], 'Choose a move to replace');
        if (replaceIndex >= 0 && replaceIndex < 4) {
          const forgotten = mal.moves[replaceIndex];
          mal.moves[replaceIndex] = learn;
          ensureMovePP(mal);
          delete mal.pp[forgotten];
          mal.pp[learn] = maxMovePP(learn);
          await say(`${malName(mal)} forgot ${forgotten} and learned ${learn}!`);
        } else {
          await say(`${malName(mal)} did not learn ${learn}.`);
        }
      }
    }
    const evolution = EVOLUTIONS[mal.name];
    if (evolution?.to && mal.lv >= evolution.level) await evolveMal(mal, evolution.to);
  }
}
gainXp = async function(mal, xp) {
  await gainXpCore(mal, xp);
  if (S.flags.expShare && S.flags.expShareOn) {
    const recipients = (S.party || []).filter((member) => member !== mal && member.cur > 0);
    for (const recipient of recipients) {
      await gainXpCore(recipient, Math.max(1, Math.floor(xp * 0.5)));
    }
  }
  save();
};

// Wild encounters alone roll the shiny check; trainer rosters remain authored and predictable.
const afterStepOriginal = afterStep;
afterStep = async function() {
  if (S.room) return;
  for (const npc of (NPCS[S.map] || [])) {
    if (npc.trainer && !S.beaten[S.map + npc.x + npc.y] && Math.abs(npc.x - S.x) + Math.abs(npc.y - S.y) === 1) {
      return talk(npc);
    }
  }
  const map = MAPS[S.map];
  const repelActive = Number(S.flags.repelSteps || 0) > 0;
  if (repelActive) S.flags.repelSteps = Math.max(0, Number(S.flags.repelSteps) - 1);
  if (!repelActive && tileAt(S.x, S.y) === 'G' && S.party.length && Math.random() < 0.12) {
    const name = map.grass[Math.floor(Math.random() * map.grass.length)];
    const level = map.lv[0] + Math.floor(Math.random() * (map.lv[1] - map.lv[0] + 1));
    const shiny = Math.random() < 1 / pocketmalShinyOdds();
    sfx.encounter();
    await battle([makeMal(name, level, null, shiny)], null);
    save();
    return;
  }
  save();
};

// Shiny encounter announcement and sound before the normal battle intro.
const battleOriginal = battle;
battle = async function(foes, trainer) {
  if (!trainer && foes?.some((mal) => mal.shiny)) {
    flash = 0.7;
    sfx.shiny();
    await say('A rare shiny Pocketmal appeared! Its colours are different from the others!');
  }
  return battleOriginal(foes, trainer);
};

// Type-specific attack timbres are layered over the existing attack animation.
const attackOriginal = attack;
attack = async function(attacker, defender, move, mine) {
  const previousType = activeMoveTypeForSfx;
  activeMoveTypeForSfx = MOVES[move]?.[0] || 'normal';
  try {
    return await attackOriginal(attacker, defender, move, mine);
  } finally {
    activeMoveTypeForSfx = previousType;
  }
};

// Tiny bump effect for blocked movement, without changing the collision rules.
const tryMoveOriginal = tryMove;
tryMove = function(direction) {
  const beforeMap = S?.map;
  const beforeX = S?.x;
  const beforeY = S?.y;
  const beforeRoom = !!S?.room;
  const delta = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[direction];
  const targetX = delta ? beforeX + delta[0] : beforeX;
  const targetY = delta ? beforeY + delta[1] : beforeY;
  const targetTile = S && !beforeRoom && delta ? tileAt(targetX, targetY) : null;
  const isBlocked = !!(targetTile && SOLID.includes(targetTile) && !'DBRE'.includes(targetTile)) || !!(S && !beforeRoom && npcAt(targetX, targetY));
  const result = tryMoveOriginal(direction);
  if (isBlocked && S && S.map === beforeMap && S.x === beforeX && S.y === beforeY && !!S.room === beforeRoom && !moving) sfx.bump();
  return result;
};

// Y-button quick pocket, inspired by the registered-item shortcut on handheld RPGs.
function quickMenuItems() {
  const items = [];
  if (S.flags.bicycle) items.push({ id: 'bicycle', label: `BICYCLE  ${S.flags.bikeOn ? 'ON' : 'OFF'}`, hint: 'Toggle faster cycling' });
  if (S.flags.runningShoes) items.push({ id: 'shoes', label: `RUNNING SHOES  ${S.flags.running ? 'ON' : 'OFF'}`, hint: 'Toggle your running pace' });
  if (S.flags.expShare) items.push({ id: 'exp', label: `EXP SHARE  ${S.flags.expShareOn ? 'ON' : 'OFF'}`, hint: 'Share battle experience' });
  if (S.flags.maldex) items.push({ id: 'dex', label: 'MALDEX', hint: 'Open the paper field journal' });
  if (S.bag?.Potion > 0 || S.bag?.['Super Potion'] > 0) items.push({ id: 'potion', label: 'QUICK HEAL', hint: 'Heal your first injured partner' });
  if (S.bag?.Repel > 0) items.push({ id: 'repel', label: `REPEL  x${S.bag.Repel}`, hint: 'Avoid wild encounters for 100 steps' });
  return items;
}
function openQuickMenu(returnMode = 'world') {
  if (!S) return;
  quickReturnMode = returnMode;
  quickState = { selection: 0 };
  mode = 'quick';
  sfx.menu();
}
function closeQuickMenu() {
  quickState = null;
  mode = quickReturnMode;
  sfx.menu();
}
function activateQuickItem(item) {
  if (!item) return;
  if (item.id === 'bicycle') {
    S.flags.bikeOn = !S.flags.bikeOn;
    sfx.bicycle();
    save();
  } else if (item.id === 'shoes') {
    S.flags.running = !S.flags.running;
    sfx.menu();
    save();
  } else if (item.id === 'exp') {
    S.flags.expShareOn = !S.flags.expShareOn;
    sfx.menu();
    save();
  } else if (item.id === 'dex') {
    quickState = null;
    menuState = { page: 'dex', selection: 0, category: 0, dexView: false };
    mode = 'menu';
    sfx.menu();
  } else if (item.id === 'repel') {
    if (S.bag.Repel > 0) {
      S.bag.Repel--;
      S.flags.repelSteps = 100;
      sfx.menu();
      save();
    }
  } else if (item.id === 'potion') {
    const target = S.party.find((mal) => mal.cur > 0 && mal.cur < mal.maxhp);
    if (!target) {
      sfx.bump();
    } else {
      const itemName = S.bag['Super Potion'] > 0 ? 'Super Potion' : 'Potion';
      const amount = itemName === 'Super Potion' ? 60 : 25;
      target.cur = Math.min(target.maxhp, target.cur + amount);
      S.bag[itemName]--;
      sfx.heal();
      save();
    }
  }
}
function handleQuickKey(key) {
  const items = quickMenuItems();
  if (key === 'b' || key === 'y') return closeQuickMenu();
  if (!items.length) return closeQuickMenu();
  if (key === 'left' || key === 'up') quickState.selection = (quickState.selection + items.length - 1) % items.length;
  if (key === 'right' || key === 'down') quickState.selection = (quickState.selection + 1) % items.length;
  if (key === 'a') {
    const selected = items[quickState.selection];
    activateQuickItem(selected);
    if (mode === 'quick' && selected?.id !== 'dex') closeQuickMenu();
  }
}
function drawQuickMenu(g) {
  const items = quickMenuItems();
  g.fillStyle = '#10213a';
  g.fillRect(0, 0, 320, 240);
  g.fillStyle = '#243d58';
  g.fillRect(5, 5, 310, 230);
  g.fillStyle = '#d9e8df';
  g.fillRect(10, 10, 300, 220);
  g.fillStyle = '#294b61';
  g.fillRect(10, 10, 300, 27);
  g.fillStyle = '#fff0bd';
  g.font = 'bold 10px "Pokemon DS", Arial, sans-serif';
  g.fillText('Y  /  QUICK POCKET', 19, 27);
  g.fillStyle = '#546e78';
  g.font = '7px "Pokemon DS", Arial, sans-serif';
  g.fillText('REGISTERED FIELD ITEMS', 19, 49);
  if (!items.length) {
    g.fillStyle = '#30485a';
    g.font = 'bold 9px "Pokemon DS", Arial, sans-serif';
    g.fillText('No quick items yet.', 27, 91);
    g.font = '7px "Pokemon DS", Arial, sans-serif';
    g.fillText('Earn key items during your journey.', 27, 108);
  }
  items.forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = 17 + col * 145;
    const y = 60 + row * 62;
    const selected = index === quickState.selection;
    g.fillStyle = selected ? '#31566e' : '#d9e5dc';
    g.fillRect(x, y, 137, 54);
    g.strokeStyle = selected ? '#d7aa54' : '#81978d';
    g.lineWidth = selected ? 3 : 1;
    g.strokeRect(x + 0.5, y + 0.5, 136, 53);
    g.lineWidth = 1;
    g.fillStyle = selected ? '#fff2c8' : '#294657';
    g.font = 'bold 8px "Pokemon DS", Arial, sans-serif';
    g.fillText(item.label.slice(0, 20), x + 7, y + 20);
    g.fillStyle = selected ? '#d5e4e0' : '#627879';
    g.font = '6px "Pokemon DS", Arial, sans-serif';
    g.fillText(item.hint.slice(0, 25), x + 7, y + 36);
  });
  g.fillStyle = '#4c6670';
  g.font = '7px "Pokemon DS", Arial, sans-serif';
  g.fillText('ARROWS SELECT   Z USE   X / Y BACK', 19, 218);
}

// Preserve the existing lower screen outside the quick-menu state.
const drawLowerScreenBeforeQuick = drawLowerScreen;
drawLowerScreen = function() {
  if (mode === 'quick' && quickState) {
    drawQuickMenu(lowerCtx);
    return;
  }
  drawLowerScreenBeforeQuick();
};

// In the Maldex, Y still plays the selected creature's cry. Elsewhere it opens Quick Pocket.
const handleMenuKeyOriginal = handleMenuKey;
handleMenuKey = function(key) {
  if (key === 'y' && menuState?.page === 'dex' && S.flags.maldex) {
    const speciesName = MAL_LIST[menuState.selection];
    if (S.seen[speciesName]) playMalCry(speciesName, 'preview');
    return;
  }
  if (key === 'y') return openQuickMenu('menu');
  return handleMenuKeyOriginal(key);
};

// Wrap update so Y opens a compact panel, while Shift still toggles running shoes.
const updateBeforeQuick = update;
update = function() {
  if (mode === 'quick') {
    frame++;
    const key = pressed;
    pressed = null;
    if (key) handleQuickKey(key);
    return;
  }
  if (!ui && mode === 'world' && pressed === 'y') {
    frame++;
    pressed = null;
    return openQuickMenu('world');
  }
  return updateBeforeQuick();
};

// ============================================================
// CLASSIC CREATURE MANAGEMENT: SELECTION BOB, SUMMARY, PARTY ORDER
// ============================================================

// The original game panels remain in place; this layer adds the familiar
// floating party cursor and makes the selected creature visibly rise/fall.
const drawGameMenuBeforeClassic = drawGameMenu;
drawGameMenu = function(g) {
  drawGameMenuBeforeClassic(g);

  if (menuState?.page === 'party' && S.party[menuState.selection]) {
    const index = menuState.selection;
    const mal = S.party[index];
    const y = 40 + index * 22;
    const bob = Math.sin(frame * 0.17) * 2.2;
    g.fillStyle = '#101e31';
    g.fillRect(15, y + 1, 22, 20);
    g.drawImage(malSprite(mal.name, Math.floor(frame / 6) % 8, 'front', !!mal.shiny), 16, y + 1 + bob, 20, 20);
    g.fillStyle = '#fff0a6';
    g.font = 'bold 11px "Pokemon DS", Arial, sans-serif';
    g.fillText('▶', 2, y + 14 + bob);
  }

  if (menuState?.page === 'box' && S.box[menuState.selection]) {
    const index = menuState.selection;
    const mal = S.box[index];
    const first = Math.floor(index / 12) * 12;
    const offset = index - first;
    const col = offset % 3, row = Math.floor(offset / 3);
    const x = 16 + col * 98, y = 43 + row * 39;
    const bob = Math.sin(frame * 0.17) * 2.2;
    g.fillStyle = '#0f1e31';
    g.fillRect(x + 3, y + 4, 27, 27);
    g.drawImage(malSprite(mal.name, Math.floor(frame / 6 + index) % 8, 'front', !!mal.shiny), x + 4, y + 4 + bob, 25, 25);
    g.fillStyle = '#fff0a6';
    g.font = 'bold 10px "Pokemon DS", Arial, sans-serif';
    g.fillText('▶', x - 5, y + 21 + bob);
  }

  if (menuState?.page === 'boxSwap') {
    drawPartySwapScreen(g, 'CHOOSE A PARTY MEMBER TO SWAP');
  }
  if (menuState?.page === 'summary') drawPocketmalSummary(g);
  if (menuState?.partyAction) drawActionPopup(g, 'PARTNER ACTIONS', ['SUMMARY', 'MAKE LEAD', 'SWITCH POSITION', 'SEND TO MALBOX', 'CANCEL'], menuState.actionSelection || 0);
  if (menuState?.boxAction) {
    const full = S.party.length >= 6;
    drawActionPopup(g, 'STORED POCKETMAL', ['SUMMARY', full ? 'SWAP WITH PARTY' : 'ADD TO PARTY', 'CANCEL'], menuState.actionSelection || 0);
  }
  if (menuState?.partySwitchFrom !== undefined && menuState.partySwitchFrom !== null) {
    g.fillStyle = '#fff0bd';
    g.font = 'bold 7px "Pokemon DS", Arial, sans-serif';
    g.fillText('CHOOSE THE SLOT TO MOVE THIS PARTNER TO', 18, 232);
  }
};

function drawActionPopup(g, title, options, selected) {
  g.fillStyle = '#081421cc';
  g.fillRect(0, 0, 320, 240);
  menuPanel(g, 59, 61, 202, 126);
  menuLabel(g, title, 75, 80, '#ffe9a5', 9);
  options.forEach((option, index) => {
    const y = 88 + index * 19;
    menuPanel(g, 70, y, 180, 17, index === selected);
    const bob = index === selected ? Math.sin(frame * 0.17) * 1.5 : 0;
    menuLabel(g, `${index === selected ? '▶' : ' '} ${option}`, 78, y + 12 + bob, index === selected ? '#fff2c8' : '#d3e3ee', 8);
  });
  menuLabel(g, 'ARROWS SELECT   Z CONFIRM   X BACK', 65, 202, '#b9d4e4', 7);
}

function drawPartySwapScreen(g, title) {
  g.fillStyle = '#101d31';
  g.fillRect(0, 0, 320, 240);
  menuFrame(g, 'MALBOX  /  PARTY SWAP');
  menuLabel(g, title, 17, 48, '#ffe9a5', 8);
  S.party.forEach((mal, index) => {
    const y = 58 + index * 25;
    const selected = index === menuState.selection;
    menuPanel(g, 15, y, 290, 22, selected);
    const bob = selected ? Math.sin(frame * 0.17) * 2 : 0;
    g.fillStyle = '#101e31';
    g.fillRect(19, y + 1, 22, 20);
    g.drawImage(malSprite(mal.name, Math.floor(frame / 6) % 8, 'front', !!mal.shiny), 20, y + 1 + bob, 20, 20);
    if (selected) {
      menuLabel(g, '▶', 3, y + 14 + bob, '#fff0a6', 10);
    }
    menuLabel(g, `${malName(mal).slice(0, 15)}  Lv${mal.lv}`, 47, y + 14, '#edf6fa', 8);
    menuLabel(g, `${mal.cur}/${mal.maxhp} HP`, 225, y + 14, '#b8d5e3', 7);
  });
  menuLabel(g, 'Z SWAP   X CANCEL', 18, 222, '#9bbbd1', 8);
}

function drawPocketmalSummary(g) {
  const list = menuState.summarySource === 'box' ? S.box : S.party;
  const mal = list[menuState.summaryIndex];
  g.fillStyle = '#101d31';
  g.fillRect(0, 0, 320, 240);
  menuFrame(g, 'POCKETMAL SUMMARY');
  if (!mal) {
    menuLabel(g, 'THIS SLOT IS EMPTY.', 88, 112, '#fff0bd', 10);
    menuLabel(g, 'X BACK', 18, 222, '#9bbbd1', 8);
    return;
  }
  const species = MALS[mal.name];
  menuPanel(g, 14, 41, 108, 132);
  g.fillStyle = TYPE_COLORS[species.type] || '#6d9eae';
  g.beginPath();
  g.arc(68, 91, 34, 0, Math.PI * 2);
  g.fill();
  const bob = Math.sin(frame * 0.13) * 2;
  g.drawImage(malSprite(mal.name, Math.floor(frame / 6) % 8, 'front', !!mal.shiny), 39, 62 + bob, 58, 58);
  drawCryIndicator(g, mal.name, 68, 91 + bob, 56);
  menuLabel(g, mal.shiny ? '★ SHINY' : 'PARTNER', 29, 143, mal.shiny ? '#ffe58b' : '#a8d2e4', 8);
  menuLabel(g, `No. ${String(species.id).padStart(3, '0')}`, 28, 159, '#d5e4f1', 7);
  menuPanel(g, 130, 41, 176, 132);
  menuLabel(g, malName(mal).toUpperCase().slice(0, 19), 140, 58, '#fff0bd', 10);
  menuLabel(g, `${mal.name.toUpperCase()}  /  Lv ${mal.lv}`, 140, 75, '#c6e0ea', 7);
  menuLabel(g, `${species.types.map((type) => type.toUpperCase()).join('/')} TYPE`, 140, 91, '#80dece', 8);
  menuLabel(g, `HP  ${mal.cur} / ${mal.maxhp}`, 140, 108, '#e8f0e4', 8);
  menuLabel(g, `ATK ${mal.atk}   DEF ${mal.def}`, 140, 126, '#e8f0e4', 7);
  menuLabel(g, `SPD ${mal.spd}`, 140, 141, '#e8f0e4', 7);
  menuLabel(g, `ABILITY  ${species.ability.toUpperCase()}`.slice(0, 27), 140, 158, '#e8c98b', 6);
  menuPanel(g, 14, 178, 292, 39);
  menuLabel(g, 'KNOWN MOVES', 22, 191, '#83d8de', 7);
  const moveList = (mal.moves || []).slice(0, 4);
  moveList.forEach((move, i) => {
    const x = 22 + (i % 2) * 140, y = 204 + Math.floor(i / 2) * 11;
    const pp = mal.pp?.[move] ?? maxMovePP(move);
    menuLabel(g, `${move.slice(0, 13)}  ${pp}/${maxMovePP(move)}`, x, y, '#eef5ee', 6);
  });
  menuLabel(g, `XP TO NEXT  ${Math.max(0, xpNeed(mal.lv) - (mal.xp || 0))}`, 18, 231, '#b9d4e4', 6);
  menuLabel(g, 'LEFT/RIGHT   Y CRY   X BACK', 176, 231, '#9bbbd1', 6);
}

const activateMenuSelectionBeforeClassic = activateMenuSelection;
activateMenuSelection = function() {
  if (!menuState) return;

  if (menuState.page === 'party') {
    if (menuState.partySwitchFrom !== undefined && menuState.partySwitchFrom !== null) {
      const from = menuState.partySwitchFrom, to = menuState.selection;
      if (from !== to && S.party[from] && S.party[to]) {
        [S.party[from], S.party[to]] = [S.party[to], S.party[from]];
        save();
        sfx.ok();
      }
      menuState.partySwitchFrom = null;
      return;
    }
    if (!menuState.partyAction) {
      if (!S.party[menuState.selection]) return;
      menuState.partyAction = true;
      menuState.actionSelection = 0;
      sfx.menu();
      return;
    }
    const index = menuState.selection;
    const action = menuState.actionSelection || 0;
    const mal = S.party[index];
    menuState.partyAction = false;
    if (!mal) return;
    if (action === 0) {
      menuState.summarySource = 'party';
      menuState.summaryIndex = index;
      menuState.page = 'summary';
    } else if (action === 1) {
      if (index > 0) {
        S.party.unshift(S.party.splice(index, 1)[0]);
        menuState.selection = 0;
        sfx.ok();
        save();
      } else sfx.bump();
    } else if (action === 2) {
      menuState.partySwitchFrom = index;
      menuState.selection = index;
    } else if (action === 3) {
      if (S.party.length <= 1) {
        say('You need to keep at least one partner in your party.');
      } else {
        S.box.push(S.party.splice(index, 1)[0]);
        menuState.selection = Math.max(0, Math.min(index, S.party.length - 1));
        save();
        sfx.ok();
      }
    }
    return;
  }

  if (menuState.page === 'box') {
    if (!menuState.boxAction) {
      if (!S.box[menuState.selection]) return;
      menuState.boxAction = true;
      menuState.actionSelection = 0;
      sfx.menu();
      return;
    }
    const index = menuState.selection;
    const mal = S.box[index];
    const action = menuState.actionSelection || 0;
    const full = S.party.length >= 6;
    menuState.boxAction = false;
    if (!mal) return;
    if (action === 0) {
      menuState.summarySource = 'box';
      menuState.summaryIndex = index;
      menuState.page = 'summary';
    } else if (action === 1 && !full) {
      S.party.push(S.box.splice(index, 1)[0]);
      menuState.selection = Math.max(0, Math.min(index, S.box.length - 1));
      save();
      sfx.ok();
    } else if (action === 1 && full) {
      menuState.page = 'boxSwap';
      menuState.boxSwapIndex = index;
      menuState.selection = 0;
    }
    return;
  }

  if (menuState.page === 'boxSwap') {
    const boxIndex = menuState.boxSwapIndex;
    const partyIndex = menuState.selection;
    if (S.box[boxIndex] && S.party[partyIndex]) {
      [S.box[boxIndex], S.party[partyIndex]] = [S.party[partyIndex], S.box[boxIndex]];
      menuState.page = 'box';
      menuState.selection = boxIndex;
      menuState.boxSwapIndex = null;
      save();
      sfx.ok();
    }
    return;
  }

  if (menuState.page === 'summary') {
    const list = menuState.summarySource === 'box' ? S.box : S.party;
    const mal = list[menuState.summaryIndex];
    if (mal) playMalCry(mal.name, 'preview');
    return;
  }

  return activateMenuSelectionBeforeClassic();
};

const changeMenuSelectionBeforeClassic = changeMenuSelection;
changeMenuSelection = function(delta) {
  if (!menuState) return;
  const previousSelection = menuState.selection;
  const previousCategory = menuState.category;
  const previousActionSelection = menuState.actionSelection;
  const playMoveSound = () => {
    if (menuState.selection !== previousSelection
      || menuState.category !== previousCategory
      || menuState.actionSelection !== previousActionSelection) sfx.menu();
  };
  if (menuState.page === 'party' && menuState.partyAction) {
    const count = 5;
    const dir = (delta === 'up' || delta === 'left') ? -1 : 1;
    menuState.actionSelection = ((menuState.actionSelection || 0) + dir + count) % count;
    playMoveSound();
    return;
  }
  if (menuState.page === 'box' && menuState.boxAction) {
    const count = 3;
    const dir = (delta === 'up' || delta === 'left') ? -1 : 1;
    menuState.actionSelection = ((menuState.actionSelection || 0) + dir + count) % count;
    playMoveSound();
    return;
  }
  if (menuState.page === 'boxSwap') {
    const count = S.party.length;
    if (!count) return;
    const amount = delta === 'up' || delta === 'down' ? (delta === 'up' ? -1 : 1) : (delta === 'left' ? -1 : 1);
    menuState.selection = (menuState.selection + amount + count) % count;
    playMoveSound();
    return;
  }
  if (menuState.page === 'summary') {
    const list = menuState.summarySource === 'box' ? S.box : S.party;
    if (list.length) {
      const dir = (delta === 'left' || delta === 'up') ? -1 : 1;
      menuState.summaryIndex = (menuState.summaryIndex + dir + list.length) % list.length;
      menuState.selection = menuState.summaryIndex;
      playMoveSound();
    }
    return;
  }
  changeMenuSelectionBeforeClassic(delta);
  playMoveSound();
};

const handleMenuKeyBeforeClassic = handleMenuKey;
handleMenuKey = function(key) {
  if (!menuState) return;
  if (key === 'b' || key === 'x') {
    sfx.menu();
    if (menuState.partyAction) {
      menuState.partyAction = false;
      return;
    }
    if (menuState.boxAction) {
      menuState.boxAction = false;
      return;
    }
    if (menuState.partySwitchFrom !== undefined && menuState.partySwitchFrom !== null) {
      menuState.partySwitchFrom = null;
      return;
    }
    if (menuState.page === 'summary') {
      menuState.page = menuState.summarySource === 'box' ? 'box' : 'party';
      menuState.selection = menuState.summaryIndex;
      return;
    }
    if (menuState.page === 'boxSwap') {
      menuState.page = 'box';
      menuState.selection = menuState.boxSwapIndex || 0;
      menuState.boxSwapIndex = null;
      return;
    }
  }
  if (menuState.page === 'summary' && key === 'y') {
    const list = menuState.summarySource === 'box' ? S.box : S.party;
    const mal = list[menuState.summaryIndex];
    if (mal) playMalCry(mal.name, 'preview');
    return;
  }
  return handleMenuKeyBeforeClassic(key);
};

// A fainted Pocketmal can be restored with Revive from the field bag or in battle.
// The summary and party actions are save-compatible: they only rearrange existing records.

let gameLoopStarted = false;
function showGameFailure(error) {
  const bootStatus = document.getElementById('boot-status');
  if (bootStatus) {
    bootStatus.style.display = 'block';
    bootStatus.textContent = 'game stopped: ' + (error && error.message ? error.message : String(error));
  }
  console.error('Pocketmals stopped after a game-loop error:', error);
}
function loop() {
  try {
    update();
    render();
    const bootStatus = document.getElementById('boot-status');
    if (bootStatus) bootStatus.style.display = 'none';
    updateMusic();
    gameLoopStarted = true;
    requestAnimationFrame(loop);
  } catch (error) {
    showGameFailure(error);
  }
}

// Every fresh launch begins with the cinematic, then returns to the title screen.
// This is intentionally not stored in the save, so it plays again on every visit.
playOpening('title');
loop();
