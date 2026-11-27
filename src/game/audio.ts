import { computeMonsterAudioGain } from './rules';
import { GameSettings, MonsterId, RandomEventType } from './types';

class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private eventMusicGain: GainNode | null = null;
  private monsterGain: GainNode | null = null;
  private envGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicTimer: number | null = null;
  private currentEvent: RandomEventType = 'NONE';
  private settings: GameSettings | null = null;
  private musicStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.eventMusicGain = this.ctx.createGain();
      this.monsterGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.eventMusicGain.connect(this.masterGain);
      this.monsterGain.connect(this.masterGain);
      this.envGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Shared 2-second white noise buffer
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      if (this.settings) {
        this.applySettings(this.settings);
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public applySettings(settings: GameSettings): void {
    this.settings = settings;
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.eventMusicGain || !this.monsterGain || !this.envGain) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(settings.masterVolume, now, 0.05);
    this.musicGain.gain.setTargetAtTime(settings.musicVolume * 0.35, now, 0.05);
    this.eventMusicGain.gain.setTargetAtTime(settings.eventMusicVolume * 0.4, now, 0.05);
    this.monsterGain.gain.setTargetAtTime(settings.monsterVolume, now, 0.05);
    this.envGain.gain.setTargetAtTime(settings.environmentVolume * 0.65, now, 0.05);
  }

  public startMusic(event: RandomEventType): void {
    this.currentEvent = event;
    this.stopMusic();
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.musicStep = 0;
    const playStep = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const step = this.musicStep++;

      if (this.currentEvent === 'NONE') {
        // Dark Mansion Ambient: deep low drone + sparse lonely piano notes
        if (step % 4 === 0 && this.musicGain) {
          this.playTone(55, 2.8, 'sine', 0.14, this.musicGain, 0);
          this.playTone(82.41, 2.6, 'triangle', 0.06, this.musicGain, 0);
        }
        const notes = [220, 261.63, 246.94, 196, 174.61, 164.81];
        if (step % 2 === 0 && this.musicGain) {
          const freq = notes[(step / 2) % notes.length];
          this.playTone(freq, 1.4, 'sine', 0.07, this.musicGain, (Math.random() - 0.5) * 0.4);
        }
      } else if (this.currentEvent === 'HALLOWEEN') {
        // Spooky Halloween organ / theremin diminished progression
        const scale = [220, 233.08, 277.18, 293.66, 329.63, 349.23, 415.3];
        const idx = [0, 2, 1, 4, 3, 6, 4, 0][step % 8];
        if (this.eventMusicGain) {
          this.playTone(scale[idx], 0.9, 'sawtooth', 0.055, this.eventMusicGain, 0, 700);
          if (step % 4 === 0) {
            this.playTone(110, 1.8, 'triangle', 0.11, this.eventMusicGain, 0);
          }
        }
      } else if (this.currentEvent === 'CHRISTMAS') {
        // Festive celesta carol with unsettling minor-second detune
        const carol = [392, 329.63, 392, 523.25, 493.88, 392, 349.23, 311.13];
        const freq = carol[step % carol.length];
        if (this.eventMusicGain) {
          this.playTone(freq, 0.75, 'sine', 0.08, this.eventMusicGain, -0.2);
          this.playTone(freq * 1.008, 0.75, 'triangle', 0.04, this.eventMusicGain, 0.25);
        }
      } else if (this.currentEvent === 'EASTER') {
        // Gentle cheerful springtime music box with mysterious minor bass undertone
        const spring = [523.25, 659.25, 587.33, 783.99, 659.25, 523.25, 493.88, 440];
        const freq = spring[step % spring.length];
        if (this.eventMusicGain) {
          this.playTone(freq, 0.6, 'sine', 0.07, this.eventMusicGain, 0.15);
          if (step % 4 === 0) {
            this.playTone(130.81, 1.6, 'sine', 0.08, this.eventMusicGain, -0.2);
          }
        }
      }
      void t;
    };

    playStep();
    this.musicTimer = window.setInterval(playStep, 850);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    dest: AudioNode,
    pan = 0,
    lowpassHz?: number
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);

    if (lowpassHz) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpassHz;
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(panner);
    panner.connect(dest);

    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  public playSfx(
    kind:
      | 'footstep'
      | 'sneak_step'
      | 'door'
      | 'lantern'
      | 'clean'
      | 'knock'
      | 'clock_tick'
      | 'chest'
      | 'salt'
      | 'summon'
      | 'jumpscare'
      | 'victory'
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.envGain) return;
    const now = ctx.currentTime;
    const dest = this.envGain;

    switch (kind) {
      case 'footstep':
        this.playTone(70 + Math.random() * 18, 0.11, 'triangle', 0.18, dest);
        break;
      case 'sneak_step':
        this.playTone(55 + Math.random() * 10, 0.07, 'sine', 0.05, dest);
        break;
      case 'door': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(88, now + 0.42);
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 420;
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(f);
        f.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + 0.46);
        break;
      }
      case 'lantern':
        this.playTone(980, 0.06, 'square', 0.11, dest);
        break;
      case 'clean':
        this.playNoiseBurst(0.22, 1600, 0.12, 0, dest);
        break;
      case 'knock':
        this.playTone(105, 0.12, 'triangle', 0.35, dest);
        setTimeout(() => this.playTone(102, 0.12, 'triangle', 0.32, dest), 220);
        setTimeout(() => this.playTone(98, 0.14, 'triangle', 0.35, dest), 440);
        break;
      case 'clock_tick':
        this.playTone(620, 0.04, 'square', 0.05, dest);
        break;
      case 'chest':
        this.playTone(392, 0.25, 'sine', 0.15, dest);
        setTimeout(() => this.playTone(523.25, 0.4, 'sine', 0.15, dest), 140);
        break;
      case 'salt':
        this.playNoiseBurst(0.14, 3400, 0.12, 0, dest);
        break;
      case 'summon':
        this.playTone(58, 2.2, 'sawtooth', 0.24, dest, 0, 260);
        this.playTone(116, 1.8, 'sine', 0.16, dest, 0);
        break;
      case 'jumpscare':
        this.playTone(92, 0.85, 'sawtooth', 0.45, dest, 0, 1200);
        this.playTone(311, 0.7, 'square', 0.28, dest, 0, 1600);
        this.playNoiseBurst(0.6, 1800, 0.35, 0, dest);
        break;
      case 'victory':
        this.playTone(261.63, 0.5, 'sine', 0.2, dest);
        setTimeout(() => this.playTone(329.63, 0.6, 'sine', 0.2, dest), 180);
        setTimeout(() => this.playTone(392, 0.9, 'sine', 0.22, dest), 360);
        break;
    }
  }

  private playNoiseBurst(
    duration: number,
    centerHz: number,
    volume: number,
    pan: number,
    dest: AudioNode
  ): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centerHz;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(dest);

    src.start(now);
    src.stop(now + duration + 0.05);
  }

  /**
   * Plays one spatialized sound pulse for a specific Monster Identity based on distance & stereo angle.
   */
  public playMonsterIdentityPulse(id: MonsterId, distanceMeters: number, pan: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.monsterGain) return;
    const atten = computeMonsterAudioGain(distanceMeters, 34);
    if (atten <= 0.02) return;

    const dest = this.monsterGain;
    const vol = atten * 0.45;

    switch (id) {
      case 'BREATHER':
        // Deep raspy inhale/exhale noise
        this.playNoiseBurst(0.55, 420, vol * 0.9, pan, dest);
        this.playTone(86, 0.48, 'sine', vol * 0.25, dest, pan);
        break;
      case 'CLICKER':
        // Rapid sharp wooden/bone clicks
        this.playTone(960 + Math.random() * 140, 0.035, 'square', vol * 0.7, dest, pan);
        setTimeout(() => {
          this.playTone(840 + Math.random() * 140, 0.035, 'square', vol * 0.6, dest, pan);
        }, 90);
        break;
      case 'WALKER':
        // Heavy approaching footsteps
        this.playTone(62, 0.16, 'triangle', vol * 0.95, dest, pan);
        this.playNoiseBurst(0.08, 280, vol * 0.4, pan, dest);
        break;
      case 'WHISPERER':
        // Distorted eerie whispers
        this.playNoiseBurst(0.45, 2200, vol * 0.7, pan, dest);
        this.playTone(370 + Math.random() * 60, 0.35, 'sine', vol * 0.15, dest, pan);
        break;
      case 'CREAKER': {
        // Long creepy wooden creak
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const p = ctx.createStereoPanner();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(175, now);
        osc.frequency.linearRampToValueAtTime(125, now + 0.45);
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 500;
        f.Q.value = 4;
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(Math.max(0.002, vol * 0.6), now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        p.pan.value = Math.max(-1, Math.min(1, pan));
        osc.connect(f);
        f.connect(g);
        g.connect(p);
        p.connect(dest);
        osc.start(now);
        osc.stop(now + 0.52);
        break;
      }
    }
  }

  public speakText(text: string, rate = 0.84, pitch = 0.72): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = rate;
        utter.pitch = pitch;
        utter.volume = this.settings ? this.settings.masterVolume * this.settings.environmentVolume : 0.8;
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // Ignore speech synthesis errors in restricted sandboxes
    }
  }

  public stopSpeech(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore
    }
  }
}

export const audioEngine = new HorrorAudioEngine();
