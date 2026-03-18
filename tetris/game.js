// ═══════════════════════════════════════════════
//  TETRIS — Complete Web Game
//  8-bit SFX · Smooth Animations · Rewind (hold R)
// ═══════════════════════════════════════════════

(() => {
  'use strict';

  // ── Constants ──
  const COLS = 10;
  const ROWS = 20;
  const BLOCK = 36;
  const PREVIEW_BLOCK = 22;
  const NEXT_COUNT = 3;
  const LOCK_DELAY = 500;
  const MAX_LOCK_RESETS = 15;
  const DAS_DELAY = 170;
  const ARR_DELAY = 50;
  const SOFT_DROP_SPEED = 50;
  const SNAPSHOT_EVERY_N_FRAMES = 3; // capture snapshot every N rAF frames
  const MAX_HISTORY = 1200;           // ~60s of snapshots at 20/s

  const POINTS = {
    single: 100, double: 300, triple: 500, tetris: 800,
    softDrop: 1, hardDrop: 2,
  };

  const LEVEL_SPEEDS = [
    800, 720, 630, 550, 470, 380, 300, 220, 150, 100,
    80, 70, 60, 50, 40, 30, 25, 20, 15, 10,
  ];

  // Tetromino definitions
  const PIECES = {
    I: {
      color: '#00e5ff',
      states: [
        [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
        [[0,0,1,0],[0,0,1,0],[0,0,1,0],[0,0,1,0]],
        [[0,0,0,0],[0,0,0,0],[1,1,1,1],[0,0,0,0]],
        [[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],
      ],
    },
    O: {
      color: '#ffea00',
      states: [
        [[0,1,1,0],[0,1,1,0],[0,0,0,0],[0,0,0,0]],
        [[0,1,1,0],[0,1,1,0],[0,0,0,0],[0,0,0,0]],
        [[0,1,1,0],[0,1,1,0],[0,0,0,0],[0,0,0,0]],
        [[0,1,1,0],[0,1,1,0],[0,0,0,0],[0,0,0,0]],
      ],
    },
    T: {
      color: '#d500f9',
      states: [
        [[0,1,0],[1,1,1],[0,0,0]],
        [[0,1,0],[0,1,1],[0,1,0]],
        [[0,0,0],[1,1,1],[0,1,0]],
        [[0,1,0],[1,1,0],[0,1,0]],
      ],
    },
    S: {
      color: '#76ff03',
      states: [
        [[0,1,1],[1,1,0],[0,0,0]],
        [[0,1,0],[0,1,1],[0,0,1]],
        [[0,0,0],[0,1,1],[1,1,0]],
        [[1,0,0],[1,1,0],[0,1,0]],
      ],
    },
    Z: {
      color: '#ff1744',
      states: [
        [[1,1,0],[0,1,1],[0,0,0]],
        [[0,0,1],[0,1,1],[0,1,0]],
        [[0,0,0],[1,1,0],[0,1,1]],
        [[0,1,0],[1,1,0],[1,0,0]],
      ],
    },
    L: {
      color: '#ff9100',
      states: [
        [[0,0,1],[1,1,1],[0,0,0]],
        [[0,1,0],[0,1,0],[0,1,1]],
        [[0,0,0],[1,1,1],[1,0,0]],
        [[1,1,0],[0,1,0],[0,1,0]],
      ],
    },
    J: {
      color: '#2979ff',
      states: [
        [[1,0,0],[1,1,1],[0,0,0]],
        [[0,1,1],[0,1,0],[0,1,0]],
        [[0,0,0],[1,1,1],[0,0,1]],
        [[0,1,0],[0,1,0],[1,1,0]],
      ],
    },
  };

  const WALL_KICKS = {
    normal: {
      '0>1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
      '1>0': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
      '1>2': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
      '2>1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
      '2>3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
      '3>2': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
      '3>0': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
      '0>3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
    },
    I: {
      '0>1': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
      '1>0': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
      '1>2': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
      '2>1': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
      '2>3': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
      '3>2': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
      '3>0': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
      '0>3': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
    },
  };

  const PIECE_NAMES = Object.keys(PIECES);

  // ── DOM refs ──
  const boardCanvas = document.getElementById('board');
  const boardCtx = boardCanvas.getContext('2d');
  const holdCanvas = document.getElementById('hold-canvas');
  const holdCtx = holdCanvas.getContext('2d');
  const nextCanvas = document.getElementById('next-canvas');
  const nextCtx = nextCanvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const linesEl = document.getElementById('lines');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayMessage = document.getElementById('overlay-message');
  const rewindIndicator = document.getElementById('rewind-indicator');
  const musicIndicator = document.getElementById('music-indicator');

  // ── Game State ──
  let board = [];
  let currentPiece = null;
  let holdPiece = null;
  let canHold = true;
  let bag = [];
  let nextQueue = [];
  let score = 0;
  let level = 1;
  let totalLines = 0;
  let gameState = 'idle';
  let lastDrop = 0;
  let lockTimer = null;
  let lockResets = 0;
  let animFrame = null;
  let musicMuted = false;

  // DAS
  let dasDirection = null;
  let dasTimer = null;
  let arrTimer = null;

  // Soft drop
  let softDropping = false;

  // ═══════════════════════════════════════════════
  //  8-BIT AUDIO ENGINE
  // ═══════════════════════════════════════════════
  let audioCtx = null;

  function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  // Play a single 8-bit note with sharp attack envelope
  function playNote(freq, duration, type = 'square', volume = 0.06, delay = 0) {
    try {
      const ctx = getAudioCtx();
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);

      // 8-bit envelope: instant attack, sustain, quick cut
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.005);
      gain.gain.setValueAtTime(volume, t + duration * 0.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration);
    } catch (_) {}
  }

  // Fast arpeggio
  function playArpeggio(notes, noteLen, type = 'square', volume = 0.06) {
    notes.forEach((freq, i) => {
      playNote(freq, noteLen, type, volume, i * noteLen * 0.75);
    });
  }

  // White noise burst for percussion
  function playNoise(duration, volume = 0.04) {
    try {
      const ctx = getAudioCtx();
      const len = ctx.sampleRate * duration;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start();
    } catch (_) {}
  }

  const sfx = {
    move: () => {
      playNote(392, 0.04, 'square', 0.04);
    },
    rotate: () => {
      playArpeggio([523, 659], 0.04, 'square', 0.05);
    },
    drop: () => {
      // Descending pitch sweep
      try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.07, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } catch (_) {}
      playNoise(0.06, 0.05);
    },
    lock: () => {
      playNote(196, 0.08, 'triangle', 0.06);
      playNoise(0.04, 0.03);
    },
    clear: () => {
      playArpeggio([523, 659, 784, 1047], 0.06, 'square', 0.07);
    },
    tetris: () => {
      playArpeggio([523, 659, 784, 1047, 1319, 1568], 0.07, 'square', 0.08);
      setTimeout(() => playNote(2093, 0.25, 'square', 0.06), 320);
    },
    hold: () => {
      playArpeggio([440, 554], 0.04, 'triangle', 0.05);
    },
    levelUp: () => {
      playArpeggio([523, 659, 784, 1047], 0.08, 'square', 0.06);
      setTimeout(() => playArpeggio([587, 740, 880, 1175], 0.08, 'square', 0.06), 250);
    },
    gameOver: () => {
      playArpeggio([440, 415, 370, 330, 294, 262, 247, 220], 0.12, 'sawtooth', 0.07);
    },
    rewind: () => {
      try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(120 + Math.random() * 200, ctx.currentTime);
        osc.frequency.setValueAtTime(400 + Math.random() * 400, ctx.currentTime + 0.02);
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
      } catch (_) {}
    },
  };

  // ═══════════════════════════════════════════════
  //  8-BIT BACKGROUND MUSIC
  // ═══════════════════════════════════════════════

  // BPM & beat helpers
  const BGM_BPM = 168;
  const BEAT = 60 / BGM_BPM; // seconds per quarter-note (~0.357s)

  // Note frequencies (Hz). 0 = rest.
  const N = {
    A2:110, E3:165, G3:196, A3:220, B3:247, C4:262, D4:294, E4:330, G4:392,
    A4:440, B4:494, C5:523, D5:587, E5:659, F5:698, G5:784, A5:880, _:0,
  };

  // Each track: array of [freq, beats] pairs.
  // Total duration must be equal across all tracks for seamless looping.
  // 32 bars × 4 beats = 128 beats total.

  const BGM_MELODY = [
    // === Part A (bars 1-8) ===
    N.E5,0.5, N.E5,0.5, N.D5,0.5, N.C5,0.5,
    N.B4,0.5, N.B4,0.5, N.C5,0.5, N.D5,0.5,
    N.E5,0.5, N.D5,0.5, N.C5,0.5, N.B4,0.5,
    N.A4,1.0, N._,1.0,
    N.C5,0.5, N.C5,0.5, N.B4,0.5, N.A4,0.5,
    N.G4,0.5, N.A4,0.5, N.B4,0.5, N.C5,0.5,
    N.D5,0.5, N.C5,0.5, N.B4,0.5, N.A4,0.5,
    N.E5,1.0, N._,1.0,
    // === Part B (bars 9-16) ===
    N.G5,0.5, N.F5,0.5, N.E5,0.5, N.D5,0.5,
    N.C5,0.5, N.B4,0.5, N.C5,0.5, N.D5,0.5,
    N.E5,0.5, N.D5,0.5, N.E5,0.5, N.G5,0.5,
    N.A5,1.0, N._,1.0,
    N.G5,0.5, N.E5,0.5, N.D5,0.5, N.C5,0.5,
    N.B4,0.5, N.A4,0.5, N.B4,0.5, N.C5,0.5,
    N.D5,0.5, N.E5,0.5, N.C5,0.5, N.A4,0.5,
    N.A4,1.5, N._,0.5,
    // === Part A reprise (bars 17-24) ===
    N.E5,0.5, N.E5,0.5, N.D5,0.5, N.C5,0.5,
    N.B4,0.5, N.B4,0.5, N.C5,0.5, N.D5,0.5,
    N.E5,0.5, N.D5,0.5, N.C5,0.5, N.B4,0.5,
    N.A4,1.0, N._,1.0,
    N.C5,0.5, N.C5,0.5, N.B4,0.5, N.A4,0.5,
    N.G4,0.5, N.A4,0.5, N.B4,0.5, N.C5,0.5,
    N.D5,0.5, N.C5,0.5, N.B4,0.5, N.A4,0.5,
    N.E5,1.0, N._,1.0,
    // === Part C (bars 25-32) ===
    N.A5,0.5, N.G5,0.5, N.A5,0.5, N.G5,0.5,
    N.F5,0.5, N.E5,0.5, N.D5,0.5, N.C5,0.5,
    N.B4,0.5, N.C5,0.5, N.D5,0.5, N.E5,0.5,
    N.G5,1.0, N._,1.0,
    N.E5,0.5, N.D5,0.5, N.C5,0.5, N.B4,0.5,
    N.C5,0.5, N.D5,0.5, N.E5,0.5, N.A4,0.5,
    N.B4,0.5, N.C5,0.5, N.D5,0.5, N.E5,0.5,
    N.A4,2.0, N._,2.0,
  ];

  // Bass: half-note root-fifth movement
  const BGM_BASS = [
    // Part A (32 beats)
    N.A2,2, N.E3,2,  N.A2,2, N.E3,2,
    N.A2,2, N.E3,2,  N.A2,2, N.E3,2,
    // Part A cont (32 beats)
    N.G3,2, N.D4,2,  N.A2,2, N.E3,2,
    N.G3,2, N.D4,2,  N.A2,2, N.E3,2,
    // Part A reprise (32 beats)
    N.A2,2, N.E3,2,  N.A2,2, N.E3,2,
    N.A2,2, N.E3,2,  N.A2,2, N.E3,2,
    // Part C (32 beats)
    N.A2,2, N.C4,2,  N.A2,2, N.E3,2,
    N.G3,2, N.D4,2,  N.A2,4,          N._,4,
  ];

  // Arpeggio: 8th-note chord arpeggios (triangle wave, quiet)
  const BGM_ARP = [
    // Am chord: A C E — repeat each 2-beat block
    N.A3,0.25, N.C4,0.25, N.E4,0.25, N.A4,0.25,
    N.E4,0.25, N.C4,0.25, N.A3,0.25, N.E4,0.25,
  ]; // This short pattern loops independently

  // BGM player object
  const bgm = (() => {
    let running = false;
    let schedulerTimer = null;
    let melodyIdx = 0, bassIdx = 0, arpIdx = 0;
    let melodyTime = 0, bassTime = 0, arpTime = 0;
    const LOOKAHEAD = 0.12; // seconds to schedule ahead
    const INTERVAL_MS = 40; // scheduler interval

    function scheduleNote(freq, startTime, dur, type = 'square', vol = 0.07) {
      if (!freq) return; // rest
      if (musicMuted) return;
      try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(vol, startTime + 0.004);
        gain.gain.setValueAtTime(vol, startTime + dur * 0.55);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.95);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + dur);
      } catch (_) {}
    }

    function advanceTrack(notes, idx) {
      return (idx + 2) % notes.length;
    }

    function scheduleMelody() {
      const ctx = getAudioCtx();
      const until = ctx.currentTime + LOOKAHEAD;
      while (melodyTime < until) {
        const freq = BGM_MELODY[melodyIdx];
        const beats = BGM_MELODY[melodyIdx + 1];
        const dur = beats * BEAT * (1 / Math.max(1, level * 0.05 + 0.95));
        scheduleNote(freq, melodyTime, dur * 0.85, 'square', 0.07);
        melodyTime += beats * BEAT * (1 / Math.max(1, level * 0.05 + 0.95));
        melodyIdx = advanceTrack(BGM_MELODY, melodyIdx);
      }
    }

    function scheduleBass() {
      const ctx = getAudioCtx();
      const until = ctx.currentTime + LOOKAHEAD;
      while (bassTime < until) {
        const freq = BGM_BASS[bassIdx];
        const beats = BGM_BASS[bassIdx + 1];
        const spd = 1 / Math.max(1, level * 0.05 + 0.95);
        const dur = beats * BEAT * spd;
        scheduleNote(freq, bassTime, dur * 0.7, 'triangle', 0.055);
        bassTime += dur;
        bassIdx = advanceTrack(BGM_BASS, bassIdx);
      }
    }

    function scheduleArp() {
      const ctx = getAudioCtx();
      const until = ctx.currentTime + LOOKAHEAD;
      while (arpTime < until) {
        const freq = BGM_ARP[arpIdx];
        const beats = BGM_ARP[arpIdx + 1];
        const spd = 1 / Math.max(1, level * 0.05 + 0.95);
        const dur = beats * BEAT * spd * 0.5;
        scheduleNote(freq, arpTime, dur, 'square', 0.025);
        arpTime += beats * BEAT * spd;
        arpIdx = advanceTrack(BGM_ARP, arpIdx);
      }
    }

    function tick() {
      if (!running) return;
      scheduleMelody();
      scheduleBass();
      scheduleArp();
      schedulerTimer = setTimeout(tick, INTERVAL_MS);
    }

    return {
      start() {
        try { getAudioCtx(); } catch (_) { return; }
        if (running) return;
        running = true;
        const ctx = getAudioCtx();
        // Reset all track positions & times
        melodyIdx = 0; bassIdx = 0; arpIdx = 0;
        melodyTime = ctx.currentTime + 0.05;
        bassTime   = ctx.currentTime + 0.05;
        arpTime    = ctx.currentTime + 0.05;
        tick();
      },
      stop() {
        running = false;
        clearTimeout(schedulerTimer);
        schedulerTimer = null;
      },
      pause() {
        if (!running) return;
        try { getAudioCtx().suspend(); } catch (_) {}
      },
      resume() {
        if (!running) return;
        try { getAudioCtx().resume(); } catch (_) {}
      },
    };
  })();

  // ═══════════════════════════════════════════════
  //  PARTICLE SYSTEM
  // ═══════════════════════════════════════════════
  let particles = [];

  function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.8) * 5,
        life: 1.0,
        decay: 0.02 + Math.random() * 0.03,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function spawnLineClearParticles(rows) {
    for (const r of rows) {
      for (let c = 0; c < COLS; c++) {
        const color = board[r][c] || '#fff';
        spawnParticles(c * BLOCK + BLOCK / 2, r * BLOCK + BLOCK / 2, color, 4);
      }
    }
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15;
      p.life -= p.decay;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawParticles(ctx) {
    for (const p of particles) {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  // ═══════════════════════════════════════════════
  //  SCREEN SHAKE
  // ═══════════════════════════════════════════════
  let shakeAmount = 0;
  let shakeDuration = 0;

  function triggerShake(amount, duration) {
    shakeAmount = amount;
    shakeDuration = duration;
  }

  function getShakeOffset() {
    if (shakeDuration <= 0) return { x: 0, y: 0 };
    shakeDuration--;
    const intensity = shakeAmount * (shakeDuration / 20);
    return {
      x: (Math.random() - 0.5) * intensity,
      y: (Math.random() - 0.5) * intensity,
    };
  }

  // ═══════════════════════════════════════════════
  //  SMOOTH PIECE INTERPOLATION
  // ═══════════════════════════════════════════════
  let pieceVisualX = 0;
  let pieceVisualY = 0;
  const LERP_SPEED = 0.35;

  function lerp(a, b, t) { return a + (b - a) * t; }

  function updatePieceVisual() {
    if (!currentPiece) return;
    pieceVisualX = lerp(pieceVisualX, currentPiece.x, LERP_SPEED);
    pieceVisualY = lerp(pieceVisualY, currentPiece.y, LERP_SPEED);
    if (Math.abs(pieceVisualX - currentPiece.x) < 0.01) pieceVisualX = currentPiece.x;
    if (Math.abs(pieceVisualY - currentPiece.y) < 0.01) pieceVisualY = currentPiece.y;
  }

  function snapPieceVisual() {
    if (!currentPiece) return;
    pieceVisualX = currentPiece.x;
    pieceVisualY = currentPiece.y;
  }

  // ═══════════════════════════════════════════════
  //  LINE CLEAR ANIMATION
  // ═══════════════════════════════════════════════
  let clearingLines = [];
  let clearAnimProgress = 0;
  let clearAnimActive = false;
  const CLEAR_ANIM_SPEED = 0.06;

  // ═══════════════════════════════════════════════
  //  REWIND / UNDO SYSTEM  (hold R)
  //  Frame-based: snapshots every SNAPSHOT_EVERY_N_FRAMES
  //  Rewind consumes 1 snapshot per rAF frame → smooth 60fps replay
  // ═══════════════════════════════════════════════
  let history = [];
  let isRewinding = false;
  let frameCount = 0;
  let rewindSoundCounter = 0;

  function captureSnapshot() {
    return {
      board: board.map(row => [...row]),
      currentPiece: currentPiece ? { ...currentPiece } : null,
      holdPiece,
      canHold,
      bag: [...bag],
      nextQueue: [...nextQueue],
      score,
      level,
      totalLines,
      lockResets,
    };
  }

  // smooth=true: don't snap visual position (let lerp handle it)
  function restoreSnapshot(snap, smooth = false) {
    board = snap.board.map(row => [...row]);
    currentPiece = snap.currentPiece ? { ...snap.currentPiece } : null;
    holdPiece = snap.holdPiece;
    canHold = snap.canHold;
    bag = [...snap.bag];
    nextQueue = [...snap.nextQueue];
    score = snap.score;
    level = snap.level;
    totalLines = snap.totalLines;
    lockResets = snap.lockResets;
    if (currentPiece && !smooth) snapPieceVisual();
    updateHUD();
    drawHold();
  }

  function pushSnapshot() {
    history.push(captureSnapshot());
    if (history.length > MAX_HISTORY) history.shift();
  }

  // Called each rAF frame while rewinding; returns false when history empty
  function rewindFrame() {
    if (history.length === 0) return false;
    restoreSnapshot(history.pop(), true); // smooth=true
    rewindSoundCounter++;
    if (rewindSoundCounter % 8 === 0) sfx.rewind();
    return true;
  }

  function startRewind() {
    if (gameState !== 'playing' || isRewinding) return;
    if (history.length === 0) return;
    isRewinding = true;
    rewindSoundCounter = 0;
    clearLockTimer();
    stopDAS();
    stopSoftDrop();
    bgm.pause();
    if (rewindIndicator) rewindIndicator.classList.add('active');
  }

  function stopRewind() {
    if (!isRewinding) return;
    isRewinding = false;
    if (rewindIndicator) rewindIndicator.classList.remove('active');
    bgm.resume();
    lastDrop = performance.now();
  }

  // ── Board Helpers ──
  function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  }

  function isValid(type, state, x, y) {
    const shape = PIECES[type].states[state];
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const bx = x + c;
        const by = y + r;
        if (bx < 0 || bx >= COLS || by >= ROWS) return false;
        if (by >= 0 && board[by][bx]) return false;
      }
    }
    return true;
  }

  function lockPiece() {
    const { type, state, x, y } = currentPiece;
    const shape = PIECES[type].states[state];
    const color = PIECES[type].color;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const bx = x + c;
        const by = y + r;
        if (by < 0) { doGameOver(); return; }
        board[by][bx] = color;
      }
    }
    sfx.lock();
    clearLockTimer();
    canHold = true;
    clearLines();
    spawnPiece();
  }

  // ── Line Clearing (animated) ──
  function clearLines() {
    const linesToClear = [];
    for (let r = 0; r < ROWS; r++) {
      if (board[r].every(cell => cell !== 0)) linesToClear.push(r);
    }
    if (linesToClear.length === 0) return;

    spawnLineClearParticles(linesToClear);

    clearingLines = linesToClear;
    clearAnimProgress = 0;
    clearAnimActive = true;
    triggerShake(linesToClear.length === 4 ? 8 : linesToClear.length * 2, 12);

    setTimeout(() => {
      for (const row of linesToClear) {
        board.splice(row, 1);
        board.unshift(Array(COLS).fill(0));
      }
      clearAnimActive = false;
      clearingLines = [];
    }, 200);

    const n = linesToClear.length;
    const names = ['', 'single', 'double', 'triple', 'tetris'];
    score += (POINTS[names[n]] || 0) * level;
    totalLines += n;

    if (n === 4) sfx.tetris(); else sfx.clear();

    const newLevel = Math.floor(totalLines / 10) + 1;
    if (newLevel !== level) { level = newLevel; sfx.levelUp(); }

    updateHUD();
  }

  // ── Piece Bag ──
  function fillBag() {
    const shuffled = [...PIECE_NAMES];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    bag.push(...shuffled);
  }

  function nextFromBag() {
    if (bag.length < 7) fillBag();
    return bag.shift();
  }

  function fillQueue() {
    while (nextQueue.length < NEXT_COUNT) nextQueue.push(nextFromBag());
  }

  // ── Spawn ──
  function spawnPiece() {
    fillQueue();
    const type = nextQueue.shift();
    fillQueue();

    const shape = PIECES[type].states[0];
    const x = Math.floor((COLS - shape[0].length) / 2);
    currentPiece = { type, state: 0, x, y: -1 };
    snapPieceVisual();

    if (!isValid(type, 0, x, -1)) { doGameOver(); return; }

    lockResets = 0;
    lastDrop = performance.now();
  }

  // ── Movement ──
  function movePiece(dx, dy) {
    if (!currentPiece || gameState !== 'playing' || isRewinding) return false;
    const { type, state, x, y } = currentPiece;
    if (isValid(type, state, x + dx, y + dy)) {
      currentPiece.x += dx;
      currentPiece.y += dy;
      if (dy === 0) sfx.move();
      if (dy === 0 && lockTimer !== null) resetLockTimer();
      return true;
    }
    return false;
  }

  // ── Rotation ──
  function rotatePiece(dir) {
    if (!currentPiece || gameState !== 'playing' || isRewinding) return;
    const { type, state, x, y } = currentPiece;
    if (type === 'O') return;

    const newState = (state + dir + 4) % 4;
    const kickKey = `${state}>${newState}`;
    const kickTable = type === 'I' ? WALL_KICKS.I : WALL_KICKS.normal;
    const kicks = kickTable[kickKey] || [[0, 0]];

    for (const [kx, ky] of kicks) {
      if (isValid(type, newState, x + kx, y - ky)) {
        currentPiece.state = newState;
        currentPiece.x += kx;
        currentPiece.y -= ky;
        sfx.rotate();
        if (lockTimer !== null) resetLockTimer();
        return;
      }
    }
  }

  // ── Hard Drop ──
  function hardDrop() {
    if (!currentPiece || gameState !== 'playing' || isRewinding) return;
    let cells = 0;
    snapPieceVisual();
    while (movePiece(0, 1)) cells++;
    score += cells * POINTS.hardDrop;
    updateHUD();
    sfx.drop();
    triggerShake(3, 6);

    // Impact particles
    const { type, state, x, y } = currentPiece;
    const shape = PIECES[type].states[state];
    const color = PIECES[type].color;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        spawnParticles((x + c) * BLOCK + BLOCK / 2, (y + r) * BLOCK + BLOCK, color, 3);
      }
    }

    lockPiece();
  }

  // ── Ghost ──
  function getGhostY() {
    if (!currentPiece) return 0;
    const { type, state, x, y } = currentPiece;
    let gy = y;
    while (isValid(type, state, x, gy + 1)) gy++;
    return gy;
  }

  // ── Hold ──
  function holdCurrentPiece() {
    if (!currentPiece || !canHold || gameState !== 'playing' || isRewinding) return;
    canHold = false;
    clearLockTimer();
    sfx.hold();

    const prevHold = holdPiece;
    holdPiece = currentPiece.type;

    if (prevHold) {
      const shape = PIECES[prevHold].states[0];
      const x = Math.floor((COLS - shape[0].length) / 2);
      currentPiece = { type: prevHold, state: 0, x, y: -1 };
      snapPieceVisual();
      lockResets = 0;
    } else {
      spawnPiece();
    }
    drawHold();
  }

  // ── Lock Timer ──
  function startLockTimer() {
    if (lockTimer !== null) return;
    lockTimer = setTimeout(() => {
      lockTimer = null;
      lockPiece();
    }, LOCK_DELAY);
  }

  function clearLockTimer() {
    if (lockTimer !== null) { clearTimeout(lockTimer); lockTimer = null; }
  }

  function resetLockTimer() {
    if (lockResets >= MAX_LOCK_RESETS) return;
    lockResets++;
    clearLockTimer();
    startLockTimer();
  }

  // ── Drop ──
  function getDropInterval() {
    return LEVEL_SPEEDS[Math.min(level - 1, LEVEL_SPEEDS.length - 1)];
  }

  function tick(now) {
    if (gameState !== 'playing' || isRewinding) return;
    const interval = softDropping ? SOFT_DROP_SPEED : getDropInterval();
    if (now - lastDrop >= interval) {
      lastDrop = now;
      if (!movePiece(0, 1)) {
        startLockTimer();
      } else if (softDropping) {
        score += POINTS.softDrop;
        updateHUD();
      }
    }
  }

  // ═══════════════════════════════════════════════
  //  DRAWING
  // ═══════════════════════════════════════════════
  function drawBlock(ctx, x, y, color, size = BLOCK, alpha = 1) {
    const p = 1;
    ctx.globalAlpha = alpha;

    ctx.fillStyle = color;
    ctx.fillRect(x * size + p, y * size + p, size - p * 2, size - p * 2);

    // top-left highlight
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x * size + p, y * size + p, size - p * 2, 3);
    ctx.fillRect(x * size + p, y * size + p, 3, size - p * 2);

    // bottom-right shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x * size + p, y * size + size - p - 3, size - p * 2, 3);
    ctx.fillRect(x * size + size - p - 3, y * size + p, 3, size - p * 2);

    // center shine
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x * size + size * 0.3, y * size + size * 0.25, size * 0.25, size * 0.25);

    ctx.globalAlpha = 1;
  }

  function drawBoard() {
    const shake = getShakeOffset();

    boardCtx.save();
    boardCtx.translate(shake.x, shake.y);

    boardCtx.fillStyle = '#111';
    boardCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

    // Grid
    boardCtx.strokeStyle = '#1a1a1a';
    boardCtx.lineWidth = 0.5;
    for (let c = 1; c < COLS; c++) {
      boardCtx.beginPath();
      boardCtx.moveTo(c * BLOCK, 0);
      boardCtx.lineTo(c * BLOCK, ROWS * BLOCK);
      boardCtx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      boardCtx.beginPath();
      boardCtx.moveTo(0, r * BLOCK);
      boardCtx.lineTo(COLS * BLOCK, r * BLOCK);
      boardCtx.stroke();
    }

    // Locked blocks
    for (let r = 0; r < ROWS; r++) {
      const isClearing = clearAnimActive && clearingLines.includes(r);
      for (let c = 0; c < COLS; c++) {
        if (board[r][c]) {
          if (isClearing) {
            const flash = Math.sin(clearAnimProgress * Math.PI);
            drawBlock(boardCtx, c, r, '#fff', BLOCK, 0.5 + flash * 0.5);
          } else {
            drawBlock(boardCtx, c, r, board[r][c]);
          }
        }
      }
    }

    // Ghost piece
    if (currentPiece && !isRewinding) {
      const ghostY = getGhostY();
      const { type, state, x } = currentPiece;
      const shape = PIECES[type].states[state];
      const ghostColor = PIECES[type].color;
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const py = ghostY + r;
          if (py < 0) continue;
          boardCtx.globalAlpha = 0.15;
          boardCtx.fillStyle = ghostColor;
          boardCtx.fillRect((x + c) * BLOCK + 2, py * BLOCK + 2, BLOCK - 4, BLOCK - 4);
          boardCtx.globalAlpha = 0.3;
          boardCtx.strokeStyle = ghostColor;
          boardCtx.lineWidth = 1;
          boardCtx.strokeRect((x + c) * BLOCK + 2, py * BLOCK + 2, BLOCK - 4, BLOCK - 4);
          boardCtx.globalAlpha = 1;
        }
      }
    }

    // Current piece (smooth interpolated)
    if (currentPiece) {
      const { type, state } = currentPiece;
      const shape = PIECES[type].states[state];
      const color = PIECES[type].color;
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const py = pieceVisualY + r;
          if (py < -0.5) continue;
          const px = (pieceVisualX + c) * BLOCK;
          const pyPx = py * BLOCK;
          const p = 1;

          boardCtx.fillStyle = color;
          boardCtx.fillRect(px + p, pyPx + p, BLOCK - p * 2, BLOCK - p * 2);
          boardCtx.fillStyle = 'rgba(255,255,255,0.22)';
          boardCtx.fillRect(px + p, pyPx + p, BLOCK - p * 2, 3);
          boardCtx.fillRect(px + p, pyPx + p, 3, BLOCK - p * 2);
          boardCtx.fillStyle = 'rgba(0,0,0,0.3)';
          boardCtx.fillRect(px + p, pyPx + BLOCK - p - 3, BLOCK - p * 2, 3);
          boardCtx.fillRect(px + BLOCK - p - 3, pyPx + p, 3, BLOCK - p * 2);
          boardCtx.fillStyle = 'rgba(255,255,255,0.06)';
          boardCtx.fillRect(px + BLOCK * 0.3, pyPx + BLOCK * 0.25, BLOCK * 0.25, BLOCK * 0.25);
        }
      }
    }

    // Particles
    updateParticles();
    drawParticles(boardCtx);

    // Rewind VHS overlay
    if (isRewinding) {
      boardCtx.fillStyle = 'rgba(100, 0, 255, 0.08)';
      boardCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);
      boardCtx.fillStyle = 'rgba(0, 0, 0, 0.04)';
      for (let y = 0; y < boardCanvas.height; y += 4) {
        boardCtx.fillRect(0, y, boardCanvas.width, 2);
      }
    }

    boardCtx.restore();

    if (clearAnimActive) {
      clearAnimProgress = Math.min(clearAnimProgress + CLEAR_ANIM_SPEED, 1);
    }
  }

  function drawPreview(ctx, type, offsetX, offsetY, size = PREVIEW_BLOCK) {
    if (!type) return;
    const shape = PIECES[type].states[0];
    const color = PIECES[type].color;
    const w = shape[0].length;
    const h = shape.length;
    const actualW = shape[0].reduce((max, _, c) =>
      shape.some(row => row[c]) ? Math.max(max, c + 1) : max, 0);
    const actualH = shape.reduce((max, row, r) =>
      row.some(v => v) ? Math.max(max, r + 1) : max, 0);
    const ox = offsetX + (w * size - actualW * size) / 2;
    const oy = offsetY + (h * size - actualH * size) / 2;

    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (!shape[r][c]) continue;
        const px = Math.floor(ox / size + c);
        const py = Math.floor(oy / size + r);
        const p = 1;
        ctx.fillStyle = color;
        ctx.fillRect(px * size + p, py * size + p, size - p * 2, size - p * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(px * size + p, py * size + p, size - p * 2, 2);
        ctx.fillRect(px * size + p, py * size + p, 2, size - p * 2);
      }
    }
  }

  function drawHold() {
    holdCtx.fillStyle = '#0d0d0d';
    holdCtx.fillRect(0, 0, holdCanvas.width, holdCanvas.height);
    if (holdPiece) drawPreview(holdCtx, holdPiece, 10, 10);
  }

  function drawNext() {
    nextCtx.fillStyle = '#0d0d0d';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    for (let i = 0; i < NEXT_COUNT && i < nextQueue.length; i++) {
      drawPreview(nextCtx, nextQueue[i], 10, 10 + i * 90);
    }
  }

  function updateHUD() {
    scoreEl.textContent = score.toLocaleString();
    levelEl.textContent = level;
    linesEl.textContent = totalLines;
  }

  function render() {
    updatePieceVisual();
    drawBoard();
    drawNext();
  }

  // ── Game Loop ──
  function gameLoop(now) {
    animFrame = requestAnimationFrame(gameLoop);

    if (gameState === 'playing') {
      if (isRewinding) {
        // Consume one snapshot per frame → smooth 60fps rewind
        if (!rewindFrame()) stopRewind();
        render();
      } else {
        // Regular play: capture snapshot every N frames
        frameCount++;
        if (frameCount % SNAPSHOT_EVERY_N_FRAMES === 0) pushSnapshot();
        tick(now);
        render();
      }
    }
  }

  // ── State Management ──
  function startGame() {
    board = createBoard();
    bag = [];
    nextQueue = [];
    holdPiece = null;
    canHold = true;
    score = 0;
    level = 1;
    totalLines = 0;
    currentPiece = null;
    lockResets = 0;
    history = [];
    particles = [];
    clearAnimActive = false;
    clearingLines = [];
    isRewinding = false;
    frameCount = 0;
    rewindSoundCounter = 0;
    bgm.stop();
    clearLockTimer();

    fillBag();
    fillQueue();
    spawnPiece();
    updateHUD();
    drawHold();

    gameState = 'playing';
    overlay.classList.add('hidden');
    lastDrop = performance.now();
    frameCount = 0;
    bgm.start();

    if (!animFrame) animFrame = requestAnimationFrame(gameLoop);
  }

  function togglePause() {
    if (gameState === 'playing') {
      gameState = 'paused';
      bgm.pause();
      showOverlay('PAUSED', 'Press P or ENTER to resume');
    } else if (gameState === 'paused') {
      gameState = 'playing';
      bgm.resume();
      overlay.classList.add('hidden');
      lastDrop = performance.now();
    }
  }

  function doGameOver() {
    gameState = 'gameover';
    clearLockTimer();
    bgm.stop();
    sfx.gameOver();
    showOverlay('GAME OVER', `Score: ${score.toLocaleString()} — Press ENTER to restart`);
  }

  function showOverlay(title, message) {
    overlayTitle.textContent = title;
    overlayMessage.textContent = message;
    overlay.classList.remove('hidden');
  }

  // ── Input Handling ──
  function startDAS(dir) {
    stopDAS();
    dasDirection = dir;
    movePiece(dir, 0);
    dasTimer = setTimeout(() => {
      arrTimer = setInterval(() => movePiece(dir, 0), ARR_DELAY);
    }, DAS_DELAY);
  }

  function stopDAS(dir) {
    if (dir !== undefined && dasDirection !== dir) return;
    dasDirection = null;
    clearTimeout(dasTimer);
    clearInterval(arrTimer);
    dasTimer = null;
    arrTimer = null;
  }

  function startSoftDrop() { softDropping = true; }
  function stopSoftDrop() { softDropping = false; }

  // Keyboard
  const keysDown = new Set();

  document.addEventListener('keydown', (e) => {
    if (e.repeat && ['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    if (e.repeat && e.key !== 'ArrowDown' && e.key !== 'r' && e.key !== 'R') return;

    switch (e.key) {
      case 'Enter':
        e.preventDefault();
        if (gameState === 'idle' || gameState === 'gameover') startGame();
        else if (gameState === 'paused') togglePause();
        break;

      case 'p': case 'P':
        if (gameState === 'playing' || gameState === 'paused') togglePause();
        break;

      case 'ArrowLeft':
        e.preventDefault();
        if (gameState === 'playing' && !keysDown.has('ArrowLeft') && !isRewinding) {
          keysDown.add('ArrowLeft');
          startDAS(-1);
        }
        break;

      case 'ArrowRight':
        e.preventDefault();
        if (gameState === 'playing' && !keysDown.has('ArrowRight') && !isRewinding) {
          keysDown.add('ArrowRight');
          startDAS(1);
        }
        break;

      case 'ArrowDown':
        e.preventDefault();
        if (gameState === 'playing' && !isRewinding) {
          keysDown.add('ArrowDown');
          startSoftDrop();
        }
        break;

      case 'ArrowUp':
        e.preventDefault();
        if (gameState === 'playing' && !isRewinding) rotatePiece(1);
        break;

      case 'z': case 'Z':
        if (gameState === 'playing' && !isRewinding) rotatePiece(-1);
        break;

      case ' ':
        e.preventDefault();
        if (gameState === 'playing' && !isRewinding) hardDrop();
        break;

      case 'c': case 'C':
        if (gameState === 'playing' && !isRewinding) holdCurrentPiece();
        break;

      case 'r': case 'R':
        e.preventDefault();
        if (gameState === 'playing' && !keysDown.has('r')) {
          keysDown.add('r');
          startRewind();
        }
        break;

      case 'm': case 'M':
        musicMuted = !musicMuted;
        musicIndicator.classList.toggle('active', musicMuted);
        break;
    }
  });

  document.addEventListener('keyup', (e) => {
    switch (e.key) {
      case 'ArrowLeft':
        keysDown.delete('ArrowLeft');
        stopDAS(-1);
        break;
      case 'ArrowRight':
        keysDown.delete('ArrowRight');
        stopDAS(1);
        break;
      case 'ArrowDown':
        keysDown.delete('ArrowDown');
        stopSoftDrop();
        break;
      case 'r': case 'R':
        keysDown.delete('r');
        stopRewind();
        break;
    }
  });

  // ── Mobile Controls ──
  function bindMobileBtn(id, onPress, onRelease) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const start = (e) => { e.preventDefault(); onPress(); };
    const end = (e) => { e.preventDefault(); if (onRelease) onRelease(); };
    btn.addEventListener('touchstart', start, { passive: false });
    btn.addEventListener('touchend', end, { passive: false });
    btn.addEventListener('mousedown', start);
    btn.addEventListener('mouseup', end);
  }

  bindMobileBtn('btn-left', () => { if (gameState === 'playing') startDAS(-1); }, () => stopDAS(-1));
  bindMobileBtn('btn-right', () => { if (gameState === 'playing') startDAS(1); }, () => stopDAS(1));
  bindMobileBtn('btn-down', () => { if (gameState === 'playing') startSoftDrop(); }, () => stopSoftDrop());
  bindMobileBtn('btn-rotate-cw', () => { if (gameState === 'playing') rotatePiece(1); });
  bindMobileBtn('btn-rotate-ccw', () => { if (gameState === 'playing') rotatePiece(-1); });
  bindMobileBtn('btn-hard-drop', () => { if (gameState === 'playing') hardDrop(); });
  bindMobileBtn('btn-hold', () => { if (gameState === 'playing') holdCurrentPiece(); });
  bindMobileBtn('btn-rewind', () => { if (gameState === 'playing') startRewind(); }, () => stopRewind());
  bindMobileBtn('btn-pause', () => {
    if (gameState === 'playing' || gameState === 'paused') togglePause();
    else if (gameState === 'idle' || gameState === 'gameover') startGame();
  });

  // ── Initialize ──
  showOverlay('TETRIS', 'Press ENTER to start');
  drawBoard();
  drawHold();
  drawNext();
  animFrame = requestAnimationFrame(gameLoop);
})();
