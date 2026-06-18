"use strict";

const ICON_BASE = "assets/icons/";

function iconPath(id) {
  return `${ICON_BASE}${id}.png`;
}

const SCENE_ORDER = ["camp", "greenhouse", "garden"];

const SCENES = {
  camp: {
    id: "camp",
    name: "营地",
    bg: "assets/diary-bg.png",
    bgNight: "assets/scene-camp-night.png",
    notePlaceholder: "今日营地观察…",
    spawnZones: [
      { x: 48, y: 22 },
      { x: 62, y: 12 },
      { x: 22, y: 40 },
      { x: 70, y: 30 },
      { x: 38, y: 18 },
      { x: 55, y: 35 },
    ],
    parrotSpawns: {
      cockatiel: { x: 50, y: 18 },
      budgie: { x: 82, y: 14 },
      macaw: { x: 10, y: 40 },
      grey: { x: 30, y: 26 },
    },
  },
  greenhouse: {
    id: "greenhouse",
    name: "温室",
    bg: "assets/scene-greenhouse.png",
    bgNight: "assets/scene-greenhouse-night.png",
    notePlaceholder: "温室里的鸟声…",
    spawnZones: [
      { x: 28, y: 42 },
      { x: 52, y: 38 },
      { x: 72, y: 35 },
      { x: 38, y: 52 },
      { x: 58, y: 48 },
      { x: 82, y: 40 },
    ],
    parrotSpawns: {
      cockatiel: { x: 78, y: 30 },
      budgie: { x: 12, y: 46 },
      macaw: { x: 38, y: 38 },
      grey: { x: 58, y: 24 },
    },
  },
  garden: {
    id: "garden",
    name: "庭园",
    bg: "assets/scene-garden.png",
    bgNight: "assets/scene-garden-night.png",
    notePlaceholder: "池畔观鸟笔记…",
    spawnZones: [
      { x: 18, y: 48 },
      { x: 42, y: 38 },
      { x: 62, y: 42 },
      { x: 78, y: 36 },
      { x: 35, y: 55 },
      { x: 55, y: 50 },
    ],
    parrotSpawns: {
      cockatiel: { x: 10, y: 50 },
      budgie: { x: 52, y: 36 },
      macaw: { x: 76, y: 30 },
      grey: { x: 32, y: 42 },
    },
  },
};

function sceneBg(scene, theme) {
  return theme === "dusk" && scene.bgNight ? scene.bgNight : scene.bg;
}

/** NOno 鹦鹉预设 — 贴到营地场景里 */
const PARROT_PRESETS = {
  cockatiel: {
    id: "cockatiel",
    name: "玄凤",
    color: "#f0c060",
    defaultMidi: 72,
    spawn: { x: 50, y: 18 },
    nudge: { x: -14, y: 10 },
    synth: { formant: 1100, pressure: 0.5, tension: 0.1, tremolo: 0.1 },
  },
  budgie: {
    id: "budgie",
    name: "虎皮",
    color: "#5cb87a",
    defaultMidi: 79,
    spawn: { x: 82, y: 14 },
    nudge: { x: -18, y: 8 },
    synth: { formant: 2400, pressure: 0.4, tension: 0.06, tremolo: 0.04, stablePitch: true },
  },
  macaw: {
    id: "macaw",
    name: "金刚",
    color: "#d94f3d",
    defaultMidi: 58,
    spawn: { x: 10, y: 40 },
    nudge: { x: -12, y: 12 },
    synth: { formant: 650, pressure: 0.85, tension: 0.3, tremolo: 0.15 },
  },
  grey: {
    id: "grey",
    name: "灰鹦鹉",
    color: "#7a8b9a",
    defaultMidi: 67,
    spawn: { x: 30, y: 26 },
    nudge: { x: -12, y: 10 },
    synth: { formant: 1300, pressure: 0.55, tension: 0.4, tremolo: 0.22 },
  },
};

const FX_PRESETS = [
  { id: "lantern", name: "混响", fx: "reverb", param: { key: "mix", label: "量", min: 0.08, max: 0.55, step: 0.01, default: 0.34 } },
  { id: "sign", name: "延时", fx: "delay", param: { key: "time", label: "拍", min: 0.1, max: 0.52, step: 0.01, default: 0.26 } },
  { id: "rose", name: "低通", fx: "soft", param: { key: "cutoff", label: "频", min: 600, max: 5000, step: 100, default: 2200 } },
  { id: "binocular", name: "高通", fx: "focus", param: { key: "cutoff", label: "频", min: 120, max: 1600, step: 20, default: 520 } },
  { id: "suitcase", name: "饱和", fx: "drive", param: { key: "amount", label: "力", min: 0.03, max: 0.22, step: 0.01, default: 0.12 } },
];

