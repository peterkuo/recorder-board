'use strict';

(() => {
  const STORAGE_KEY = 'recorder-board:state';
  const SCHEMA_VERSION = 1;
  const DEFAULT_NOTE_ID = 'F5';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const FEEDBACK_BASE = 'https://peterkuo.github.io/webApps/feedback/';
  const OTHER_APPS_URL = 'https://peterkuo.github.io/webApps/';

  const state = {
    lang: 'en',
    manualLang: '',
    system: 'baroque', // 'baroque' | 'german'
    mode: 'explore',   // 'explore' | 'quiz'
    noteId: DEFAULT_NOTE_ID,
    accPref: 'auto',   // 'auto' | 'sharp' | 'flat'
    holes: [1, 1, 1, 1, 1, 0, 1, 1],
    quizPool: 'basic',
    quizTargetId: 'F5',
    quizStreak: 0,
    quizBest: 0,
    quizChecked: false,
    quizSolved: false,
    quizDiffs: [],
    quizHintHole: -1
  };

  let audioCtx = null;
  let activeVoice = null;
  let toastTimer = null;

  // Global error escape hatch (never leave a dead white screen)
  function showErrorBanner() {
    const banner = document.getElementById('errorBanner');
    if (banner) banner.hidden = false;
  }
  window.addEventListener('error', showErrorBanner);
  window.addEventListener('unhandledrejection', showErrorBanner);

  // Safe storage wrapper (strictly getItem/setItem for history isolation)
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return;
      if (saved.manualLang && Object.hasOwn(messages, saved.manualLang)) {
        state.manualLang = saved.manualLang;
      }
      if (saved.system === 'baroque' || saved.system === 'german') {
        state.system = saved.system;
      }
      if (saved.accPref === 'auto' || saved.accPref === 'sharp' || saved.accPref === 'flat') {
        state.accPref = saved.accPref;
      }
      if (saved.quizPool === 'basic' || saved.quizPool === 'exam' || saved.quizPool === 'all') {
        state.quizPool = saved.quizPool;
      }
      if (Number.isInteger(saved.quizBest) && saved.quizBest >= 0 && saved.quizBest < 100000) {
        state.quizBest = saved.quizBest;
      }
      const note = resolveNote(saved.noteId);
      if (note) state.noteId = note.id;
    } catch {
      // Ignore corrupt or restricted storage and continue with safe defaults.
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        manualLang: state.manualLang,
        system: state.system,
        accPref: state.accPref,
        quizPool: state.quizPool,
        quizBest: state.quizBest,
        noteId: state.noteId
      }));
    } catch {
      // Safari private mode / quota exceeded must never crash the app.
    }
  }

  function applyHashParams() {
    try {
      const hash = (location.hash || '').replace(/^#/, '');
      if (!hash) return;
      const params = new URLSearchParams(hash);
      const sys = params.get('sys');
      if (sys === 'baroque' || sys === 'german') state.system = sys;
      const mode = params.get('mode');
      if (mode === 'explore' || mode === 'quiz') state.mode = mode;
      const note = resolveNote(params.get('note'));
      if (note) state.noteId = note.id;
      const pool = params.get('pool');
      if (pool === 'basic' || pool === 'exam' || pool === 'all') state.quizPool = pool;
    } catch {
      // Invalid hash values safely ignored.
    }
  }

  function dict() {
    return messages[state.lang] || messages.en;
  }

  function isQuizBusy() {
    return state.mode === 'quiz' && !state.quizSolved && state.holes.some(v => v !== 0);
  }
  window.isQuizBusy = isQuizBusy;

  // WebAudio soft wooden soprano recorder synthesis (zero silent keep-alive audio)
  function ensureAudio() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function stopActiveVoice(ctx) {
    if (!activeVoice) return;
    const prev = activeVoice;
    activeVoice = null;
    try {
      const now = ctx.currentTime;
      const cur = Math.max(0.0001, prev.master.gain.value || 0.0001);
      prev.master.gain.cancelScheduledValues(now);
      prev.master.gain.setValueAtTime(cur, now);
      prev.master.gain.linearRampToValueAtTime(0.0001, now + 0.025);
      const stopAt = now + 0.03;
      for (const node of prev.nodes) {
        try { node.stop(stopAt); } catch { /* already stopped */ }
      }
    } catch {
      // Ignore audio cleanup errors
    }
  }

  function playTone(midi, duration = 0.85, gainScale = 1) {
    try {
      const ctx = ensureAudio();
      if (!ctx) return;
      stopActiveVoice(ctx);
      const now = ctx.currentTime;
      const freq = noteFrequency(midi);
      const master = ctx.createGain();
      const peak = Math.min(0.24, 0.2 * gainScale);
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(peak, now + 0.042);
      master.gain.exponentialRampToValueAtTime(peak * 0.82, now + 0.14);
      master.gain.setValueAtTime(peak * 0.8, now + Math.max(0.16, duration - 0.14));
      master.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      // Gentle lowpass keeps high notes (C7/D7) sweet and never piercing
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(5200, freq * 3.2), now);
      filter.Q.setValueAtTime(0.7, now);
      filter.connect(master);
      master.connect(ctx.destination);

      // Pure sine fundamental + subtle woodwind 2nd/3rd harmonics
      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      g1.gain.setValueAtTime(0.92, now);
      osc1.connect(g1).connect(filter);

      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.setValueAtTime(midi >= 90 ? 0.06 : 0.12, now);
      osc2.connect(g2).connect(filter);

      const osc3 = ctx.createOscillator();
      const g3 = ctx.createGain();
      osc3.type = 'triangle';
      osc3.frequency.setValueAtTime(freq * 3, now);
      g3.gain.setValueAtTime(midi >= 88 ? 0.02 : 0.045, now);
      osc3.connect(g3).connect(filter);

      // Mild delayed vibrato for a natural human recorder tone
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(4.9, now);
      lfoGain.gain.setValueAtTime(0.0001, now);
      lfoGain.gain.linearRampToValueAtTime(freq * 0.0028, now + 0.25);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      // Soft tonguing breath transient ("tu-")
      const breathLen = Math.floor(ctx.sampleRate * 0.055);
      const buf = ctx.createBuffer(1, breathLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < breathLen; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / breathLen);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(4800, freq * 1.9), now);
      bp.Q.setValueAtTime(2.6, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.09 * gainScale, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      noise.connect(bp).connect(nGain).connect(master);

      const stopAt = now + duration + 0.03;
      osc1.start(now); osc2.start(now); osc3.start(now); lfo.start(now); noise.start(now);
      osc1.stop(stopAt); osc2.stop(stopAt); osc3.stop(stopAt); lfo.stop(stopAt);
      const voice = { master, nodes: [osc1, osc2, osc3, lfo, noise] };
      activeVoice = voice;
      osc1.onended = () => {
        if (activeVoice === voice) activeVoice = null;
      };
    } catch {
      // Audio playback errors must never interrupt visual interaction.
    }
  }

  function playSuccessChime() {
    try {
      const ctx = ensureAudio();
      if (!ctx) return;
      const t = ctx.currentTime;
      const notes = [84, 88]; // gentle C6 -> E6
      notes.forEach((midi, idx) => {
        const start = t + idx * 0.09;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(noteFrequency(midi), start);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.08, start + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
        osc.connect(g).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.26);
      });
    } catch {
      // Ignore audio errors
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && audioCtx && audioCtx.state === 'running') {
      audioCtx.suspend().catch(() => {});
    }
  });

  function showToast(text) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    try {
      if (typeof el.showPopover === 'function') {
        if (el.matches(':popover-open')) el.hidePopover();
        el.showPopover();
      }
    } catch {
      // Fallback for browsers without Popover API
    }
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('show');
      try {
        if (typeof el.hidePopover === 'function' && el.matches(':popover-open')) el.hidePopover();
      } catch {
        // Ignore
      }
    }, 1800);
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, String(v));
    }
    return node;
  }

  // Build safe DOM nodes for rich help text allowing only <strong> tags
  function renderRichText(target, html) {
    target.replaceChildren();
    const parts = String(html || '').split(/(<strong>[\s\S]*?<\/strong>)/g);
    for (const part of parts) {
      if (part.startsWith('<strong>') && part.endsWith('</strong>')) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(8, -9);
        target.append(strong);
      } else if (part) {
        target.append(document.createTextNode(part));
      }
    }
  }

  // Draw crisp treble staff with exact ledger lines & accidental symbol
  function renderStaff(svg, note) {
    svg.replaceChildren();
    // 5 staff lines: E4 (step 2) at y=94 up to F5 (step 10) at y=46 (12px per line gap = 6px per step)
    const bottomLineY = 94; // step 2 (E4)
    const stepToY = step => bottomLineY - (step - 2) * 6;

    // Background staff lines
    for (let i = 0; i < 5; i++) {
      const y = bottomLineY - i * 12;
      svg.append(svgEl('line', {
        x1: 18, y1: y, x2: 164, y2: y,
        stroke: '#5a5347', 'stroke-width': 1.25
      }));
    }

    // Minimal crisp Treble Clef SVG glyph (self-drawn vector, zero font dependence)
    const clef = svgEl('path', {
      d: 'M46 105 C42 108 36 106 36 101 C36 96 42 94 45 98 ' +
         'L42 40 C42 32 48 26 52 31 C56 36 50 47 42 54 ' +
         'C34 61 29 70 30 80 C31 90 40 94 48 91 C56 88 58 78 52 72 ' +
         'C47 67 39 70 38 77 C37 82 41 86 45 86',
      fill: 'none', stroke: '#2c2a24', 'stroke-width': 2.2,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    });
    svg.append(clef);
    svg.append(svgEl('circle', { cx: 39.5, cy: 103.5, r: 2.3, fill: '#2c2a24' }));

    if (!note) return;

    const pitch = formatPitch(note, state.accPref);
    const nx = 112;
    const ny = stepToY(pitch.step);
    const activeColor = state.system === 'german' ? '#8c5a3c' : '#4c6452';

    // Ledger lines below (C4 => step 0)
    for (let s = 0; s >= pitch.step; s -= 2) {
      const ly = stepToY(s);
      svg.append(svgEl('line', {
        x1: nx - 16, y1: ly, x2: nx + 16, y2: ly,
        stroke: '#5a5347', 'stroke-width': 1.4
      }));
    }
    // Ledger lines above (A5 => step 12, C6 => step 14)
    for (let s = 12; s <= pitch.step; s += 2) {
      const ly = stepToY(s);
      svg.append(svgEl('line', {
        x1: nx - 16, y1: ly, x2: nx + 16, y2: ly,
        stroke: '#5a5347', 'stroke-width': 1.4
      }));
    }

    // Accidental glyph
    if (pitch.accidental) {
      const accText = svgEl('text', {
        x: nx - 20, y: ny + 6,
        'text-anchor': 'middle',
        'font-size': 21,
        'font-weight': 700,
        fill: activeColor,
        'font-family': 'Georgia, serif'
      });
      accText.textContent = pitch.accidental;
      svg.append(accText);
    }

    // Stem direction: down when at or above middle line B4 (step >= 6)
    const stemDown = pitch.step >= 6;
    const sx = stemDown ? nx - 7.8 : nx + 7.8;
    const sy2 = stemDown ? ny + 34 : ny - 34;
    svg.append(svgEl('line', {
      x1: sx, y1: ny, x2: sx, y2: sy2,
      stroke: activeColor, 'stroke-width': 2, 'stroke-linecap': 'round'
    }));

    // Notehead (tilted quarter-note ellipse)
    svg.append(svgEl('ellipse', {
      cx: nx, cy: ny, rx: 9.2, ry: 6.4,
      transform: `rotate(-18 ${nx} ${ny})`,
      fill: activeColor
    }));
  }

  function renderHoleShape(group, cx, cy, r, val, clipPrefix, isSmall) {
    const stroke = '#3b2e1e';
    const closedFill = '#2a251e';
    const openFill = '#fbf7ed';

    if (val === 1) {
      group.append(svgEl('circle', {
        cx, cy, r, fill: closedFill, stroke, 'stroke-width': isSmall ? 1.5 : 1.9,
        class: 'hole-ring'
      }));
    } else if (val === 0) {
      group.append(svgEl('circle', {
        cx, cy, r, fill: openFill, stroke, 'stroke-width': isSmall ? 1.5 : 1.9,
        class: 'hole-ring'
      }));
    } else {
      // Half-hole: cleanly split vertical half (left closed, right open)
      const clipId = clipPrefix;
      const defs = document.getElementById('recorderSvg').querySelector('defs');
      let clip = defs.querySelector('#' + clipId);
      if (clip) clip.remove();
      clip = svgEl('clipPath', { id: clipId });
      clip.append(svgEl('rect', { x: cx - r - 1, y: cy - r - 1, width: r + 1, height: (r + 1) * 2 }));
      defs.append(clip);

      group.append(svgEl('circle', {
        cx, cy, r, fill: openFill, stroke, 'stroke-width': isSmall ? 1.5 : 1.9,
        class: 'hole-ring'
      }));
      group.append(svgEl('circle', {
        cx, cy, r: r - 0.6, fill: closedFill, 'clip-path': `url(#${clipId})`
      }));
      group.append(svgEl('line', {
        x1: cx, y1: cy - r + 0.8, x2: cx, y2: cy + r - 0.8,
        stroke, 'stroke-width': 1.2
      }));
    }
  }

  function stateLabel(val) {
    const t = dict();
    if (val === 1) return t.holeStateClosed;
    if (val === 0.5) return t.holeStateHalf;
    return t.holeStateOpen;
  }

  function renderRecorder() {
    const t = dict();
    const layer = document.getElementById('holesLayer');
    const stamp = document.getElementById('recorderStamp');
    stamp.textContent = state.system === 'german' ? 'G' : 'B';

    document.getElementById('labelBackThumb').textContent = t.backThumb;
    document.getElementById('labelLeftHand').textContent = t.leftHand;
    document.getElementById('labelRightHand').textContent = t.rightHand;

    layer.replaceChildren();
    const diffSet = new Set(state.mode === 'quiz' && state.quizChecked ? state.quizDiffs.map(d => d.index) : []);

    for (const meta of HOLE_META) {
      const val = state.holes[meta.index];
      const cx = meta.index === 0 ? 50 : 130;
      const cy = meta.y;
      const isThumb = meta.index === 0;
      const r = isThumb ? 15 : 11.5;

      const g = svgEl('g', {
        class: 'hole-btn',
        role: 'button',
        tabindex: '0',
        'data-hole': String(meta.index),
        'aria-label': `#${meta.index}: ${stateLabel(val)}`
      });

      // Invisible generous touch hit target (>= 44px even at mobile compact scale)
      g.append(svgEl('circle', { cx, cy, r: isThumb ? 33 : 31, class: 'hole-hit' }));
      g.append(svgEl('circle', { cx, cy, r: isThumb ? 20 : 16.5, class: 'hole-focus' }));

      if (meta.double) {
        // Real double hole: left sub-hole + right sub-hole
        const subR = 7.4;
        const leftClosed = val >= 0.5 ? 1 : 0;
        const rightClosed = val === 1 ? 1 : 0;
        g.append(svgEl('circle', {
          cx: cx - 7.8, cy, r: subR,
          fill: leftClosed ? '#2a251e' : '#fbf7ed',
          stroke: '#3b2e1e', 'stroke-width': 1.7, class: 'hole-ring'
        }));
        g.append(svgEl('circle', {
          cx: cx + 7.8, cy, r: subR,
          fill: rightClosed ? '#2a251e' : '#fbf7ed',
          stroke: '#3b2e1e', 'stroke-width': 1.7, class: 'hole-ring'
        }));
      } else {
        renderHoleShape(g, cx, cy, r, val, `half-clip-${meta.index}`, false);
      }

      // Highlight ring for quiz errors or hints
      if (diffSet.has(meta.index)) {
        g.append(svgEl('circle', { cx, cy, r: isThumb ? 21 : 19, class: 'hole-diff-ring' }));
      } else if (state.mode === 'quiz' && state.quizHintHole === meta.index) {
        g.append(svgEl('circle', { cx, cy, r: isThumb ? 21 : 19, class: 'hole-hint-ring' }));
      }

      // Small hole number outside the hole
      const numLabel = svgEl('text', {
        x: isThumb ? cx : 84,
        y: isThumb ? cy + 36 : cy + 4,
        'text-anchor': isThumb ? 'middle' : 'end',
        class: 'hole-num'
      });
      numLabel.textContent = String(meta.index);
      g.append(numLabel);

      // Click / keyboard toggle
      g.addEventListener('click', () => onHoleToggle(meta.index));
      g.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onHoleToggle(meta.index);
        }
      });

      layer.append(g);
    }
  }

  function onHoleToggle(index) {
    const meta = HOLE_META[index];
    const cur = state.holes[index];
    let next;
    if (meta.canHalf) {
      // 0 -> 1 -> 0.5 -> 0
      next = cur === 0 ? 1 : cur === 1 ? 0.5 : 0;
    } else {
      next = cur === 0 ? 1 : 0;
    }
    state.holes[index] = next;

    if (state.mode === 'explore') {
      const matched = findNotesByFingering(state.holes, state.system);
      if (matched.length) {
        state.noteId = matched[0].id;
        saveState();
        playTone(matched[0].midi, 0.72);
      }
      renderAll();
    } else {
      // Quiz mode: clear previous feedback mark for adjusted hole
      state.quizChecked = false;
      state.quizSolved = false;
      state.quizDiffs = [];
      state.quizHintHole = -1;
      document.getElementById('quizFeedback').textContent = '';
      document.getElementById('quizFeedback').className = 'quiz-feedback';
      renderRecorder();
    }
  }

  function selectNote(noteId, shouldPlay = true) {
    const note = resolveNote(noteId);
    if (!note) return;
    state.noteId = note.id;
    state.holes = note[state.system].slice();
    saveState();
    renderAll();
    if (shouldPlay) playTone(note.midi, 0.85);
  }

  function renderNoteButtons() {
    const naturalBox = document.getElementById('naturalKeys');
    const accBox = document.getElementById('accidentalKeys');
    naturalBox.replaceChildren();
    accBox.replaceChildren();

    const matched = findNotesByFingering(state.holes, state.system);
    const activeId = matched.length ? matched[0].id : null;

    for (const note of RECORDER_NOTES) {
      const pitch = formatPitch(note, state.accPref);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'note-key' + (note.acc ? ' acc-key' : '') + (note.diff ? ' is-diff' : '') + (note.exam ? ' is-exam' : '');
      btn.setAttribute('aria-pressed', activeId === note.id ? 'true' : 'false');
      if (note.diff) btn.title = dict().diffBadge;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'k-name';
      nameSpan.textContent = pitch.name;

      const solSpan = document.createElement('span');
      solSpan.className = 'k-sol';
      solSpan.textContent = pitch.solfege;

      btn.append(nameSpan, solSpan);
      btn.addEventListener('click', () => selectNote(note.id, true));

      if (note.acc) accBox.append(btn);
      else naturalBox.append(btn);
    }
  }

  function renderEnharmonicBtn() {
    const btn = document.getElementById('enharmonicBtn');
    if (!btn) return;
    const isLocked = state.accPref !== 'auto';
    btn.textContent = state.accPref === 'sharp' ? '♯' : state.accPref === 'flat' ? '♭' : '♯ / ♭';
    btn.setAttribute('aria-pressed', isLocked ? 'true' : 'false');
    const modeName = state.accPref === 'sharp' ? '♯' : state.accPref === 'flat' ? '♭' : dict().auto;
    btn.setAttribute('aria-label', `${dict().enharmonicToggle}: ${modeName}`);
    btn.title = `${dict().enharmonicToggle}: ${modeName}`;
  }

  function renderExploreReadout() {
    const t = dict();
    const matched = findNotesByFingering(state.holes, state.system);
    const note = matched.length ? matched[0] : null;
    const customHint = document.getElementById('customHint');
    const diffBadge = document.getElementById('diffBadge');
    const examBadge = document.getElementById('examBadge');
    const playBtn = document.getElementById('playBtn');

    if (note) {
      const pitch = formatPitch(note, state.accPref);
      document.getElementById('noteName').textContent = pitch.name;
      document.getElementById('noteSolfege').textContent = pitch.solfege;
      document.getElementById('noteWritten').textContent = `${t.writtenPrefix} ${pitch.writtenName}`;
      document.getElementById('noteFreq').textContent = `${Math.round(noteFrequency(note.midi))} Hz`;
      diffBadge.hidden = !note.diff;
      examBadge.hidden = !note.exam;
      customHint.hidden = true;
      if (playBtn) playBtn.disabled = false;
      renderStaff(document.getElementById('staffSvg'), note);
    } else {
      document.getElementById('noteName').textContent = '—';
      document.getElementById('noteSolfege').textContent = t.customFingering;
      document.getElementById('noteWritten').textContent = `${t.soundingPrefix}: —`;
      document.getElementById('noteFreq').textContent = '— Hz';
      diffBadge.hidden = true;
      examBadge.hidden = true;
      customHint.hidden = false;
      if (playBtn) playBtn.disabled = true;
      renderStaff(document.getElementById('staffSvg'), null);
    }
    renderEnharmonicBtn();
    renderNoteButtons();
  }

  function pickNextQuizNote(avoidId = '') {
    const pool = getQuizPool(state.quizPool);
    const candidates = pool.length > 1 ? pool.filter(n => n.id !== avoidId) : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    state.quizTargetId = chosen.id;
    state.holes = [0, 0, 0, 0, 0, 0, 0, 0];
    state.quizChecked = false;
    state.quizSolved = false;
    state.quizDiffs = [];
    state.quizHintHole = -1;
    const fb = document.getElementById('quizFeedback');
    fb.textContent = '';
    fb.className = 'quiz-feedback';
    renderAll();
  }

  function actionWord(val) {
    const t = dict();
    if (val === 1) return t.quizHoleClose;
    if (val === 0.5) return t.quizHoleHalf;
    return t.quizHoleOpen;
  }

  function renderQuizPanel() {
    const t = dict();
    const note = resolveNote(state.quizTargetId) || getQuizPool(state.quizPool)[0];
    const pitch = formatPitch(note, state.accPref);
    document.getElementById('quizNoteName').textContent = pitch.name;
    document.getElementById('quizSolfege').textContent = pitch.solfege;
    document.getElementById('quizWritten').textContent = `${t.writtenPrefix} ${pitch.writtenName}`;
    document.getElementById('quizDiffBadge').hidden = !note.diff;
    document.getElementById('quizPool').value = state.quizPool;
    document.getElementById('quizStreakNum').textContent = String(state.quizStreak);
    document.getElementById('quizBestNum').textContent = String(state.quizBest);
    renderStaff(document.getElementById('quizStaffSvg'), note);
  }

  function checkQuizAnswer() {
    const t = dict();
    const note = resolveNote(state.quizTargetId);
    if (!note) return;
    const expected = note[state.system];
    const diffs = compareFingering(state.holes, expected);
    const fb = document.getElementById('quizFeedback');

    state.quizChecked = true;
    state.quizDiffs = diffs;

    if (diffs.length === 0) {
      if (!state.quizSolved) {
        state.quizSolved = true;
        state.quizStreak += 1;
        if (state.quizStreak > state.quizBest) state.quizBest = state.quizStreak;
        saveState();
      }
      fb.textContent = `${t.quizCorrect} ${formatPitch(note, state.accPref).name}`;
      fb.className = 'quiz-feedback is-ok';
      playTone(note.midi, 0.78);
      setTimeout(() => playSuccessChime(), 160);
    } else {
      state.quizStreak = 0;
      const summary = diffs.slice(0, 3).map(d => `#${d.index} ${actionWord(d.expected)}`).join(' · ');
      fb.textContent = `${t.quizTryAgain} ${summary}${diffs.length > 3 ? ' …' : ''}`;
      fb.className = 'quiz-feedback is-warn';
    }
    renderQuizPanel();
    renderRecorder();
  }

  function giveQuizHint() {
    const t = dict();
    const note = resolveNote(state.quizTargetId);
    if (!note) return;
    const diffs = compareFingering(state.holes, note[state.system]);
    const fb = document.getElementById('quizFeedback');
    if (diffs.length === 0) {
      fb.textContent = t.quizHintDone;
      fb.className = 'quiz-feedback is-ok';
      state.quizHintHole = -1;
    } else {
      const curIdx = diffs.findIndex(d => d.index === state.quizHintHole);
      const nextDiff = diffs[(curIdx + 1) % diffs.length];
      state.quizHintHole = nextDiff.index;
      fb.textContent = t.quizHintMsg
        .replace('{n}', String(nextDiff.index))
        .replace('{action}', actionWord(nextDiff.expected));
      fb.className = 'quiz-feedback';
    }
    renderRecorder();
  }

  function renderVersionCredit() {
    const el = document.getElementById('version');
    if (!el) return;
    const ver = typeof RELEASE === 'string' ? RELEASE : 'v001';
    el.replaceChildren();
    el.append(document.createTextNode(`${ver} · Beta `));
    const tail = document.createElement('span');
    tail.className = 'credit-tail';
    tail.textContent = 'by TaiOne';
    el.append(tail);
  }

  function updateLinks() {
    const ver = typeof RELEASE === 'string' ? RELEASE : 'v001';
    const fb = document.getElementById('feedback');
    if (fb) {
      fb.setAttribute('href', `${FEEDBACK_BASE}?app=recorder-board&v=${encodeURIComponent(ver)}&lang=${encodeURIComponent(state.lang)}`);
    }
    const other = document.getElementById('otherApps');
    if (other) {
      other.setAttribute('href', OTHER_APPS_URL);
      other.setAttribute('aria-label', `${dict().otherApps}`);
    }
  }

  function applyLanguage() {
    const t = dict();
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', t.appDesc);

    for (const el of document.querySelectorAll('[data-text]')) {
      const key = el.dataset.text;
      if (t[key]) el.textContent = t[key];
    }
    for (const el of document.querySelectorAll('[data-rich]')) {
      const key = el.dataset.rich;
      if (t[key]) renderRichText(el, t[key]);
    }
    for (const el of document.querySelectorAll('[data-aria-label]')) {
      const key = el.dataset.ariaLabel;
      if (t[key]) el.setAttribute('aria-label', t[key]);
    }

    document.getElementById('help').setAttribute('aria-label', t.help);
    document.getElementById('close').setAttribute('aria-label', t.close);
    document.getElementById('language').setAttribute('aria-label', t.language);

    const sel = document.getElementById('language');
    if (sel.options.length === 0) {
      const autoOpt = document.createElement('option');
      autoOpt.value = '';
      sel.append(autoOpt);
      for (const [code, entry] of Object.entries(messages)) {
        const opt = document.createElement('option');
        opt.value = code;
        opt.textContent = entry.name;
        sel.append(opt);
      }
    }
    sel.options[0].textContent = t.auto;
    sel.value = state.manualLang;

    updateLinks();
    renderVersionCredit();
    renderAll();
  }

  function renderAll() {
    document.body.classList.toggle('sys-german', state.system === 'german');
    document.getElementById('sysBaroque').setAttribute('aria-pressed', state.system === 'baroque' ? 'true' : 'false');
    document.getElementById('sysGerman').setAttribute('aria-pressed', state.system === 'german' ? 'true' : 'false');
    document.getElementById('modeExplore').setAttribute('aria-pressed', state.mode === 'explore' ? 'true' : 'false');
    document.getElementById('modeQuiz').setAttribute('aria-pressed', state.mode === 'quiz' ? 'true' : 'false');

    const isQuiz = state.mode === 'quiz';
    document.getElementById('explorePanel').hidden = isQuiz;
    document.getElementById('quizPanel').hidden = !isQuiz;

    renderRecorder();
    if (isQuiz) renderQuizPanel();
    else renderExploreReadout();
  }

  function buildShareUrl() {
    const base = location.origin && location.origin !== 'null'
      ? location.origin + location.pathname
      : 'https://peterkuo.github.io/recorder-board/';
    const params = new URLSearchParams();
    params.set('sys', state.system);
    params.set('mode', state.mode);
    params.set('note', state.mode === 'quiz' ? state.quizTargetId : state.noteId);
    if (state.mode === 'quiz') params.set('pool', state.quizPool);
    return `${base}#${params.toString()}`;
  }

  function buildShareText() {
    const t = dict();
    const sysLabel = state.system === 'german' ? t.german : t.baroque;
    const note = resolveNote(state.mode === 'quiz' ? state.quizTargetId : state.noteId);
    const pitch = note ? formatPitch(note, state.accPref) : null;
    const modeTag = state.mode === 'quiz' ? ` · ${t.modeQuiz}` : '';
    const notePart = pitch ? ` — ${pitch.name} (${pitch.solfege})` : '';
    return {
      text: `${t.appTitle} · ${sysLabel}${modeTag}${notePart}`,
      noteName: pitch ? pitch.name : ''
    };
  }

  async function handleShare() {
    const url = buildShareUrl();
    const title = dict().appTitle;
    const { text, noteName } = buildShareText();
    const copiedMsg = noteName ? `${dict().copied} (${noteName})` : dict().copied;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    const payload = `${text}\n${url}`;
    try {
      await navigator.clipboard.writeText(payload);
      showToast(copiedMsg);
    } catch {
      // Fallback copy via temporary textarea
      try {
        const tmp = document.createElement('textarea');
        tmp.value = payload;
        tmp.setAttribute('readonly', '');
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.append(tmp);
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
        showToast(copiedMsg);
      } catch {
        showToast(dict().copyFailed);
      }
    }
  }

  function stepNote(delta) {
    const idx = RECORDER_NOTES.findIndex(n => n.id === state.noteId);
    const nextIdx = Math.max(0, Math.min(RECORDER_NOTES.length - 1, (idx < 0 ? 0 : idx) + delta));
    selectNote(RECORDER_NOTES[nextIdx].id, true);
  }

  function initEvents() {
    const dialog = document.querySelector('dialog');
    document.getElementById('help').addEventListener('click', () => dialog.showModal());
    const errBanner = document.getElementById('errorReload');
    errBanner.addEventListener('click', () => {
      window.location.assign(window.location.href);
    });

    document.getElementById('language').addEventListener('change', e => {
      state.manualLang = e.target.value;
      state.lang = state.manualLang || detectLanguage(navigator.languages, navigator.language);
      saveState();
      applyLanguage();
    });

    document.getElementById('sysBaroque').addEventListener('click', () => {
      if (state.system === 'baroque') return;
      state.system = 'baroque';
      if (state.mode === 'explore') {
        const n = resolveNote(state.noteId);
        if (n) state.holes = n.baroque.slice();
      } else {
        state.quizChecked = false;
        state.quizDiffs = [];
        state.quizHintHole = -1;
      }
      saveState();
      renderAll();
    });

    document.getElementById('sysGerman').addEventListener('click', () => {
      if (state.system === 'german') return;
      state.system = 'german';
      if (state.mode === 'explore') {
        const n = resolveNote(state.noteId);
        if (n) state.holes = n.german.slice();
      } else {
        state.quizChecked = false;
        state.quizDiffs = [];
        state.quizHintHole = -1;
      }
      saveState();
      renderAll();
    });

    document.getElementById('modeExplore').addEventListener('click', () => {
      if (state.mode === 'explore') return;
      state.mode = 'explore';
      const n = resolveNote(state.noteId);
      if (n) state.holes = n[state.system].slice();
      renderAll();
    });

    document.getElementById('modeQuiz').addEventListener('click', () => {
      if (state.mode === 'quiz') return;
      state.mode = 'quiz';
      pickNextQuizNote('');
    });

    document.getElementById('shareBtn').addEventListener('click', handleShare);

    document.getElementById('clearHolesBtn').addEventListener('click', () => {
      state.holes = [0, 0, 0, 0, 0, 0, 0, 0];
      state.quizChecked = false;
      state.quizDiffs = [];
      state.quizHintHole = -1;
      if (state.mode === 'quiz') {
        document.getElementById('quizFeedback').textContent = '';
        document.getElementById('quizFeedback').className = 'quiz-feedback';
      }
      renderAll();
    });

    document.getElementById('playBtn').addEventListener('click', () => {
      const matched = findNotesByFingering(state.holes, state.system);
      if (matched[0]) playTone(matched[0].midi, 0.9);
    });

    document.getElementById('enharmonicBtn').addEventListener('click', () => {
      state.accPref = state.accPref === 'auto' ? 'sharp' : state.accPref === 'sharp' ? 'flat' : 'auto';
      saveState();
      renderAll();
      const modeName = state.accPref === 'sharp' ? '♯' : state.accPref === 'flat' ? '♭' : dict().auto;
      showToast(`${dict().enharmonicToggle}: ${modeName}`);
    });

    document.getElementById('prevNoteBtn').addEventListener('click', () => stepNote(-1));
    document.getElementById('nextNoteBtn').addEventListener('click', () => stepNote(1));

    document.getElementById('quizPool').addEventListener('change', e => {
      const val = e.target.value;
      if (val === 'basic' || val === 'exam' || val === 'all') {
        state.quizPool = val;
        saveState();
        pickNextQuizNote(state.quizTargetId);
      }
    });
    document.getElementById('quizCheckBtn').addEventListener('click', checkQuizAnswer);
    document.getElementById('quizHintBtn').addEventListener('click', giveQuizHint);
    document.getElementById('quizListenBtn').addEventListener('click', () => {
      const n = resolveNote(state.quizTargetId);
      if (n) playTone(n.midi, 0.9);
    });
    document.getElementById('quizNextBtn').addEventListener('click', () => pickNextQuizNote(state.quizTargetId));

    // Keyboard shortcuts (ignored while typing inside controls)
    document.addEventListener('keydown', e => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '?' && !dialog.open) {
        e.preventDefault();
        dialog.showModal();
        return;
      }
      if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
      if (state.mode === 'explore') {
        if (e.key === 'ArrowLeft') { e.preventDefault(); stepNote(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepNote(1); }
        else if (e.key === ' ' && tag !== 'BUTTON' && e.target?.getAttribute?.('role') !== 'button') {
          e.preventDefault();
          const matched = findNotesByFingering(state.holes, state.system);
          if (matched[0]) playTone(matched[0].midi, 0.9);
        }
      } else if (state.mode === 'quiz') {
        if (e.key >= '0' && e.key <= '7') {
          e.preventDefault();
          onHoleToggle(Number(e.key));
        } else if (e.key === ' ' && tag !== 'BUTTON' && e.target?.getAttribute?.('role') !== 'button') {
          e.preventDefault();
          const n = resolveNote(state.quizTargetId);
          if (n) playTone(n.midi, 0.9);
        } else if (e.key === 'Enter' && tag !== 'BUTTON' && e.target?.getAttribute?.('role') !== 'button') {
          e.preventDefault();
          if (state.quizSolved) pickNextQuizNote(state.quizTargetId);
          else checkQuizAnswer();
        }
      }
    });
  }

  function init() {
    loadState();
    applyHashParams();

    const params = new URLSearchParams(location.search);
    const urlLang = matchLanguage(params.get('lang'));
    state.lang = urlLang || state.manualLang || detectLanguage(navigator.languages, navigator.language);

    const startNote = resolveNote(state.noteId) || resolveNote(DEFAULT_NOTE_ID);
    state.noteId = startNote.id;
    state.holes = startNote[state.system].slice();

    if (state.mode === 'quiz') {
      const pool = getQuizPool(state.quizPool);
      state.quizTargetId = pool.some(n => n.id === state.noteId) ? state.noteId : pool[0].id;
      state.holes = [0, 0, 0, 0, 0, 0, 0, 0];
    }

    initEvents();
    applyLanguage();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
