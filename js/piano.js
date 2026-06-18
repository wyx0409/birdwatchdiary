"use strict";

const PIANO_START = 60;
const PIANO_END = 83;

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const KEY_MAP = {
  a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67,
  y: 68, h: 69, u: 70, j: 71, k: 72, o: 73, l: 74, p: 75,
  ";": 76, "'": 77,
};

function isBlackKey(midi) {
  const n = midi % 12;
  return n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
}

function midiLabel(midi) {
  const name = NOTE_NAMES[midi % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

class PianoPad {
  constructor(engine, onNoteStart, onNoteEnd) {
    this.engine = engine;
    this.onNoteStart = onNoteStart || (() => {});
    this.onNoteEnd = onNoteEnd || (() => {});
    this.pressedKeys = new Set();
    this.keyElements = new Map();

    this.whiteRow = document.getElementById("piano-whites");
    this.blackRow = document.getElementById("piano-blacks");
    this._buildKeys();
    this._bindKeyboard();
  }

  _buildKeys() {
    const whites = [];
    const blacks = [];

    for (let midi = PIANO_START; midi <= PIANO_END; midi++) {
      const key = document.createElement("button");
      key.type = "button";
      key.className = isBlackKey(midi) ? "key black" : "key white";
      key.dataset.midi = String(midi);
      key.setAttribute("aria-label", midiLabel(midi));

      if (!isBlackKey(midi)) {
        key.innerHTML = `<span class="key-label">${midiLabel(midi)}</span>`;
        whites.push(key);
      } else {
        blacks.push({ midi, el: key });
      }

      key.addEventListener("mousedown", (e) => {
        e.preventDefault();
        this._press(midi, key);
      });
      key.addEventListener("mouseup", () => this._release(midi, key));
      key.addEventListener("mouseleave", () => {
        if (this.pressedKeys.has(midi)) this._release(midi, key);
      });
      key.addEventListener("touchstart", (e) => {
        e.preventDefault();
        this._press(midi, key);
      }, { passive: false });
      key.addEventListener("touchend", () => this._release(midi, key));

      this.keyElements.set(midi, key);
    }

    for (const k of whites) this.whiteRow.appendChild(k);

    const blackPositions = this._blackKeyOffsets(whites.length);
    blacks.forEach((item, i) => {
      item.el.style.left = `${blackPositions[i]}%`;
      this.blackRow.appendChild(item.el);
    });
  }

  _blackKeyOffsets(whiteCount) {
    const pattern = [0.7, 1.7, 3.7, 4.7, 5.7, 7.7, 8.7, 10.7, 11.7, 12.7];
    const unit = 100 / whiteCount;
    return pattern.map((p) => p * unit);
  }

  async _press(midi, el) {
    if (this.pressedKeys.has(midi)) return;
    await this.engine.resume();
    this.pressedKeys.add(midi);
    el.classList.add("active");
    this.engine.noteOn(midi, 0.7 + Math.random() * 0.2);
    this.onNoteStart(midi);
  }

  _release(midi, el) {
    if (!this.pressedKeys.has(midi)) return;
    this.pressedKeys.delete(midi);
    el.classList.remove("active");
    this.engine.noteOff(midi);
    this.onNoteEnd(midi);
  }

  _bindKeyboard() {
    window.addEventListener("keydown", async (e) => {
      if (e.repeat) return;
      const midi = KEY_MAP[e.key.toLowerCase()];
      if (midi === undefined || midi < PIANO_START || midi > PIANO_END) return;
      const el = this.keyElements.get(midi);
      if (el) await this._press(midi, el);
    });

    window.addEventListener("keyup", (e) => {
      const midi = KEY_MAP[e.key.toLowerCase()];
      if (midi === undefined) return;
      const el = this.keyElements.get(midi);
      if (el) this._release(midi, el);
    });
  }

  releaseAll() {
    for (const midi of [...this.pressedKeys]) {
      const el = this.keyElements.get(midi);
      this._release(midi, el);
    }
  }
}