const STORAGE_KEY = "birdwatch-diary-v4";
const STATS_STORAGE_KEY = "birdwatch-stats-v2";

function todayKey() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  if (total < 60) return `${total}秒`;
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m < 60) return s ? `${m}分${s}秒` : `${m}分钟`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm ? `${h}小时${rm}分` : `${h}小时`;
}

function emptySceneStats() {
  return { sessionMs: 0, vocalMs: 0, noteCount: 0, parrots: {} };
}

function emptySceneData() {
  return { note: "", items: [] };
}

function emptyDayStats() {
  return {
    day: todayKey(),
    scenes: {
      camp: emptySceneStats(),
      greenhouse: emptySceneStats(),
      garden: emptySceneStats(),
    },
  };
}

class Journal {
  constructor(engine, piano) {
    this.engine = engine;
    this.piano = piano;
    this.canvas = document.getElementById("journal-canvas");
    this.stickerLayer = document.getElementById("sticker-layer");
    this.palette = document.getElementById("sticker-palette");
    this.dateInput = document.getElementById("page-date");
    this.noteInput = document.getElementById("page-note");
    this.themeBtn = document.getElementById("btn-theme");
    this.sceneBtn = document.getElementById("btn-scene");

    this.state = {
      date: "",
      theme: "dawn",
      scene: "camp",
      scenes: {
        camp: emptySceneData(),
        greenhouse: emptySceneData(),
        garden: emptySceneData(),
      },
      fx: {},
      fxParams: {},
    };
    this.activePreset = PARROT_PRESETS.cockatiel;
    this.dragState = null;
    this.activeNotes = new Map();
    this.stickerEls = new WeakMap();
    this.chorusBusy = false;
    this.tapCount = 0;
    this.tapTimer = null;
    this.stats = emptyDayStats();
    this.statsExpanded = false;
    this.sessionLastTick = Date.now();

    this.statsPanel = document.getElementById("diary-stats");
    this.statSession = document.getElementById("stat-session");
    this.statVocal = document.getElementById("stat-vocal");
    this.statNotes = document.getElementById("stat-notes");
    this.statParrots = document.getElementById("stat-parrots");

    this.bgA = document.getElementById("scene-bg-a");
    this.bgB = document.getElementById("scene-bg-b");
    this.bgFront = this.bgA;
    this.bgBack = this.bgB;
    this.currentBgUrl = null;

    this._buildPalette();
    this._bindCanvas();
    this._bindNav();
    this._bindDiaryStats();
    this._bindPaletteLayout();
    this._load();
    this._loadStats();
    this._ensureTodayDate();
    this._migrateItems();
    this._renderPage();
    this._applyPreset(this.activePreset);
    this._syncFxUI();
    this._renderStats();
    document.querySelector('.palette-item.parrot[data-id="cockatiel"]')?.classList.add("selected");
  }

  _ensureTodayDate() {
    if (!this.state.date) {
      this.state.date = todayKey();
      this.dateInput.value = this.state.date;
      this._save();
    }
  }

  _bindDiaryStats() {
    document.getElementById("btn-stats-toggle")?.addEventListener("click", () => {
      this.statsExpanded = !this.statsExpanded;
      this.statsPanel?.classList.toggle("expanded", this.statsExpanded);
      document.getElementById("btn-stats-toggle").textContent = this.statsExpanded ? "收起" : "详情";
    });
    document.getElementById("btn-diary")?.addEventListener("click", () => {
      this.statsExpanded = !this.statsExpanded;
      this.statsPanel?.classList.toggle("expanded", this.statsExpanded);
      document.getElementById("btn-stats-toggle").textContent = this.statsExpanded ? "收起" : "详情";
      this.statsPanel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    document.getElementById("btn-write-note")?.addEventListener("click", () => {
      this.writeObservationNote();
    });

    this._statsTimer = setInterval(() => this._tickSession(), 1000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) this.sessionLastTick = Date.now();
    });
    window.addEventListener("beforeunload", () => {
      this._flushActiveNotes();
      this._saveStats();
    });
  }

