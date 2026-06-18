/* AudioWorklet — ParrotVoice 内联，避免 importScripts 兼容问题 */
"use strict";

class ParrotVoice {
  constructor(sampleRate) {
    this.sampleRate = sampleRate || 44100;
    this.reset();
  }

  reset() {
    this.noteIsOn = false;
    this.currentMidiNote = 60;
    this.currentVelocity = 0.5;
    this.clampedFreq = 400;
    this.currentPhase1 = 0;
    this.currentPhase2 = 0.25;
    this.currentPhase3 = 0.5;
    this.currentPhase4 = 0;
    this.currentPhase5 = 0;
    this.tremoloPhase = 0;
    this.slidePhase = 0;
    this.slideAmount = 0.1;
    this.formantZ1 = 0;
    this.beakHpState = 0;
    this.beakLpState = 0;
    this.envelopeState = "OFF";
    this.envelopeValue = 0;
    this._updateEnvelopeRates();
    this.envelopeSustainLevel = 0.1;
    this.tremoloAmount = 0.1;
    this.tremoloRate = 5;
    this.formantFreq = 800;
    this.formantQ = 10;
    this.frequencyModulationDepth = 0;
    this.stablePitchEnabled = false;
    this.outputGain = 0.6;
    this.beakHighpassHz = 1200;
    this.beakLowpassHz = 8000;
    this.sampleCounter = 0;
    this._rngSeed = 12345;
  }

  _updateEnvelopeRates() {
    const sr = this.sampleRate;
    this.envelopeAttackRate = 1 / (0.002 * sr);
    this.envelopeDecayRate = 1 / (0.015 * sr);
    this.envelopeReleaseRate = 1 / (0.025 * sr);
  }

  _random() {
    this._rngSeed = (this._rngSeed * 1664525 + 1013904223) >>> 0;
    return this._rngSeed / 0xffffffff;
  }

  _clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  noteOn(midiNote, velocity) {
    this.currentMidiNote = midiNote;
    this.currentVelocity = velocity;
    this.noteIsOn = true;
    const baseFreq = 500;
    const midiFreq = baseFreq * Math.pow(2, (midiNote - 60) / 12);
    const variation = (this._random() * 2 - 1) * 0.05;
    this.clampedFreq = this._clamp(midiFreq * (1 + variation), 350, 1800);
    this.currentPhase1 = 0;
    this.currentPhase2 = 0.25;
    this.currentPhase3 = 0.5;
    this.tremoloPhase = 0;
    this.slidePhase = 0;
    if (this.envelopeState === "OFF") this.envelopeState = "ATTACK";
  }

  noteOff() {
    this.noteIsOn = false;
  }

  setPressure(pressure) {
    this.outputGain = this._clamp(pressure * 3 + 0.5, 0.1, 4);
  }

  setTension(tension) {
    this.frequencyModulationDepth = this._clamp(tension * 0.4, 0, 0.5);
  }

  setTremoloAmount(amount) {
    this.tremoloAmount = this._clamp(amount, 0, 0.5);
  }

  setFormantFrequency(freqHz) {
    this.formantFreq = this._clamp(freqHz, 500, 3000);
  }

  setStablePitch(v) {
    this.stablePitchEnabled = v;
  }

  applyPreset(preset) {
    if (preset.pressure !== undefined) this.setPressure(preset.pressure);
    if (preset.tension !== undefined) this.setTension(preset.tension);
    if (preset.tremolo !== undefined) this.setTremoloAmount(preset.tremolo);
    if (preset.formant !== undefined) this.setFormantFrequency(preset.formant);
    if (preset.stablePitch !== undefined) this.setStablePitch(preset.stablePitch);
  }

  isActive() {
    return this.envelopeValue > 0.001 || this.noteIsOn;
  }

