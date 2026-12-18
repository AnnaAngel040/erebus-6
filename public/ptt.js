class Mic extends AudioWorkletProcessor {
  constructor() {
    super();
    this.index = 0;
    this.samples = new Int16Array(1200);
    this.phase = 0;
    this.sum = 0;
    this.n = 0;
  }
  process(inputs) {
    const track = inputs[0]?.[0];
    if (!track) return true;
    for (const sample of track) {
      this.sum += sample;
      this.n++;
      this.phase += 12000;
      if (this.phase >= sampleRate) {
        this.phase -= sampleRate;
        this.samples[this.index++] = Math.max(
          -32767,
          Math.min(32767, (this.sum / this.n) * 32767),
        );
        this.sum = this.n = 0;
        if (this.index === 1200) {
          this.port.postMessage(this.samples);
          this.index = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("mic", Mic);