  _tickSession() {
    if (document.hidden) return;
    const now = Date.now();
    const delta = now - this.sessionLastTick;
    this.sessionLastTick = now;
    if (delta <= 0 || delta > 5000) return;
    this._ensureStatsDay();
    this._sceneStats().sessionMs += delta;
    this._saveStats();
    this._renderStats();
  }

  _ensureStatsDay() {
    if (this.stats.day !== todayKey()) {
      this._flushActiveNotes();
      this.stats = emptyDayStats();
      this._saveStats();
    }
  }

  _loadStats() {
    try {
      const raw =
        localStorage.getItem(STATS_STORAGE_KEY) || localStorage.getItem("birdwatch-stats-v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.day === todayKey()) {
          if (parsed.scenes) {
            this.stats = { ...emptyDayStats(), ...parsed };
          } else {
            this.stats = emptyDayStats();
            this.stats.scenes.camp = {
              sessionMs: parsed.sessionMs || 0,
              vocalMs: parsed.vocalMs || 0,
              noteCount: parsed.noteCount || 0,
              parrots: parsed.parrots || {},
            };
          }
        }
      }
    } catch (e) {
      console.warn("stats load failed", e);
    }
    this.sessionLastTick = Date.now();
  }

  _saveStats() {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(this.stats));
  }

  trackNoteOn(midi, parrotId) {
    this._ensureStatsDay();
    if (this.activeNotes.has(midi)) return;
    const pid = parrotId || this.activePreset.id;
    this.activeNotes.set(midi, { start: Date.now(), parrotId: pid, sceneId: this._currentSceneId() });
    const st = this._sceneStats();
    st.noteCount += 1;
    if (!st.parrots[pid]) {
      st.parrots[pid] = { vocalMs: 0, noteCount: 0 };
    }
    st.parrots[pid].noteCount += 1;
    this._saveStats();
    this._renderStats();
    this.flashNoteBubble(midi);
  }

  trackNoteOff(midi) {
    const entry = this.activeNotes.get(midi);
    if (!entry) return;
    this.activeNotes.delete(midi);
    this._addVocalMs(Date.now() - entry.start, entry.parrotId, entry.sceneId);
  }

  trackAllNotesOff() {
    this._flushActiveNotes();
  }

  _flushActiveNotes() {
    const now = Date.now();
    for (const [midi, entry] of this.activeNotes.entries()) {
      this._addVocalMs(now - entry.start, entry.parrotId, entry.sceneId, false);
      this.activeNotes.delete(midi);
    }
    this._saveStats();
    this._renderStats();
  }

  _addVocalMs(ms, parrotId, sceneId, save = true) {
    if (ms <= 0) return;
    this._ensureStatsDay();
    const st = this._sceneStats(sceneId);
    st.vocalMs += ms;
    if (!st.parrots[parrotId]) {
      st.parrots[parrotId] = { vocalMs: 0, noteCount: 0 };
    }
    st.parrots[parrotId].vocalMs += ms;
    if (save) {
      this._saveStats();
      this._renderStats();
    }
  }

  _getLiveStats(sceneId) {
    const st = this._sceneStats(sceneId);
    let vocalMs = st.vocalMs;
    const now = Date.now();
    const sid = sceneId || this._currentSceneId();
    for (const entry of this.activeNotes.values()) {
      if (entry.sceneId === sid) vocalMs += now - entry.start;
    }
    return {
      sessionMs: st.sessionMs,
      vocalMs,
      noteCount: st.noteCount,
      parrots: st.parrots,
    };
  }

  _buildObservationNote() {
    this._flushActiveNotes();
    const live = this._getLiveStats();
    const scene = this._currentScene().name;
    const parts = [
      `${scene}观鸟${formatDuration(live.sessionMs)}`,
      `鹦鹉叫了${formatDuration(live.vocalMs)}共${live.noteCount}次`,
    ];

    const birds = Object.entries(live.parrots)
      .filter(([, v]) => v.vocalMs > 0)
      .sort((a, b) => b[1].vocalMs - a[1].vocalMs)
      .map(([id, v]) => `${PARROT_PRESETS[id]?.name || id}${formatDuration(v.vocalMs)}`);

    if (birds.length) parts.push(birds.join("、"));
    return parts.join("，") + "。";
  }

  writeObservationNote() {
    const entry = this._buildObservationNote();
    const prev = this.noteInput.value.trim();
    this.noteInput.value = prev ? `${prev} ${entry}` : entry;
    this._sceneData().note = this.noteInput.value;
    this._save();
    this.noteInput.classList.add("note-written");
    clearTimeout(this._noteFlashTimer);
    this._noteFlashTimer = setTimeout(() => {
      this.noteInput.classList.remove("note-written");
    }, 1200);
    this.noteInput.focus();
  }

  _playChirp(midi, parrotId, velocity = 0.85, duration = 180, synthPreset = null) {
    this.engine.resume().then(() => {
      if (synthPreset) this.engine.setPreset(synthPreset);
      this.trackNoteOn(midi, parrotId);
      this.engine.noteOn(midi, velocity);
      setTimeout(() => {
        this.engine.noteOff(midi);
        this.trackNoteOff(midi);
      }, duration);
    });
  }

  _canvasParrots() {
    return this._sceneData().items.filter((item) => item.kind === "parrot");
  }

  _flashSticker(item, durationMs = 420) {
    const el = this.stickerEls.get(item);
    if (!el) return;
    el.classList.add("calling");
    clearTimeout(el._callTimer);
    el._callTimer = setTimeout(() => el.classList.remove("calling"), durationMs);
  }

  chorusCall() {
    const birds = this._canvasParrots();
    if (birds.length === 0 || this.chorusBusy) return;

    this.chorusBusy = true;

    const SLOT_MS = 500;
    const totalMs = SLOT_MS * birds.length;

    this.engine.resume().then(() => {
      const midiUsed = {};
      let delay = 0;

      birds.forEach((item) => {
        const preset = PARROT_PRESETS[item.id];
        if (!preset) return;

        const baseMidi = preset.defaultMidi;
        const dup = midiUsed[baseMidi] || 0;
        midiUsed[baseMidi] = dup + 1;
        const midi = baseMidi + dup * 2;

        const duration = Math.round(SLOT_MS * 0.9);
        const velocity = 0.72 + Math.random() * 0.18;
        const startAt = delay;

        setTimeout(() => {
          this._flashSticker(item, duration);
          this._playChirp(midi, item.id, velocity, duration, preset.synth);
        }, startAt);

        delay += SLOT_MS;
      });

      setTimeout(() => {
        this.chorusBusy = false;
      }, totalMs + 60);
    });
  }

  _renderStats() {
    if (!this.statSession) return;
    const scene = this._currentScene();
    const live = this._getLiveStats();
    const title = document.querySelector(".diary-stats-title");
    if (title) title.textContent = `${scene.name} · 今日`;
    this.statSession.textContent = formatDuration(live.sessionMs);
    this.statVocal.textContent = formatDuration(live.vocalMs);
    this.statNotes.textContent = String(live.noteCount);

    if (!this.statParrots) return;
    this.statParrots.innerHTML = "";
    const rows = Object.entries(live.parrots)
      .filter(([, v]) => v.vocalMs > 0 || v.noteCount > 0)
      .sort((a, b) => b[1].vocalMs - a[1].vocalMs);

    if (!rows.length) {
      const li = document.createElement("li");
      li.className = "diary-stats-empty";
      li.textContent = "还没有鹦鹉开嗓，去弹弹琴吧";
      this.statParrots.appendChild(li);
      return;
    }

    for (const [id, data] of rows) {
      const preset = PARROT_PRESETS[id];
      const li = document.createElement("li");
      li.innerHTML =
        `<span class="diary-stats-bird">${preset?.name || id}</span>` +
        `<span class="diary-stats-bird-meta">叫了 ${formatDuration(data.vocalMs)} · ${data.noteCount} 次</span>`;
      this.statParrots.appendChild(li);
    }
  }

  _bindPaletteLayout() {
    this.paletteShell = document.querySelector(".palette-shell");
    this.journalWrap = document.querySelector(".journal-wrap");
    this._syncPaletteLayout = () => {
      if (!this.paletteShell || !this.journalWrap) return;
      if (window.matchMedia("(max-width: 640px)").matches) {
        this.paletteShell.style.height = "";
        return;
      }
      this.paletteShell.style.height = `${this.journalWrap.offsetHeight}px`;
    };
    this._syncPaletteLayout();
    if (typeof ResizeObserver !== "undefined" && this.journalWrap) {
      this._paletteRo = new ResizeObserver(() => this._syncPaletteLayout());
      this._paletteRo.observe(this.journalWrap);
    }
    window.addEventListener("resize", this._syncPaletteLayout);
  }

  _currentScene() {
    return SCENES[this._currentSceneId()] || SCENES.camp;
  }

  _currentSceneId() {
    return this.state.scene || "camp";
  }

  _sceneData(sceneId) {
    const id = sceneId || this._currentSceneId();
    if (!this.state.scenes) this.state.scenes = {};
    if (!this.state.scenes[id]) this.state.scenes[id] = emptySceneData();
    return this.state.scenes[id];
  }

  _sceneStats(sceneId) {
    const id = sceneId || this._currentSceneId();
    if (!this.stats.scenes) this.stats.scenes = {};
    if (!this.stats.scenes[id]) this.stats.scenes[id] = emptySceneStats();
    return this.stats.scenes[id];
  }

  _syncNoteFromInput() {
    this._sceneData().note = this.noteInput.value;
  }

  _migrateItems() {
    if (!this.state.scene) this.state.scene = "camp";
    if (!this.state.fx) this.state.fx = {};
    if (!this.state.fxParams) this.state.fxParams = {};
    delete this.state.fx.tremolo;
    delete this.state.fxParams.tremolo;

    if (!this.state.scenes) {
      this.state.scenes = {
        camp: { note: this.state.note || "", items: this.state.items || [] },
        greenhouse: emptySceneData(),
        garden: emptySceneData(),
      };
      delete this.state.note;
      delete this.state.items;
    }

    for (const id of SCENE_ORDER) {
      const data = this._sceneData(id);
      data.items = (data.items || []).filter((item) => item.kind === "parrot");
      for (const item of data.items) {
        if (item.x > 100 || item.y > 100) {
          const w = this.canvas.clientWidth || 800;
          const h = this.canvas.clientHeight || 500;
          item.x = (item.x / w) * 100;
          item.y = (item.y / h) * 100;
        }
        item.unit = "percent";
        item.icon = iconPath(item.id);
        delete item.emoji;
        if (item.kind === "decor") item.kind = "parrot";
      }
    }
  }

  _buildPalette() {
    const parrotLabel = document.createElement("div");
    parrotLabel.className = "palette-label";
    parrotLabel.textContent = "鹦鹉";
    this.palette.appendChild(parrotLabel);

    for (const parrot of Object.values(PARROT_PRESETS)) {
      this.palette.appendChild(this._makeParrotItem(parrot.name, parrot.id));
    }

    const sep = document.createElement("hr");
    sep.className = "palette-sep";
    this.palette.appendChild(sep);

    const fxLabel = document.createElement("div");
    fxLabel.className = "palette-label";
    fxLabel.textContent = "效果";
    this.palette.appendChild(fxLabel);

    for (const fx of FX_PRESETS) {
      this.palette.appendChild(this._makeFxItem(fx));
    }
  }

  _makeParrotItem(name, id) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "palette-item parrot";
    el.dataset.id = id;
    el.innerHTML =
      `<img class="pixel-icon palette-icon" src="${iconPath(id)}" alt="${name}">` +
      `<span class="palette-name">${name}</span>`;
    el.addEventListener("click", () => {
      const scene = this._currentScene();
      const p = PARROT_PRESETS[id];
      if (!p) return;
      const spawn = scene.parrotSpawns[id] || p.spawn;
      this._addSticker(id, "parrot", name, spawn.x, spawn.y);
      this._selectParrot(p);
    });
    return el;
  }

  _formatFxValue(param, val) {
    const n = parseFloat(val);
    if (param.key === "mix" || param.key === "amount") return n.toFixed(2);
    if (param.key === "time") return `${n.toFixed(2)}s`;
    if (param.key === "cutoff") {
      return n >= 1000 ? `${(n / 1000).toFixed(1)}kHz` : `${Math.round(n)}Hz`;
    }
    return String(n);
  }

  _formatFxRange(param) {
    return `${this._formatFxValue(param, param.min)} – ${this._formatFxValue(param, param.max)}`;
  }

  _updateFxParamDisplay(block, fx, val) {
    const valEl = block.querySelector(".fx-param-val");
    const rangeEl = block.querySelector(".fx-param-range");
    if (valEl && fx.param) valEl.textContent = this._formatFxValue(fx.param, val);
    if (rangeEl && fx.param) rangeEl.textContent = this._formatFxRange(fx.param);
  }

  _makeFxItem(fx) {
    const block = document.createElement("div");
    block.className = "fx-block";
    block.dataset.fx = fx.fx;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "palette-item fx";
    btn.dataset.id = fx.id;
    btn.dataset.fx = fx.fx;
    btn.title = `开关 ${fx.name}`;
    btn.innerHTML =
      `<img class="pixel-icon palette-icon" src="${iconPath(fx.id)}" alt="${fx.name}">` +
      `<span class="palette-name">${fx.name}</span>`;
    btn.addEventListener("click", () => {
      this.engine.resume().then(() => {
        const on = this.engine.toggleFx(fx.fx);
        this.state.fx[fx.fx] = on;
        btn.classList.toggle("active", on);
        block.classList.toggle("fx-on", on);
        this._save();
      });
    });
    block.appendChild(btn);

    if (fx.param) {
      const initial = this._fxParamValue(fx.fx, fx.param.key, fx.param.default);
      const row = document.createElement("div");
      row.className = "fx-param-row";
      const label = document.createElement("span");
      label.className = "fx-param-label";
      label.textContent = fx.param.label;

      const controls = document.createElement("div");
      controls.className = "fx-param-controls";

      const slider = document.createElement("input");
      slider.type = "range";
      slider.className = "fx-param";
      slider.min = fx.param.min;
      slider.max = fx.param.max;
      slider.step = fx.param.step;
      slider.value = initial;

      const meta = document.createElement("div");
      meta.className = "fx-param-meta";
      const valEl = document.createElement("span");
      valEl.className = "fx-param-val";
      valEl.textContent = this._formatFxValue(fx.param, initial);
      const rangeEl = document.createElement("span");
      rangeEl.className = "fx-param-range";
      rangeEl.textContent = this._formatFxRange(fx.param);
      meta.appendChild(valEl);
      meta.appendChild(rangeEl);

      slider.addEventListener("input", () => {
        const val = parseFloat(slider.value);
        valEl.textContent = this._formatFxValue(fx.param, val);
        this.engine.resume().then(() => {
          this.engine.setFxParam(fx.fx, fx.param.key, val);
          if (!this.state.fxParams[fx.fx]) this.state.fxParams[fx.fx] = {};
          this.state.fxParams[fx.fx][fx.param.key] = val;
          this._save();
        });
      });

      controls.appendChild(slider);
      controls.appendChild(meta);
      row.appendChild(label);
      row.appendChild(controls);
      block.appendChild(row);
    }

    return block;
  }

  _fxParamValue(fxKey, paramKey, fallback) {
    return this.state.fxParams?.[fxKey]?.[paramKey] ?? fallback;
  }

  _syncFxUI() {
    this.engine.setFxStates(this.state.fx);
    this.engine.setFxParams(this.state.fxParams);
    document.querySelectorAll(".fx-block").forEach((block) => {
      const key = block.dataset.fx;
      const on = !!this.state.fx[key];
      block.classList.toggle("fx-on", on);
      const btn = block.querySelector(".palette-item.fx");
      if (btn) btn.classList.toggle("active", on);
      const slider = block.querySelector(".fx-param");
      const preset = FX_PRESETS.find((f) => f.fx === key);
      if (slider && preset?.param) {
        const val = this._fxParamValue(key, preset.param.key, preset.param.default);
        slider.value = val;
        this._updateFxParamDisplay(block, preset, val);
      }
    });
  }

  _selectParrot(preset) {
    this.activePreset = preset;
    this._applyPreset(preset);
    document.querySelectorAll(".palette-item.parrot").forEach((el) => {
      el.classList.toggle("selected", el.dataset.id === preset.id);
    });
    document.getElementById("active-parrot-name").textContent = preset.name;
  }

  _applyPreset(preset) {
    this.engine.setPreset(preset.synth);
    this._syncSliders(preset.synth);
  }

  _syncSliders(synth) {
    const map = {
      "ctrl-pressure": synth.pressure ?? 0.5,
      "ctrl-formant": synth.formant ?? 1200,
      "ctrl-tension": synth.tension ?? 0.2,
    };
    for (const [id, val] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (el) {
        el.value = val;
        el.dispatchEvent(new Event("input"));
      }
    }
  }

  _stickerTransform(item) {
    const nudge = PARROT_PRESETS[item.id]?.nudge || { x: 0, y: 0 };
    return `translate(calc(-50% + ${nudge.x}px), calc(-50% + ${nudge.y}px)) rotate(${item.rot}deg) scale(${item.scale})`;
  }

  _resolveSpawn(x, y) {
    let px = x;
    let py = y;
    const others = this._sceneData().items.filter((i) => i.kind === "parrot");
    for (let n = 0; n < 10; n++) {
      const crowded = others.some((o) => Math.hypot(o.x - px, o.y - py) < 10);
      if (!crowded) break;
      px = x + (Math.random() - 0.5) * 22;
      py = y + (Math.random() - 0.5) * 18;
    }
    return {
      x: Math.min(88, Math.max(4, px)),
      y: Math.min(72, Math.max(12, py)),
    };
  }

  _randomSpawn() {
    const zones = this._currentScene().spawnZones;
    const z = zones[Math.floor(Math.random() * zones.length)];
    return {
      x: z.x + (Math.random() - 0.5) * 10,
      y: z.y + (Math.random() - 0.5) * 8,
    };
  }

  _addSticker(id, kind, name, x, y) {
    const raw = x !== undefined ? { x, y } : this._randomSpawn();
    const pos = kind === "parrot" ? this._resolveSpawn(raw.x, raw.y) : raw;
    const item = {
      id,
      kind,
      icon: iconPath(id),
      name,
      x: Math.min(88, Math.max(4, pos.x)),
      y: Math.min(72, Math.max(12, pos.y)),
      unit: "percent",
      scale: 1,
      rot: kind === "parrot" ? (Math.random() - 0.5) * 6 : (Math.random() - 0.5) * 16,
    };
    this._sceneData().items.push(item);
    this._renderStickers();
    if (kind === "parrot" && PARROT_PRESETS[id]) {
      const midi = PARROT_PRESETS[id].defaultMidi;
      this._playChirp(midi, id, 0.8, 200);
    }
    this._save();
  }

  _removeSticker(item) {
    const idx = this._sceneData().items.indexOf(item);
    if (idx === -1) return;
    this._sceneData().items.splice(idx, 1);
    this._renderStickers();
    this._save();
  }

  _crossfadeBg(url, instant = false) {
    if (!this.bgFront || !this.bgBack) return;
    if (url === this.currentBgUrl) return;

    const applyInstant = (targetUrl) => {
      this.bgFront.style.backgroundImage = `url("${targetUrl}")`;
      this.bgFront.classList.add("is-visible");
      this.bgBack.classList.remove("is-visible");
      this.currentBgUrl = targetUrl;
    };

    if (instant || !this.currentBgUrl) {
      applyInstant(url);
      return;
    }

    const img = new Image();
    img.onload = img.onerror = () => {
      const front = this.bgFront;
      const back = this.bgBack;
      back.style.backgroundImage = `url("${url}")`;
      back.classList.add("is-visible");
      front.classList.remove("is-visible");

      const finish = () => {
        if (this.currentBgUrl === url) return;
        front.style.backgroundImage = `url("${url}")`;
        front.classList.add("is-visible");
        back.classList.remove("is-visible");
        this.bgFront = back;
        this.bgBack = front;
        this.currentBgUrl = url;
      };

      back.addEventListener("transitionend", finish, { once: true });
    };
    img.src = url;
  }

  _applyScene(scene) {
    const theme = this.state.theme || "dawn";
    const url = sceneBg(scene, theme);
    this.canvas.dataset.scene = scene.id;
    this._crossfadeBg(url, !this.currentBgUrl);
    this.noteInput.placeholder = scene.notePlaceholder;
    this.sceneBtn.textContent = scene.name;
  }

  _applyTheme() {
    this.canvas.dataset.theme = this.state.theme || "dawn";
    this.themeBtn.textContent = this.state.theme === "dusk" ? "夜晚" : "清晨";
    this._applyScene(this._currentScene());
  }

  _renderPage() {
    this.dateInput.value = this.state.date || "";
    this.noteInput.value = this._sceneData().note || "";
    this.canvas.dataset.theme = this.state.theme || "dawn";
    this.themeBtn.textContent = this.state.theme === "dusk" ? "夜晚" : "清晨";
    this._applyScene(this._currentScene());
    this._renderStickers();
    this._syncPaletteLayout?.();
  }

  _renderStickers() {
    this.stickerLayer.innerHTML = "";

    for (const item of this._sceneData().items) {
      if (item.kind !== "parrot") continue;
      const el = document.createElement("div");
      el.className = `sticker on-canvas ${item.kind}`;
      el.dataset.id = item.id;
      el.style.left = `${item.x}%`;
      el.style.top = `${item.y}%`;
      el.style.transform = this._stickerTransform(item);
      el.innerHTML =
        `<img class="pixel-icon sticker-icon" src="${item.icon || iconPath(item.id)}" alt="${item.name || ""}">`;

      el.addEventListener("mousedown", (e) => this._startDrag(e, item, el));
      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._removeSticker(item);
      });
      el.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        if (item.kind === "parrot" && PARROT_PRESETS[item.id]) {
          this._selectParrot(PARROT_PRESETS[item.id]);
          this._playChirp(PARROT_PRESETS[item.id].defaultMidi, item.id, 0.85, 180);
        }
      });
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (item.kind === "parrot" && PARROT_PRESETS[item.id]) {
          this._selectParrot(PARROT_PRESETS[item.id]);
        }
      });

      this.stickerLayer.appendChild(el);
      this.stickerEls.set(item, el);
    }
  }

  _startDrag(e, item, el) {
    if (e.button !== 0) return;
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const cx = box.left + box.width / 2 - rect.left;
    const cy = box.top + box.height / 2 - rect.top;
    this.dragState = {
      item,
      el,
      offsetX: e.clientX - rect.left - cx,
      offsetY: e.clientY - rect.top - cy,
    };
    el.classList.add("dragging");
  }

  _bindCanvas() {
    window.addEventListener("mousemove", (e) => {
      if (!this.dragState) return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left - this.dragState.offsetX;
      const py = e.clientY - rect.top - this.dragState.offsetY;
      this.dragState.item.x = Math.min(90, Math.max(2, (px / rect.width) * 100));
      this.dragState.item.y = Math.min(74, Math.max(10, (py / rect.height) * 100));
      this.dragState.el.style.left = `${this.dragState.item.x}%`;
      this.dragState.el.style.top = `${this.dragState.item.y}%`;
      this.dragState.el.style.transform = this._stickerTransform(this.dragState.item);
    });

    window.addEventListener("mouseup", () => {
      if (this.dragState) {
        this.dragState.el.classList.remove("dragging");
        this.dragState = null;
        this._save();
      }
    });

    this.dateInput.addEventListener("change", () => {
      this.state.date = this.dateInput.value;
      this._save();
    });
    this.noteInput.addEventListener("input", () => {
      this._sceneData().note = this.noteInput.value;
      this._save();
    });

    this.canvas.addEventListener("click", (e) => {
      if (e.target.closest(".sticker.on-canvas")) return;
      if (this._canvasParrots().length === 0) return;

      this.tapCount += 1;
      clearTimeout(this.tapTimer);

      if (this.tapCount >= 3) {
        this.tapCount = 0;
        this.chorusCall();
        return;
      }

      this.tapTimer = setTimeout(() => {
        this.tapCount = 0;
      }, 450);
    });
  }

  _bindNav() {
    document.getElementById("btn-theme").addEventListener("click", () => {
      this.state.theme = this.state.theme === "dawn" ? "dusk" : "dawn";
      this._applyTheme();
      this._save();
    });
    document.getElementById("btn-scene").addEventListener("click", () => {
      this._syncNoteFromInput();
      const idx = SCENE_ORDER.indexOf(this._currentSceneId());
      this.state.scene = SCENE_ORDER[(idx + 1) % SCENE_ORDER.length];
      this._renderPage();
      this._renderStats();
      this._save();
    });
  }

  _save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  _load() {
    try {
      const raw =
        localStorage.getItem(STORAGE_KEY) ||
        localStorage.getItem("birdwatch-diary-v3") ||
        localStorage.getItem("birdwatch-diary-v2");
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        this.state = { ...this.state, ...parsed };
        if (!this.state.fx) this.state.fx = {};
        if (!this.state.fxParams) this.state.fxParams = {};
        return;
      }
      if (Array.isArray(parsed) && parsed.length) {
        const page = parsed[0];
        this.state = {
          date: page.date || "",
          theme: page.theme || "dawn",
          scene: page.scene || "camp",
          scenes: {
            camp: { note: page.note || "", items: page.items || [] },
            greenhouse: emptySceneData(),
            garden: emptySceneData(),
          },
          fx: {},
          fxParams: {},
        };
      }
    } catch (e) {
      console.warn("load failed", e);
    }
  }

  flashNoteBubble(midi) {
    const bubble = document.getElementById("note-bubble");
    bubble.textContent = midiLabel(midi);
    bubble.classList.add("show");
    clearTimeout(this._bubbleTimer);
    this._bubbleTimer = setTimeout(() => bubble.classList.remove("show"), 400);
  }
}

function midiLabel(midi) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  return `${names[midi % 12]}${Math.floor(midi / 12) - 1}`;
}
