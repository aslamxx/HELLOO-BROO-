export interface FrequencyBands {
  overall: number;
  bass: number;
  mid: number;
  treble: number;
  sibilance: number;
  bins: number[];
}

export class MultiBandFftAnalyzer {
  private analyser: AnalyserNode;
  private freqData: Uint8Array<ArrayBuffer>;
  private sampleRate: number;
  private displayBins: number[];

  constructor(analyser: AnalyserNode, sampleRate: number, displayBinCount = 16) {
    this.analyser = analyser;
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.72;
    this.sampleRate = sampleRate;
    this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    this.displayBins = new Array<number>(displayBinCount).fill(0);
  }

  private averageHzRange(minHz: number, maxHz: number, gain = 1.0): number {
    const binCount = this.freqData.length;
    const nyquist = this.sampleRate / 2;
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
        bins: this.displayBins,
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);

    const bass = this.averageHzRange(60, 260, 1.55);
    const mid = this.averageHzRange(260, 2000, 1.85);
    const treble = this.averageHzRange(2000, 6200, 2.2);
    const sibilance = this.averageHzRange(4200, 8000, 2.6);
    const overall = Math.min(1, bass * 0.32 + mid * 0.46 + treble * 0.22);

    const usableBins = Math.min(64, this.freqData.length);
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
      bins: this.displayBins,
    };
  }
}
