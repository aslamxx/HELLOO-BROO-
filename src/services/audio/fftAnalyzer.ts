export interface FrequencyBands {
  overall: number;
  bass: number;
  mid: number;
  treble: number;
  sibilance: number;
  /** 300-900 Hz open vowel formant energy (jawOpen + mouthLowerDown) */
  openVowel: number;
  /** 400-800 Hz rounded vowel energy with low high-frequency ratio (mouthFunnel + mouthPucker) */
  roundVowel: number;
  /** 1.5-3.5 kHz wide vowel formant energy (mouthStretch + subtle mouthSmile) */
  wideVowel: number;
  /** >3.5 kHz sibilant/bilabial consonant burst energy (mouthClose + mouthPress) */
  consonantBurst: number;
  bins: number[];
}

export class MultiBandFftAnalyzer {
  private analyser: AnalyserNode;
  private freqData: Uint8Array<ArrayBuffer>;
  private sampleRate: number;
  private displayBins: number[];

  constructor(analyser: AnalyserNode, sampleRate: number, displayBinCount = 16) {
    this.analyser = analyser;
    // Calibrated Web Audio AnalyserNode settings for crisp formant lip-sync
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.42;
    this.sampleRate = sampleRate;
    this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    this.displayBins = new Array<number>(displayBinCount).fill(0);
  }

  private averageHzRange(minHz: number, maxHz: number, gain = 1.0): number {
    const binCount = this.freqData.length;
    const nyquist = this.sampleRate / 2;
    if (nyquist <= 0 || binCount === 0) return 0;
    const startIdx = Math.max(0, Math.floor((minHz / nyquist) * binCount));
    const endIdx = Math.min(binCount - 1, Math.ceil((maxHz / nyquist) * binCount));
    if (endIdx < startIdx) return 0;

    let sum = 0;
    let count = 0;
    for (let i = startIdx; i <= endIdx; i++) {
      sum += this.freqData[i];
      count++;
    }
    return count > 0 ? Math.min(1, (sum / (count * 255)) * gain) : 0;
  }

  sample(active = true): FrequencyBands {
    if (!active) {
      for (let i = 0; i < this.displayBins.length; i++) {
        this.displayBins[i] = 0;
      }
      return {
        overall: 0,
        bass: 0,
        mid: 0,
        treble: 0,
        sibilance: 0,
        openVowel: 0,
        roundVowel: 0,
        wideVowel: 0,
        consonantBurst: 0,
        bins: this.displayBins,
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);

    const bass = this.averageHzRange(60, 260, 1.55);
    const mid = this.averageHzRange(260, 2000, 1.85);
    const treble = this.averageHzRange(2000, 6200, 2.2);
    const sibilance = this.averageHzRange(3500, 8000, 2.5);
    const overall = Math.min(1, bass * 0.30 + mid * 0.48 + treble * 0.22);

    // Multi-band formant extraction mapped directly to ARKit visemes
    const openVowel = this.averageHzRange(300, 900, 1.95);
    const rawRound = this.averageHzRange(400, 800, 2.05);
    const wideVowel = this.averageHzRange(1500, 3500, 2.35);
    const consonantBurst = this.averageHzRange(3500, Math.min(8000, this.sampleRate * 0.48), 2.65);

    // Rounded vowels ("O / U") dominate when 400-800 Hz is strong while high-frequency ratio is low
    const hfRatio = (wideVowel * 0.6 + consonantBurst * 0.4) / Math.max(0.12, rawRound + 0.12);
    const lowHfGate = Math.max(0, Math.min(1, 1.15 - hfRatio * 0.95));
    const roundVowel = Math.min(1, rawRound * lowHfGate * 1.15);

    const usableBins = Math.min(96, this.freqData.length);
    const stride = Math.max(1, Math.floor(usableBins / this.displayBins.length));
    for (let i = 0; i < this.displayBins.length; i++) {
      let acc = 0;
      for (let j = 0; j < stride; j++) {
        acc += this.freqData[Math.min(usableBins - 1, i * stride + j)];
      }
      this.displayBins[i] = Math.min(1, (acc / (stride * 255)) * 1.45);
    }

    return {
      overall,
      bass,
      mid,
      treble,
      sibilance,
      openVowel,
      roundVowel,
      wideVowel,
      consonantBurst,
      bins: this.displayBins,
    };
  }
}
