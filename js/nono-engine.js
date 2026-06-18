"use strict";

const VOICE_COUNT = 8;

class NonoEngine {
  constructor() {
    this.audioContext = null;
    this.workletNode = null;
    this.scriptNode = null;
    this.voices = null;
    this.ready = false;
    this.useFallback = false;
    this.activeNotes = new Set();
    this.masterGain = 0.85;
    this.globalPreset = {};
    this.fxStates = {
      reverb: false,
      delay: false,
      soft: false,
      focus: false,
      drive: false,
      tremolo: false,
    };
    this.fxParams = {
      reverb: { mix: 0.34 },
      delay: { time: 0.26, feedback: 0.38, mix: 0.3 },
      soft: { cutoff: 2200 },
      focus: { cutoff: 520 },
      drive: { amount: 0.12 },
      tremolo: { rate: 5, depth: 0.32 },
    };
  }

  _processorUrl() {
    return new URL("js/nono-processor.js", window.location.href).href;
  }

  _makeDriveCurve(amount) {
    const n = 256;
    const curve = new Float32Array(n);
    const k = amount * 80;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    return curve;
  }

  _makeReverbIR(duration, decay) {
    const ctx = this.audioContext;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  _initFxChain() {
    const ctx = this.audioContext;

    this.fxInput = ctx.createGain();
    this.fxLowpass = ctx.createBiquadFilter();
    this.fxLowpass.type = "lowpass";
    this.fxLowpass.frequency.value = 20000;
    this.fxLowpass.Q.value = 0.0001;
    this.fxHighpass = ctx.createBiquadFilter();
    this.fxHighpass.type = "highpass";
    this.fxHighpass.frequency.value = 20;
    this.fxHighpass.Q.value = 0.7;

    this.fxDrivePre = ctx.createGain();
    this.fxDrivePre.gain.value = 1;
    this.fxDrive = ctx.createWaveShaper();
    this.fxDrive.curve = this._makeDriveCurve(0);
    this.fxDrive.oversample = "2x";

    this.fxTremolo = ctx.createGain();
    this.fxTremolo.gain.value = 1;
    this.fxTremoloLfo = ctx.createOscillator();
    this.fxTremoloLfo.type = "sine";
    this.fxTremoloLfo.frequency.value = 5;
    this.fxTremoloDepth = ctx.createGain();
    this.fxTremoloDepth.gain.value = 0;
    this.fxTremoloOffset = ctx.createConstantSource();

    this.fxDry = ctx.createGain();
    this.fxDry.gain.value = 0.82;

    this.fxDelay = ctx.createDelay(1.2);
    this.fxDelay.delayTime.value = 0.26;
    this.fxDelayFb = ctx.createGain();
    this.fxDelayFb.gain.value = 0.38;
    this.fxDelayWet = ctx.createGain();
    this.fxDelayWet.gain.value = 0;

    this.fxConvolver = ctx.createConvolver();
    this.fxConvolver.buffer = this._makeReverbIR(1.8, 2.2);
    this.fxReverbWet = ctx.createGain();
    this.fxReverbWet.gain.value = 0;

    this.fxMix = ctx.createGain();
    this.masterGainNode = ctx.createGain();
    this.masterGainNode.gain.value = this.masterGain;

    this.fxInput.connect(this.fxLowpass);
    this.fxLowpass.connect(this.fxHighpass);
    this.fxHighpass.connect(this.fxDrivePre);
    this.fxDrivePre.connect(this.fxDrive);
    this.fxDrive.connect(this.fxTremolo);

    this.fxTremolo.connect(this.fxDry);
    this.fxTremolo.connect(this.fxDelay);
    this.fxDelay.connect(this.fxDelayFb);
    this.fxDelayFb.connect(this.fxDelay);
    this.fxDelay.connect(this.fxDelayWet);
    this.fxTremolo.connect(this.fxConvolver);
    this.fxConvolver.connect(this.fxReverbWet);

    this.fxDry.connect(this.fxMix);
    this.fxDelayWet.connect(this.fxMix);
    this.fxReverbWet.connect(this.fxMix);
    this.fxMix.connect(this.masterGainNode);
    this.masterGainNode.connect(ctx.destination);

    this.fxTremoloOffset.offset.value = 0.65;
    this.fxTremoloOffset.connect(this.fxTremolo.gain);
    this.fxTremoloLfo.connect(this.fxTremoloDepth);
    this.fxTremoloDepth.connect(this.fxTremolo.gain);
    this.fxTremoloOffset.start();
    this.fxTremoloLfo.start();

    this._updateFx();
  }

  _connectSource(node) {
    node.disconnect();
    node.connect(this.fxInput);
  }

  _updateFx() {
    if (!this.fxInput) return;
    const s = this.fxStates;
    const p = this.fxParams;

    this.fxReverbWet.gain.value = s.reverb ? p.reverb.mix : 0;
    this.fxDelay.delayTime.value = p.delay.time;
    this.fxDelayFb.gain.value = p.delay.feedback;
    this.fxDelayWet.gain.value = s.delay ? p.delay.mix : 0;

    if (s.soft) {
      this.fxLowpass.frequency.value = p.soft.cutoff;
      this.fxLowpass.Q.value = 0.65;
    } else {
      this.fxLowpass.frequency.value = 20000;
      this.fxLowpass.Q.value = 0.0001;
    }

    if (s.focus) {
      this.fxHighpass.frequency.value = p.focus.cutoff;
      this.fxHighpass.Q.value = 0.75;
    } else {
      this.fxHighpass.frequency.value = 20;
      this.fxHighpass.Q.value = 0.7;
    }

    const driveAmt = s.drive ? p.drive.amount : 0;
    this.fxDrive.curve = this._makeDriveCurve(driveAmt);
    this.fxDrivePre.gain.value = s.drive ? 1 + driveAmt * 12 : 1;
    this.fxTremoloLfo.frequency.value = p.tremolo.rate;
    this.fxTremoloDepth.gain.value = s.tremolo ? p.tremolo.depth : 0;
  }

  async init() {
    if (this.ready) return;

    this.audioContext = new AudioContext();
    this._initFxChain();

    try {
      await this.audioContext.audioWorklet.addModule(this._processorUrl());
      this.workletNode = new AudioWorkletNode(this.audioContext, "nono-processor", {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [1],
      });
      this._connectSource(this.workletNode);
      this.useFallback = false;
    } catch (err) {
      console.warn("AudioWorklet 不可用，使用备用合成路径:", err);
      this._initFallback();
    }

    this.ready = true;
  }

  _initFallback() {
    if (typeof ParrotVoice === "undefined") {
      throw new Error("ParrotVoice 未加载，请通过本地服务器打开页面");
    }

    this.voices = [];
    for (let i = 0; i < VOICE_COUNT; i++) {
      this.voices.push(new ParrotVoice(this.audioContext.sampleRate));
    }

    const bufferSize = 512;
    this.scriptNode = this.audioContext.createScriptProcessor(bufferSize, 0, 1);
    this.scriptNode.onaudioprocess = (e) => {
      const out = e.outputBuffer.getChannelData(0);
      for (let i = 0; i < out.length; i++) {
        let sample = 0;
        for (const v of this.voices) sample += v.processSample();
        out[i] = sample * this.masterGain;
      }
    };
    this._connectSource(this.scriptNode);
    this.useFallback = true;
  }

  _findFreeVoice() {
    for (const v of this.voices) {
      if (!v.isActive()) return v;
    }
    return this.voices[0];
  }

  _noteOffFallback(midi) {
    for (const v of this.voices) {
      if (v.noteIsOn && v.currentMidiNote === midi) v.noteOff();
    }
  }

  async resume() {
    if (!this.audioContext) await this.init();
    if (this.audioContext.state === "suspended") {
      await this.audioContext.resume();
    }
  }

  setPreset(preset) {
    if (!this.ready) return;
    this.globalPreset = { ...this.globalPreset, ...preset };

    if (this.useFallback) {
      for (const v of this.voices) v.applyPreset(preset);
      return;
    }
    this.workletNode.port.postMessage({ type: "preset", preset });
  }

  setFx(name, on) {
    if (!(name in this.fxStates)) return;
    this.fxStates[name] = !!on;
    if (this.ready) this._updateFx();
  }

  toggleFx(name) {
    if (!(name in this.fxStates)) return false;
    this.fxStates[name] = !this.fxStates[name];
    if (this.ready) this._updateFx();
    return this.fxStates[name];
  }

  getFxStates() {
    return { ...this.fxStates };
  }

  setFxStates(states) {
    for (const [k, v] of Object.entries(states || {})) {
      if (k in this.fxStates) this.fxStates[k] = !!v;
    }
    if (this.ready) this._updateFx();
  }

  setFxParam(fxKey, paramKey, value) {
    if (!this.fxParams[fxKey]) return;
    this.fxParams[fxKey][paramKey] = value;
    if (this.ready) this._updateFx();
  }

  getFxParams() {
    return JSON.parse(JSON.stringify(this.fxParams));
  }

  setFxParams(params) {
    for (const [fxKey, vals] of Object.entries(params || {})) {
      if (!this.fxParams[fxKey]) continue;
      Object.assign(this.fxParams[fxKey], vals);
    }
    if (this.ready) this._updateFx();
  }

  noteOn(midi, velocity) {
    if (!this.ready) return;
    this.activeNotes.add(midi);
    const vel = velocity ?? 0.75;

    if (this.useFallback) {
      const voice = this._findFreeVoice();
      voice.applyPreset(this.globalPreset);
      voice.noteOn(midi, vel);
      return;
    }

    this.workletNode.port.postMessage({ type: "noteOn", midi, velocity: vel });
  }

  noteOff(midi) {
    if (!this.ready) return;
    this.activeNotes.delete(midi);

    if (this.useFallback) {
      this._noteOffFallback(midi);
      return;
    }
    this.workletNode.port.postMessage({ type: "noteOff", midi });
  }

  allNotesOff() {
    if (!this.ready) return;
    this.activeNotes.clear();

    if (this.useFallback) {
      for (const v of this.voices) v.noteOff();
      return;
    }
    this.workletNode.port.postMessage({ type: "allNotesOff" });
  }
}
