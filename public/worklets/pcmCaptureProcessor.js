// Off-main-thread 16kHz PCM capture worklet for HELLO EON Live Voice
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._bufferSize = 2048;
    this._buffer = new Float32Array(this._bufferSize);
    this._offset = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];

    for (let i = 0; i < channel.length; i++) {
      this._buffer[this._offset++] = channel[i];
      if (this._offset >= this._bufferSize) {
        const copy = new Float32Array(this._buffer);
        this.port.postMessage(copy, [copy.buffer]);
        this._offset = 0;
      }
    }
    return true;
  }
}

registerProcessor('eon-pcm-capture', PcmCaptureProcessor);
