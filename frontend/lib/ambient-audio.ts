"use client";

/**
 * Pure Web Audio API Ambient Sound Engine (Lofi warm pad + Soft Rain noise)
 * Works 100% offline in PWA & localhost with zero broken external audio links.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private currentMode: "off" | "lofi" | "rain" = "off";

  private ensureContext() {
    if (!this.ctx && typeof window !== "undefined") {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = 0.14;
      this.gainNode.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  stop() {
    for (const node of this.activeNodes) {
      try {
        if ("stop" in node && typeof (node as AudioScheduledSourceNode).stop === "function") {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.activeNodes = [];
    this.currentMode = "off";
  }

  play(mode: "lofi" | "rain") {
    if (this.currentMode === mode) {
      this.stop();
      return "off" as const;
    }
    this.stop();
    this.ensureContext();
    if (!this.ctx || !this.gainNode) return "off" as const;

    if (mode === "rain") {
      const bufferSize = this.ctx.sampleRate * 3;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.08;
      }
      const source = this.ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 950;

      source.connect(filter);
      filter.connect(this.gainNode);
      source.start();
      this.activeNodes.push(source, filter);
    } else {
      // Gentle warm Lofi ambient chord (Cmaj9 soft sine/triangle drone)
      const freqs = [130.81, 164.81, 196.0, 246.94, 293.66];
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 520;
      filter.connect(this.gainNode);
      this.activeNodes.push(filter);

      for (const freq of freqs) {
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        oscGain.gain.value = 0.16;
        osc.connect(oscGain);
        oscGain.connect(filter);
        osc.start();
        this.activeNodes.push(osc, oscGain);
      }
    }

    this.currentMode = mode;
    return mode;
  }
}

export const ambientAudio = new AmbientAudioEngine();
