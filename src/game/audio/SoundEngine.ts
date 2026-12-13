import type { ArenaBiome } from "@/game/types";

const BIOME_SCALES: Record<ArenaBiome, number[]> = {
  sunspire: [146.83, 174.61, 196.0, 220.0, 261.63, 220.0, 196.0, 174.61], // D minor pentatonic
  frostlight: [130.81, 164.81, 196.0, 246.94, 293.66, 246.94, 196.0, 164.81], // C Lydian shimmer
  obsidian: [110.0, 116.54, 146.83, 164.81, 174.61, 164.81, 146.83, 116.54], // A Phrygian drive
  stormwatch: [164.81, 196.0, 220.0, 246.94, 293.66, 246.94, 220.0, 196.0], // E Dorian pulse
  twilight: [185.0, 220.0, 246.94, 277.18, 329.63, 277.18, 246.94, 220.0], // F# mystic
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxVolume = 0.65;
  private musicVolume = 0.35;
  private activeVoices = 0;
  private readonly maxVoices = 18;
  private pulseTimer: ReturnType<typeof setInterval> | null = null;
  private pulseStep = 0;
  private combatIntensity = 0;
  private bossStemActive = false;
  private currentBiome: ArenaBiome = "sunspire";
  private muffled = false;

  public unlock(): void {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.85;

        this.masterFilter = this.ctx.createBiquadFilter();
        this.masterFilter.type = "lowpass";
        this.masterFilter.frequency.value = 18000;
        this.masterFilter.Q.value = 0.7;

        this.masterGain.connect(this.masterFilter);
        this.masterFilter.connect(this.ctx.destination);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.sfxVolume;
        this.sfxGain.connect(this.masterGain);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicVolume;
        this.musicGain.connect(this.masterGain);
      } catch {
        this.ctx = null;
      }
    }

    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
  }

  public setVolumes(sfx: number, music: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicVolume = Math.max(0, Math.min(1, music));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.05);
    }
  }

  public setCombatIntensity(intensity: number): void {
    this.combatIntensity = Math.max(0, Math.min(1, intensity));
  }

  public setBiome(biome: ArenaBiome): void {
    this.currentBiome = biome;
  }

  public setBossActive(active: boolean): void {
    this.bossStemActive = active;
  }

  public setMuffle(active: boolean): void {
    if (this.muffled === active) return;
    this.muffled = active;
    if (this.masterFilter && this.ctx) {
      this.masterFilter.frequency.setTargetAtTime(
        active ? 440 : 18000,
        this.ctx.currentTime,
        active ? 0.012 : 0.06,
      );
    }
  }

  public startPulse(): void {
    if (typeof window === "undefined" || this.pulseTimer !== null) return;
    this.pulseTimer = setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== "running" || this.musicVolume <= 0.01) {
        return;
      }
      const scale = BIOME_SCALES[this.currentBiome] ?? BIOME_SCALES.sunspire;
      const now = this.ctx.currentTime;
      const isMenuAmbience = this.combatIntensity <= 0.05;
      const freq = scale[this.pulseStep % scale.length];
      const stepIdx = this.pulseStep++;

      if (isMenuAmbience && stepIdx % 2 !== 0) return;

      // Stem 1: Base tonal arpeggio / pad
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = isMenuAmbience ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq * (stepIdx % 4 === 0 ? 0.5 : 1), now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(
        isMenuAmbience ? 320 : 280 + this.combatIntensity * 820,
        now,
      );

      const peak = isMenuAmbience ? 0.042 : 0.1 * (0.45 + this.combatIntensity * 0.55);
      const dur = isMenuAmbience ? 0.65 : 0.34;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(now);
      osc.stop(now + dur + 0.03);

      // Stem 2: Combat bass pulse when in active wave
      if (!isMenuAmbience && this.combatIntensity >= 0.3 && stepIdx % 2 === 0) {
        const bass = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bass.type = "sawtooth";
        bass.frequency.setValueAtTime(scale[0] * 0.5, now);
        const bFilter = this.ctx.createBiquadFilter();
        bFilter.type = "lowpass";
        bFilter.frequency.setValueAtTime(210, now);
        bGain.gain.setValueAtTime(0.0001, now);
        bGain.gain.linearRampToValueAtTime(0.065 * this.combatIntensity, now + 0.02);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        bass.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 0.26);
      }

      // Stem 3: Boss urgent upper harmony stem
      if (this.bossStemActive && stepIdx % 2 === 1) {
        const lead = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lead.type = "square";
        lead.frequency.setValueAtTime(freq * 2, now);
        lGain.gain.setValueAtTime(0.0001, now);
        lGain.gain.linearRampToValueAtTime(0.035, now + 0.015);
        lGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        lead.connect(lGain);
        lGain.connect(this.musicGain);
        lead.start(now);
        lead.stop(now + 0.2);
      }
    }, 340);
  }

  public dispose(): void {
    if (this.pulseTimer !== null) {
      clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private canSpawnVoice(): boolean {
    return Boolean(
      this.ctx && this.sfxGain && this.sfxVolume > 0.01 && this.activeVoices < this.maxVoices,
    );
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delayMs = 0,
  ): void {
    const run = () => {
      if (!this.canSpawnVoice() || !this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      this.activeVoices++;
      osc.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      };
      osc.start(now);
      osc.stop(now + duration + 0.02);
    };
    if (delayMs > 0) {
      setTimeout(run, delayMs);
    } else {
      run();
    }
  }

  public playSlash(comboStep: number): void {
    const jitter = 0.94 + Math.random() * 0.12;
    const base = (360 + (comboStep % 3) * 90) * jitter;
    this.playTone(base, base * 0.42, 0.12, "sawtooth", 0.14);
    this.playTone(base * 1.8, base * 0.8, 0.09, "triangle", 0.08);
  }

  public playFootstep(sprint = false): void {
    const jitter = 0.88 + Math.random() * 0.24;
    this.playTone(
      (sprint ? 125 : 100) * jitter,
      52 * jitter,
      0.045,
      "triangle",
      sprint ? 0.065 : 0.045,
    );
  }

  public playJump(): void {
    this.playTone(190, 420, 0.14, "sine", 0.13);
  }

  public playLand(): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(145 * jitter, 52, 0.11, "triangle", 0.13);
  }

  public playWhirlwind(): void {
    this.playTone(280, 620, 0.18, "sawtooth", 0.16);
    this.playTone(560, 240, 0.24, "triangle", 0.14, 70);
  }

  public playHit(heavy = false): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone(
      (heavy ? 180 : 240) * jitter,
      58,
      heavy ? 0.19 : 0.11,
      "square",
      heavy ? 0.2 : 0.14,
    );
    this.playTone((heavy ? 640 : 480) * jitter, 140, 0.08, "triangle", 0.11);
  }

  public playExplosion(): void {
    this.playTone(130, 35, 0.36, "sawtooth", 0.24);
    this.playTone(320, 75, 0.28, "square", 0.14);
  }

  public playDash(): void {
    this.playTone(520, 170, 0.14, "sine", 0.15);
    this.playTone(220, 95, 0.16, "triangle", 0.1);
  }

  public playPerfectDash(): void {
    this.playTone(523.25, 1046.5, 0.24, "sine", 0.18);
    this.playTone(659.25, 1318.5, 0.26, "triangle", 0.14);
    this.playTone(783.99, 1567.98, 0.3, "sine", 0.12);
  }

  public playShatter(resonanceUsed: number): void {
    const boost = 1 + resonanceUsed * 0.18;
    this.playTone(150 * boost, 42, 0.32, "sawtooth", 0.22);
    this.playTone(440 * boost, 110, 0.28, "triangle", 0.16);
  }

  public playTelegraph(): void {
    this.playTone(280, 510, 0.22, "sine", 0.07);
  }

  public playPlayerHurt(): void {
    this.playTone(170, 52, 0.24, "sawtooth", 0.24);
  }

  public playPickup(): void {
    this.playTone(660, 990, 0.09, "sine", 0.12);
    this.playTone(990, 1320, 0.12, "triangle", 0.1, 45);
  }

  public playWaveClear(): void {
    this.playTone(392, 523.25, 0.2, "triangle", 0.14);
    this.playTone(523.25, 659.25, 0.24, "triangle", 0.14, 100);
    this.playTone(659.25, 783.99, 0.32, "sine", 0.16, 210);
  }

  public playMissionStart(): void {
    this.playTone(261.63, 392, 0.18, "triangle", 0.14);
    this.playTone(392, 523.25, 0.26, "sine", 0.15, 90);
  }

  public playReward(): void {
    this.playTone(523.25, 659.25, 0.14, "sine", 0.15);
    this.playTone(659.25, 783.99, 0.16, "triangle", 0.15, 80);
    this.playTone(783.99, 1046.5, 0.24, "sine", 0.16, 170);
  }

  public playLevelUp(): void {
    this.playTone(440, 554.37, 0.16, "triangle", 0.16);
    this.playTone(554.37, 659.25, 0.16, "triangle", 0.16, 90);
    this.playTone(659.25, 880, 0.22, "sine", 0.18, 180);
    this.playTone(880, 1318.5, 0.34, "sine", 0.18, 280);
  }

  public playHeal(): void {
    this.playTone(392, 587.33, 0.16, "sine", 0.14);
    this.playTone(587.33, 880, 0.24, "triangle", 0.14, 70);
  }

  public playCrit(): void {
    this.playTone(420, 980, 0.14, "sawtooth", 0.16);
    this.playTone(880, 1480, 0.12, "triangle", 0.12, 35);
  }

  public playAchievement(): void {
    this.playTone(587.33, 880, 0.16, "sine", 0.15);
    this.playTone(880, 1174.66, 0.26, "triangle", 0.16, 110);
  }

  public playDefeat(): void {
    this.playTone(293.66, 220, 0.25, "sawtooth", 0.14);
    this.playTone(220, 146.83, 0.38, "triangle", 0.16, 180);
  }

  public playUiHover(): void {
    this.playTone(620, 740, 0.045, "sine", 0.05);
  }

  public playUiClick(): void {
    this.playTone(440, 780, 0.07, "triangle", 0.1);
  }
}