  processSample() {
    if (!this.isActive()) return 0;

    const PI2 = Math.PI * 2;
    const tremoloMod = Math.sin(this.tremoloPhase * PI2) * this.tremoloAmount;
    const slideMod = this.stablePitchEnabled
      ? 0
      : Math.sin(this.slidePhase * PI2 * 0.3) * this.slideAmount;
    const tensionMod = this.stablePitchEnabled
      ? 0
      : Math.sin(this.slidePhase * PI2 * 2) * this.frequencyModulationDepth;
    const freqMod = 1 + tremoloMod + slideMod + tensionMod;
    const modulatedFreq = this.clampedFreq * this._clamp(freqMod, 0.5, 2);

    const fundamental = Math.sin(this.currentPhase1 * PI2) * 0.8;
    const harmonic1 = Math.sin(this.currentPhase2 * PI2) * 0.6;
    const harmonic2 = Math.sin(this.currentPhase3 * PI2) * 0.4;
    const harmonic3 = Math.sin(this.currentPhase1 * 4.2 * PI2) * 0.25;
    const harmonic4 = Math.sin(this.currentPhase1 * 5.8 * PI2) * 0.15;
    const breathNoise1 = (this._random() * 2 - 1) * 0.08;
    const breathNoise2 = (this._random() * 2 - 1) * 0.05;
    let squawkNoise = 0;
    if (++this.sampleCounter % 35 === 0) squawkNoise = (this._random() * 2 - 1) * 0.12;
    const tremolo = 1 + Math.sin(this.tremoloPhase * PI2) * this.tremoloAmount * 0.3;
    const chaosMod = 1 + (this._random() * 2 - 1) * 0.02;
    let rawSound =
      (fundamental + harmonic1 + harmonic2 + harmonic3 + harmonic4 +
        breathNoise1 + breathNoise2 + squawkNoise) *
      tremolo *
      chaosMod;

    const sr = this.sampleRate;
    this.currentPhase1 += modulatedFreq / sr;
    if (this.currentPhase1 >= 1) this.currentPhase1 -= 1;
    this.currentPhase2 += (modulatedFreq * 2) / sr;
    if (this.currentPhase2 >= 1) this.currentPhase2 -= 1;
    this.currentPhase3 += (modulatedFreq * 3) / sr;
    if (this.currentPhase3 >= 1) this.currentPhase3 -= 1;
    this.tremoloPhase += this.tremoloRate / sr;
    if (this.tremoloPhase >= 1) this.tremoloPhase -= 1;
    this.slidePhase += 0.3 / sr;
    if (this.slidePhase >= 1) this.slidePhase -= 1;

    switch (this.envelopeState) {
      case "OFF":
        if (this.noteIsOn) this.envelopeState = "ATTACK";
        break;
      case "ATTACK":
        this.envelopeValue += this.envelopeAttackRate;
        if (this.envelopeValue >= 1) {
          this.envelopeValue = 1;
          this.envelopeState = "DECAY";
        }
        break;
      case "DECAY":
        this.envelopeValue -= this.envelopeDecayRate;
        if (this.envelopeValue <= this.envelopeSustainLevel) {
          this.envelopeValue = this.envelopeSustainLevel;
          this.envelopeState = "SUSTAIN";
        }
        break;
      case "SUSTAIN":
        if (!this.noteIsOn) this.envelopeState = "RELEASE";
        break;
      case "RELEASE":
        this.envelopeValue -= this.envelopeReleaseRate;
        if (this.envelopeValue <= 0) {
          this.envelopeValue = 0;
          this.envelopeState = "OFF";
        }
        break;
    }

    let envelopedSound = rawSound * this.envelopeValue;
    const dt = 1 / sr;
    const wc = PI2 * this.formantFreq;
    const r = Math.exp(-wc * dt / (this.formantQ * 2));
    let filtered = envelopedSound + r * this.formantZ1;
    this.formantZ1 = filtered * 0.99;
    filtered *= 1 + this.formantQ / 20;
    envelopedSound = envelopedSound * 0.3 + filtered * 0.7;

    let gained = envelopedSound * this.outputGain * this.currentVelocity;
    let finalOut = Math.tanh(gained * 0.3) * 0.5;
    const alphaLp = (PI2 * this.beakLowpassHz * dt) / (1 + PI2 * this.beakLowpassHz * dt);
    this.beakLpState += alphaLp * (finalOut - this.beakLpState);
    const hp = finalOut - this.beakLpState;
    const alphaHp = (PI2 * this.beakHighpassHz * dt) / (1 + PI2 * this.beakHighpassHz * dt);
    this.beakHpState += alphaHp * (hp - this.beakHpState);
    finalOut = this.beakHpState * 0.85 + this.beakLpState * 0.15;
    return finalOut;
  }
}

const VOICE_COUNT = 8;

class NonoProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.voices = [];
    for (let i = 0; i < VOICE_COUNT; i++) {
      this.voices.push(new ParrotVoice(sampleRate));
    }
    this.masterGain = 0.85;
    this.globalPreset = {};

    this.port.onmessage = (event) => {
      this._handleMessage(event.data);
    };
  }

  _handleMessage(msg) {
    if (msg.type === "noteOn") {
      const voice = this._findFreeVoice();
      voice.applyPreset(this.globalPreset);
      voice.noteOn(msg.midi, msg.velocity ?? 0.7);
    } else if (msg.type === "noteOff") {
      this._noteOff(msg.midi);
    } else if (msg.type === "allNotesOff") {
      for (const v of this.voices) v.noteOff();
    } else if (msg.type === "preset") {
      this.globalPreset = { ...this.globalPreset, ...msg.preset };
      for (const v of this.voices) v.applyPreset(msg.preset);
    } else if (msg.type === "gain") {
      this.masterGain = msg.value;
    }
  }

  _findFreeVoice() {
    for (const v of this.voices) {
      if (!v.isActive()) return v;
    }
    return this.voices[0];
  }

  _noteOff(midi) {
    for (const v of this.voices) {
      if (v.noteIsOn && v.currentMidiNote === midi) v.noteOff();
    }
  }

  process(inputs, outputs) {
    const channel = outputs[0][0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      let sample = 0;
      for (const v of this.voices) sample += v.processSample();
      channel[i] = sample * this.masterGain;
    }
    return true;
  }
}

registerProcessor("nono-processor", NonoProcessor);
