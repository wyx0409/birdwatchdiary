"use strict";

/**
 * ParrotVoice — NOno 鹦鹉合成器核心
 * 移植自 JUCE 插件 ParrotVoice.cpp（鸣管谐波 + 声道共振 + 喙部滤波）
 * 网页版通过 AudioWorklet 实时运行，供鹦手账钢琴垫演奏
 */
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
    this._rngSeed = Math.random() * 0xffffffff;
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

    if (this.envelopeState === "OFF") {
      this.envelopeState = "ATTACK";
    }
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

  setTremoloRate(rateHz) {
    this.tremoloRate = this._clamp(rateHz, 1, 20);
  }

  setFormantFrequency(freqHz) {
    this.formantFreq = this._clamp(freqHz, 500, 3000);
  }

  setFormantQ(q) {
    this.formantQ = this._clamp(q, 0.5, 3);
  }

  setBeakCutoffs(highpassHz, lowpassHz) {
    this.beakHighpassHz = this._clamp(highpassHz, 200, 5000);
    this.beakLowpassHz = this._clamp(lowpassHz, 2000, 15000);
  }

  setStablePitch(shouldBeStable) {
    this.stablePitchEnabled = shouldBeStable;
  }

  applyPreset(preset) {
    if (preset.pressure !== undefined) this.setPressure(preset.pressure);
    if (preset.tension !== undefined) this.setTension(preset.tension);
    if (preset.tremolo !== undefined) this.setTremoloAmount(preset.tremolo);
    if (preset.formant !== undefined) this.setFormantFrequency(preset.formant);
    if (preset.formantQ !== undefined) this.setFormantQ(preset.formantQ);
    if (preset.stablePitch !== undefined) this.setStablePitch(preset.stablePitch);
  }

  isActive() {
    return this.envelopeValue > 0.001 || this.noteIsOn;
  }

  processSample() {
    if (!this.isActive()) return 0;

    const PI2 = Math.PI * 2;
    const tremoloMod = Math.sin(this.tremoloPhase * PI2) * this.tremoloAmount;
    const effectiveSlide = this.stablePitchEnabled ? 0 : this.slideAmount;
    const effectiveTension = this.stablePitchEnabled ? 0 : this.frequencyModulationDepth;
    const slideMod = Math.sin(this.slidePhase * PI2 * 0.3) * effectiveSlide;
    const tensionMod = Math.sin(this.slidePhase * PI2 * 2) * effectiveTension;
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
    if (++this.sampleCounter % 35 === 0) {
      squawkNoise = (this._random() * 2 - 1) * 0.12;
    }

    const tremolo = 1 + Math.sin(this.tremoloPhase * PI2) * this.tremoloAmount * 0.3;
    const chaosMod = 1 + (this._random() * 2 - 1) * 0.02;
    let rawSound =
      (fundamental + harmonic1 + harmonic2 + harmonic3 + harmonic4 +
        breathNoise1 + breathNoise2 + squawkNoise) *
      tremolo *
      chaosMod;

    const sr = this.sampleRate;
    const inc1 = modulatedFreq / sr;
    const inc2 = (modulatedFreq * 2) / sr;
    const inc3 = (modulatedFreq * 3) / sr;

    this.currentPhase1 += inc1;
    if (this.currentPhase1 >= 1) this.currentPhase1 -= 1;
    this.currentPhase2 += inc2;
    if (this.currentPhase2 >= 1) this.currentPhase2 -= 1;
    this.currentPhase3 += inc3;
    if (this.currentPhase3 >= 1) this.currentPhase3 -= 1;

    this.currentPhase4 += (modulatedFreq * 4.2) / sr;
    if (this.currentPhase4 >= 1) this.currentPhase4 -= 1;
    this.currentPhase5 += (modulatedFreq * 5.8) / sr;
    if (this.currentPhase5 >= 1) this.currentPhase5 -= 1;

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

    const alphaLp =
      (PI2 * this.beakLowpassHz * dt) / (1 + PI2 * this.beakLowpassHz * dt);
    this.beakLpState += alphaLp * (finalOut - this.beakLpState);
    const hp = finalOut - this.beakLpState;
    const alphaHp =
      (PI2 * this.beakHighpassHz * dt) / (1 + PI2 * this.beakHighpassHz * dt);
    this.beakHpState += alphaHp * (hp - this.beakHpState);
    finalOut = this.beakHpState * 0.85 + this.beakLpState * 0.15;

    return finalOut;
  }
}
