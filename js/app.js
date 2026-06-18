"use strict";

const engine = new NonoEngine();
let piano = null;
let journal = null;

let started = false;

async function startApp() {
  if (started) return;
  started = true;

  try {
    await engine.init();
    await engine.resume();
  } catch (err) {
    started = false;
    console.error(err);
    alert("音频启动失败。请用本地服务器打开（不要双击 HTML 文件）。\n例如: python3 -m http.server 8765");
    return;
  }

  document.getElementById("start-overlay").classList.add("hidden");

  piano = new PianoPad(
    engine,
    (midi) => journal.trackNoteOn(midi),
    (midi) => journal.trackNoteOff(midi),
  );

  journal = new Journal(engine, piano);

  bindSynthControls();
}

function bindSynthControls() {
  const controls = [
    { id: "ctrl-pressure", key: "pressure", parse: parseFloat },
    { id: "ctrl-formant", key: "formant", parse: (v) => parseFloat(v) },
    { id: "ctrl-tension", key: "tension", parse: parseFloat },
  ];

  for (const c of controls) {
    const el = document.getElementById(c.id);
    const label = document.getElementById(`${c.id}-val`);
    el.addEventListener("input", () => {
      const val = c.parse(el.value);
      if (label) {
        label.textContent = c.key === "formant" ? `${Math.round(val)} Hz` : val.toFixed(2);
      }
      engine.setPreset({ [c.key]: val });
    });
  }
}

const overlay = document.getElementById("start-overlay");
overlay.addEventListener("click", () => startApp());
document.getElementById("start-btn").addEventListener("click", (e) => {
  e.stopPropagation();
  startApp();
});

window.addEventListener("blur", () => {
  if (piano) piano.releaseAll();
  engine.allNotesOff();
  if (journal) journal.trackAllNotesOff();
});
