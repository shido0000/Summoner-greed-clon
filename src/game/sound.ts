// Sintetizador ligero con Web Audio API (sin archivos externos)
class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public playTone(
    freq: number,
    duration = 0.08,
    type: OscillatorType = 'triangle',
    gainLevel = 0.05,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playShoot() {
    this.playTone(460, 0.055, 'triangle', 0.025, 220);
  }

  public playHit() {
    this.playTone(170, 0.05, 'sine', 0.03, 85);
  }

  public playKill() {
    this.playTone(340, 0.07, 'triangle', 0.03, 520);
  }

  public playSpell(kind: 'fireball' | 'freeze' | 'lightning' | 'rebuild') {
    if (kind === 'fireball') {
      this.playTone(210, 0.24, 'sawtooth', 0.045, 70);
    } else if (kind === 'freeze') {
      this.playTone(680, 0.22, 'sine', 0.04, 1180);
    } else if (kind === 'lightning') {
      this.playTone(880, 0.16, 'square', 0.035, 190);
    } else {
      this.playTone(260, 0.12, 'triangle', 0.045, 390);
      setTimeout(() => this.playTone(390, 0.16, 'triangle', 0.045, 520), 90);
    }
  }

  public playSummon(highRarity: boolean) {
    this.playTone(330, 0.14, 'triangle', 0.05, 440);
    setTimeout(() => this.playTone(440, 0.16, 'triangle', 0.05, 660), 90);
    if (highRarity) {
      setTimeout(() => this.playTone(660, 0.3, 'sine', 0.06, 990), 190);
    }
  }

  public playUpgrade() {
    this.playTone(420, 0.08, 'triangle', 0.04, 620);
    setTimeout(() => this.playTone(620, 0.11, 'triangle', 0.04, 840), 75);
  }

  public playBossHorn() {
    this.playTone(135, 0.45, 'sawtooth', 0.045, 98);
  }

  public playClick() {
    this.playTone(520, 0.04, 'sine', 0.025, 460);
  }
}

export const soundEngine = new SoundEngine();
