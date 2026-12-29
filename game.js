const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const balanceEl = document.getElementById('balance');
const pressureEl = document.getElementById('pressure');
const rhythmEl = document.getElementById('rhythm');
const timerEl = document.getElementById('timer');

const startScreen = document.getElementById('start-screen');
const instructionsScreen = document.getElementById('instructions-screen');
const exitScreen = document.getElementById('exit-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const winScreen = document.getElementById('win-screen');
const finalScoreEl = document.getElementById('final-score');
const winScoreEl = document.getElementById('win-score');

const startBtn = document.getElementById('start-btn');
const hardBtn = document.getElementById('hard-btn');
const tutorialBtn = document.getElementById('tutorial-btn');
const instructionsBtn = document.getElementById('instructions-btn');
const exitBtn = document.getElementById('exit-btn');
const backToMenuBtn = document.getElementById('back-to-menu-btn');
const reopenMenuBtn = document.getElementById('reopen-menu-btn');
const restartBtn = document.getElementById('restart-btn');
const gameoverMenuBtn = document.getElementById('gameover-menu-btn');
const winRestartBtn = document.getElementById('win-restart-btn');
const winMenuBtn = document.getElementById('win-menu-btn');

const keys = {};
let isDraggingRotor = false;
let lastPointerY = 0;

const AudioEngine = {
  ctx: null,
  lastBeatIndex: -1,
  musicTimer: 0,
  noteIndex: 0,
  init() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },
  playTone(freq, duration, type = 'sine', gainVal = 0.08) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },
  playBeat() {
    this.playTone(520, 0.06, 'triangle', 0.05);
  },
  playRhythmHit(quality) {
    if (quality === 'perfect') this.playTone(880, 0.16, 'sine', 0.09);
    else if (quality === 'good') this.playTone(660, 0.12, 'sine', 0.07);
    else this.playTone(180, 0.14, 'sawtooth', 0.06);
  },
  playRotor() {
    this.playTone(260, 0.04, 'triangle', 0.025);
  },
  playInkSplash() {
    this.playTone(130, 0.22, 'sawtooth', 0.08);
  },
  playVictory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.28, 'triangle', 0.09), i * 110);
    });
  },
  playFailure() {
    [330, 261.63, 196].forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.3, 'sawtooth', 0.07), i * 130);
    });
  },
  updateMusic(dt) {
    this.musicTimer += dt;
    if (this.musicTimer >= 0.75) {
      this.musicTimer = 0;
      const scale = [220, 261.63, 293.66, 329.63, 392.0, 440];
      const freq = scale[this.noteIndex % scale.length];
      this.noteIndex += 1;
      this.playTone(freq, 0.55, 'sine', 0.022);
    }
  },
};

const state = {
  running: false,
  score: 0,
  balance: 100,
  pressure: 24,
  time: 0,
  scrollX: 0,
  selectedTower: 2,
  beatPhase: 0,
  beatBpm: 96,
  rhythmStreak: 0,
  rhythmFeedback: 'READY',
  rhythmFeedbackTimer: 0,
  inkLineY: 420,
  inkLineDir: 1,
  inkSpills: [],
  inkSpillTimer: 0,
  hitFlashTimer: 0,
  equilibriumTimer: 0,
  timeLeft: 60,
  tutorialMode: false,
  levelMode: 'standard',
};

const allTowers = [
  { x: 110, y: 280, angle: 0.0, pitch: 40, speed: 1.8, label: 'West Spire' },
  { x: 280, y: 250, angle: 0.6, pitch: 45, speed: 2.0, label: 'Gale Belfry' },
  { x: 450, y: 225, angle: 1.2, pitch: 52, speed: 2.2, label: 'Central Spire' },
  { x: 620, y: 250, angle: 1.8, pitch: 42, speed: 1.9, label: 'Quill Tower' },
  { x: 790, y: 280, angle: 2.4, pitch: 38, speed: 1.7, label: 'East Observatory' },
];

let towers = [...allTowers];
let progress = {
  level2Unlocked: false,
  bestScore: 0,
  completedLevels: [],
};

try {
  const saved = JSON.parse(localStorage.getItem('g0861CalligraphyProgress') || 'null');
  if (saved) progress = { ...progress, ...saved };
} catch (_) {}

function saveProgress() {
  try {
    localStorage.setItem('g0861CalligraphyProgress', JSON.stringify(progress));
  } catch (_) {}
}

function updateMenuLocks() {
  if (progress.level2Unlocked) {
    hardBtn.disabled = false;
    hardBtn.textContent = 'LEVEL 2 (HARD)';
  } else {
    hardBtn.disabled = true;
    hardBtn.textContent = 'LEVEL 2 (LOCKED)';
  }
}

let lastTime = 0;

function resetGame(mode = state.levelMode) {
  state.levelMode = mode;
  const isTutorial = mode === 'tutorial';
  const isHard = mode === 'hard';
  state.tutorialMode = isTutorial;
  towers = isTutorial || isHard ? [allTowers[0], allTowers[2], allTowers[4]] : [...allTowers];

  state.score = 0;
  state.balance = 100;
  state.pressure = 24;
  state.time = 0;
  state.selectedTower = isTutorial || isHard ? 1 : 2;
  state.beatPhase = 0;
  state.beatBpm = isTutorial ? 64 : isHard ? 128 : 96;
  state.rhythmStreak = 0;
  state.rhythmFeedback = isTutorial ? 'TUTORIAL' : isHard ? 'LEVEL 2' : 'ACTIVE';
  state.rhythmFeedbackTimer = 0;
  state.inkLineY = 430;
  state.inkLineDir = -1;
  state.inkSpills = [];
  state.inkSpillTimer = 0;
  state.hitFlashTimer = 0;
  state.equilibriumTimer = 0;
  state.timeLeft = isTutorial ? 45 : 60;

  allTowers[0].pitch = 38;
  allTowers[1].pitch = 45;
  allTowers[2].pitch = 54;
  allTowers[3].pitch = 42;
  allTowers[4].pitch = 34;
  towers.forEach((t) => {
    t.speed = 0.6 + (t.pitch / 90) * 3.9;
  });
  updateMenuLocks();
updateHud();
}

function updateHud() {
  scoreEl.textContent = Math.floor(state.score);
  balanceEl.textContent = `${Math.round(state.balance)}%`;
  pressureEl.textContent = `${Math.round(state.pressure)}%`;
  rhythmEl.textContent = state.rhythmFeedback;
  timerEl.textContent = `${Math.ceil(state.timeLeft)}s`;
}

function drawParchment() {
  const grad = ctx.createRadialGradient(
    canvas.width * 0.5,
    canvas.height * 0.45,
    60,
    canvas.width * 0.5,
    canvas.height * 0.5,
    canvas.width * 0.65
  );
  grad.addColorStop(0, '#f9efd8');
  grad.addColorStop(1, '#dfc89b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Horizontal calligraphy ruling lines
  ctx.strokeStyle = 'rgba(120, 88, 45, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 70; y < canvas.height; y += 44) {
    ctx.beginPath();
    ctx.moveTo(36, y);
    ctx.lineTo(canvas.width - 36, y);
    ctx.stroke();
  }

  // Scrolling vertical studio grid & antique ink flourishes
  const spacing = 120;
  const offset = state.scrollX % spacing;
  ctx.strokeStyle = 'rgba(120, 88, 45, 0.10)';
  for (let x = -offset; x < canvas.width + spacing; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, 52);
    ctx.lineTo(x, canvas.height - 46);
    ctx.stroke();

    // Subtle antique compass-rose / calligraphy flourish
    ctx.fillStyle = 'rgba(107, 79, 36, 0.12)';
    ctx.font = 'italic 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('❖', x, 150);
  }
}

function drawBrassRotor(tower, index) {
  const isSelected = index === state.selectedTower;

  // Tower pedestal
  ctx.fillStyle = isSelected ? '#9b7433' : '#7c5a27';
  ctx.fillRect(tower.x - 10, tower.y, 20, 145);
  ctx.strokeStyle = '#4a3312';
  ctx.lineWidth = 2;
  ctx.strokeRect(tower.x - 10, tower.y, 20, 145);

  // Brass hub & rotating cups
  ctx.save();
  ctx.translate(tower.x, tower.y);

  if (isSelected && state.hitFlashTimer > 0) {
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = isSelected ? 'rgba(43, 108, 176, 0.7)' : 'rgba(107, 79, 36, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.stroke();

  for (let deg = 0; deg < 360; deg += 30) {
    const rad = (deg * Math.PI) / 180;
    const inner = deg % 90 === 0 ? 45 : 48;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
    ctx.lineTo(Math.cos(rad) * 52, Math.sin(rad) * 52);
    ctx.stroke();
  }

  // Rotating cup rotators
  ctx.rotate(tower.angle);
  ctx.strokeStyle = '#8c6b32';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const a = (Math.PI * 2 * i) / 3;
    const cx = Math.cos(a) * 40;
    const cy = Math.sin(a) * 40;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cx, cy);
    ctx.stroke();

    const cupGrad = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, 10);
    cupGrad.addColorStop(0, '#f3d98b');
    cupGrad.addColorStop(1, isSelected ? '#b8872d' : '#8c6320');
    ctx.fillStyle = cupGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a3312';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Angle pointer needle
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(50, 0);
  ctx.stroke();

  ctx.fillStyle = '#b08435';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Visible angle readout
  const angleDeg = Math.round((((tower.angle * 180) / Math.PI) % 360 + 360) % 360);
  ctx.fillStyle = '#4a3312';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${angleDeg}°`, tower.x, tower.y - 58);

  // Individual wind-speed gauge bar under tower
  const avgSpeed = towers.reduce((sum, t) => sum + t.speed, 0) / towers.length;
  const diffFromAvg = Math.abs(tower.speed - avgSpeed);
  const knots = Math.round(tower.speed * 12);

  const gaugeW = 94;
  const gaugeH = 11;
  const gx = tower.x - gaugeW / 2;
  const gy = tower.y + 158;
  ctx.fillStyle = '#e8d5ae';
  ctx.fillRect(gx, gy, gaugeW, gaugeH);
  ctx.strokeStyle = '#6b4f24';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(gx, gy, gaugeW, gaugeH);

  const fillRatio = Math.max(0, Math.min(1, tower.speed / 4.5));
  ctx.fillStyle = diffFromAvg > 0.6 ? '#b91c1c' : isSelected ? '#2b6cb0' : '#8c6b32';
  ctx.fillRect(gx + 1, gy + 1, (gaugeW - 2) * fillRatio, gaugeH - 2);

  // Target average marker on gauge
  const avgX = gx + 1 + (gaugeW - 2) * Math.max(0, Math.min(1, avgSpeed / 4.5));
  ctx.strokeStyle = '#2b1e12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(avgX, gy - 2);
  ctx.lineTo(avgX, gy + gaugeH + 2);
  ctx.stroke();

  // Dynamic wind-speed readout
  ctx.fillStyle = diffFromAvg > 0.6 ? '#991b1b' : '#3e2b18';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${knots} kn`, tower.x, gy - 4);

  // Label
  ctx.fillStyle = isSelected ? '#1a202c' : '#3e2b18';
  ctx.font = `${isSelected ? 'bold ' : ''}italic 14px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`[${index + 1}] ${tower.label}`, tower.x, tower.y + 190);
}

function drawCentralPressureGauge() {
  const x = canvas.width / 2;
  const y = 96;
  const w = 320;
  const h = 18;
  const isCritical = state.pressure >= 80;
  const isCaution = state.pressure >= 65 && state.pressure < 80;

  // Safe / Caution / Danger background zones
  ctx.fillStyle = 'rgba(22, 163, 74, 0.16)';
  ctx.fillRect(x - w / 2, y, w * 0.65, h);
  ctx.fillStyle = 'rgba(217, 119, 6, 0.18)';
  ctx.fillRect(x - w / 2 + w * 0.65, y, w * 0.15, h);
  ctx.fillStyle = 'rgba(220, 38, 38, 0.20)';
  ctx.fillRect(x - w / 2 + w * 0.8, y, w * 0.2, h);

  ctx.strokeStyle = isCritical ? '#dc2626' : '#6b4f24';
  ctx.lineWidth = isCritical ? 2.5 : 2;
  ctx.strokeRect(x - w / 2, y, w, h);

  const ratio = Math.max(0, Math.min(1, state.pressure / 100));
  ctx.fillStyle = isCritical ? '#b91c1c' : isCaution ? '#d97706' : '#2f855a';
  ctx.fillRect(x - w / 2 + 2, y + 2, (w - 4) * ratio, h - 4);

  // Safe limit (65%) & Redline (80%) markers
  const safeX = x - w / 2 + w * 0.65;
  ctx.strokeStyle = '#2f855a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(safeX, y - 3);
  ctx.lineTo(safeX, y + h + 3);
  ctx.stroke();

  const redX = x - w / 2 + w * 0.8;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(redX, y - 6);
  ctx.lineTo(redX, y + h + 6);
  ctx.stroke();

  ctx.fillStyle = '#4a3312';
  ctx.font = 'italic 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Central Pressure: ${Math.round(state.pressure)}%  (Safe < 65% | Redline 80%)`, x, y - 10);

  if (isCritical && Math.floor(state.time * 6) % 2 === 0) {
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('⚠ CRITICAL: PRESSURE ABOVE REDLINE!', x, y + h + 18);
  }
}

function drawMovingInkRedline() {
  ctx.save();
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 40; x <= canvas.width - 40; x += 20) {
    const wave = Math.sin(x * 0.02 + state.time * 4) * 5;
    if (x === 40) ctx.moveTo(x, state.inkLineY + wave);
    else ctx.lineTo(x, state.inkLineY + wave);
  }
  ctx.stroke();
  ctx.restore();
}

function drawRhythmPulse() {
  const x = canvas.width / 2;
  const y = 512;
  const distFromBeat = Math.min(state.beatPhase, 1 - state.beatPhase);
  const inSweetSpot = distFromBeat < 0.16;

  // Outer shrinking approach ring
  const approachRadius = 18 + (1 - state.beatPhase) * 24;
  ctx.strokeStyle = 'rgba(140, 107, 50, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, approachRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Sweet-spot target ring
  ctx.strokeStyle = inSweetSpot ? '#2f855a' : '#8c6b32';
  ctx.lineWidth = inSweetSpot ? 3 : 2;
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.stroke();

  // Inner beat core
  const pulse = Math.sin(state.beatPhase * Math.PI * 2) * 0.5 + 0.5;
  ctx.fillStyle = inSweetSpot ? 'rgba(47, 133, 90, 0.75)' : `rgba(155, 116, 51, ${0.25 + pulse * 0.5})`;
  ctx.beginPath();
  ctx.arc(x, y, 8 + pulse * 10, 0, Math.PI * 2);
  ctx.fill();

  // Streak & feedback readout
  if (state.rhythmStreak > 1) {
    ctx.fillStyle = '#2f855a';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`STREAK x${state.rhythmStreak}`, x + 36, y + 4);
  }

  ctx.fillStyle = '#4a3312';
  ctx.font = 'italic 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPACE or Rotate on Beat  |  1-5 / Arrows / Mouse: Control Rotors', x, y + 36);
}

function drawInkSpills() {
  for (const spill of state.inkSpills) {
    const pulse = 1 + Math.sin(state.time * 4 + spill.seed) * 0.08;
    const r = spill.radius * pulse;
    ctx.save();
    ctx.fillStyle = 'rgba(28, 22, 18, 0.82)';
    ctx.beginPath();
    ctx.arc(spill.x, spill.y, r, 0, Math.PI * 2);
    ctx.arc(spill.x + r * 0.45, spill.y - r * 0.25, r * 0.55, 0, Math.PI * 2);
    ctx.arc(spill.x - r * 0.4, spill.y + r * 0.3, r * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(185, 28, 28, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawScene() {
  drawParchment();

  ctx.fillStyle = 'rgba(62, 43, 24, 0.24)';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('G0861 — Calligraphy Anemometer', canvas.width / 2, 36);

  drawCentralPressureGauge();

  if (!state.tutorialMode) {
    drawInkSpills();
  }
  towers.forEach((tower, idx) => drawBrassRotor(tower, idx));
  if (!state.tutorialMode) {
    drawMovingInkRedline();
  }
  drawRhythmPulse();
}

function triggerRhythmBeat(fromRotation = false) {
  if (!state.running) return;
  const distFromBeat = Math.min(state.beatPhase, 1 - state.beatPhase);
  if (distFromBeat < 0.16) {
    state.rhythmStreak += 1;
    const bonus = 25 + Math.min(50, state.rhythmStreak * 5);
    state.rhythmFeedback = `PERFECT +${bonus}`;
    state.score += bonus;
    state.pressure = Math.max(0, state.pressure - 6);
    AudioEngine.playRhythmHit('perfect');
    if (state.inkSpills.length > 0) {
      state.inkSpills.shift();
    }
  } else if (distFromBeat < 0.28) {
    state.rhythmStreak += 1;
    state.rhythmFeedback = 'GOOD +10';
    state.score += 10;
    state.pressure = Math.max(0, state.pressure - 2);
    AudioEngine.playRhythmHit('good');
  } else if (!fromRotation) {
    state.rhythmStreak = 0;
    state.rhythmFeedback = 'OFF-BEAT';
    state.pressure = Math.min(100, state.pressure + 4);
    AudioEngine.playRhythmHit('miss');
  }
  state.rhythmFeedbackTimer = 0.65;
  updateMenuLocks();
updateHud();
}

function update(dt) {
  state.time += dt;
  state.scrollX += 28 * dt;
  const prevPhase = state.beatPhase;
  state.beatPhase = (state.beatPhase + (state.beatBpm / 60) * dt) % 1;
  if (state.beatPhase < prevPhase) {
    AudioEngine.playBeat();
  }
  AudioEngine.updateMusic(dt);

  if (state.rhythmFeedbackTimer > 0) {
    state.rhythmFeedbackTimer -= dt;
    if (state.rhythmFeedbackTimer <= 0) {
      state.rhythmFeedback = 'ACTIVE';
    }
  }

  // Adjust selected tower rotor pitch angle (0° - 90°) to equalize wind speeds
  const activeTower = towers[state.selectedTower];
  if (keys.ArrowUp || keys.KeyW) {
    activeTower.pitch = Math.min(90, activeTower.pitch + 38 * dt);
    AudioEngine.playRotor();
  }
  if (keys.ArrowDown || keys.KeyS) {
    activeTower.pitch = Math.max(0, activeTower.pitch - 38 * dt);
    AudioEngine.playRotor();
  }

  // Natural wind drift on outer towers (disabled in tutorial)
  if (!state.tutorialMode) {
    towers[0].pitch = Math.max(0, Math.min(90, towers[0].pitch + Math.sin(state.time * 0.7) * 5 * dt));
    towers[towers.length - 1].pitch = Math.max(
      0,
      Math.min(90, towers[towers.length - 1].pitch + Math.cos(state.time * 0.6) * 5 * dt)
    );
  }

  for (const tower of towers) {
    tower.speed = 0.6 + (tower.pitch / 90) * 3.9;
    tower.angle += tower.speed * dt;
  }

  // Equalize balance calculation
  const speeds = towers.map((t) => t.speed);
  const spread = Math.max(...speeds) - Math.min(...speeds);
  state.balance = Math.max(0, Math.min(100, 100 - spread * 32));

  // Moving ink redline
  const inkLineSpeed = state.levelMode === 'hard' ? 95 : 55;
  state.inkLineY += state.inkLineDir * inkLineSpeed * dt;
  if (state.inkLineY < 250) {
    state.inkLineY = 250;
    state.inkLineDir = 1;
  } else if (state.inkLineY > 460) {
    state.inkLineY = 460;
    state.inkLineDir = -1;
  }

  if (state.hitFlashTimer > 0) {
    state.hitFlashTimer -= dt;
  }

  // Periodic animated ink spills on the scrolling parchment route (disabled in tutorial)
  let inkBlocked = false;
  if (!state.tutorialMode) {
    const isHard = state.levelMode === 'hard';
    const spawnInterval = isHard ? 2.6 : 4.2;
    const maxSpills = isHard ? 6 : 4;
    const spillSpeed = isHard ? 48 : 28;

    state.inkSpillTimer += dt;
    if (state.inkSpillTimer >= spawnInterval && state.inkSpills.length < maxSpills) {
      state.inkSpillTimer = 0;
      state.inkSpills.push({
        x: canvas.width + 40,
        y: 230 + Math.random() * 140,
        radius: 22 + Math.random() * 14,
        seed: Math.random() * 6.28,
        hitCooldown: 0,
        wasHit: false,
      });
    }

    for (let i = state.inkSpills.length - 1; i >= 0; i--) {
      const spill = state.inkSpills[i];
      spill.x -= spillSpeed * dt;
      if (spill.hitCooldown > 0) spill.hitCooldown -= dt;

      if (Math.hypot(spill.x - activeTower.x, spill.y - activeTower.y) < spill.radius + 42) {
        inkBlocked = true;
        spill.wasHit = true;
        if (spill.hitCooldown <= 0) {
          spill.hitCooldown = 1.4;
          state.rhythmStreak = 0;
          state.score = Math.max(0, state.score - 15);
          state.pressure = Math.min(100, state.pressure + 10);
          state.rhythmFeedback = 'INK HIT!';
          state.rhythmFeedbackTimer = 0.75;
          state.hitFlashTimer = 0.35;
          AudioEngine.playInkSplash();
        }
      }
      if (spill.x < -60) {
        if (!spill.wasHit) {
          state.score += 20;
        }
        state.inkSpills.splice(i, 1);
      }
    }
  }

  // Pressure dynamics
  const imbalancePenalty = (100 - state.balance) * 0.09;
  const inkProximity = !state.tutorialMode && Math.abs(state.inkLineY - activeTower.y) < 35 ? 5.5 : 0;
  const spillPenalty = inkBlocked ? 6.0 : 0;
  const relief = state.balance > 82 ? -2.2 : 0;
  state.pressure = Math.max(0, Math.min(100, state.pressure + (imbalancePenalty + inkProximity + spillPenalty + relief) * dt));

  // Scoring: gauge equalization + equilibrium bonus
  state.score += (state.balance / 20) * dt;
  if (state.balance >= 90) {
    state.equilibriumTimer += dt;
    if (state.equilibriumTimer >= 2.0) {
      state.equilibriumTimer = 0;
      state.score += 15;
    }
  } else {
    state.equilibriumTimer = 0;
  }

  if (state.pressure >= 100) {
    state.running = false;
    AudioEngine.playFailure();
    finalScoreEl.textContent = Math.floor(state.score);
    gameOverScreen.classList.remove('hidden');
  } else {
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) {
      state.running = false;
      AudioEngine.playVictory();
      const reward = state.levelMode === 'hard' ? 300 : state.levelMode === 'standard' ? 150 : 75;
      state.score += reward;
      if (!progress.completedLevels.includes(state.levelMode)) {
        progress.completedLevels.push(state.levelMode);
      }
      if (state.levelMode === 'standard' || state.levelMode === 'tutorial') {
        progress.level2Unlocked = true;
      }
      progress.bestScore = Math.max(progress.bestScore, Math.floor(state.score));
      saveProgress();
      updateMenuLocks();
      winScoreEl.textContent = `${Math.floor(state.score)} (+${reward} Completion Reward!)`;
      winScreen.classList.remove('hidden');
    }
  }

  updateMenuLocks();
updateHud();
}

function loop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
  lastTime = timestamp;

  if (state.running) {
    update(dt);
  }
  drawScene();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Digit1') state.selectedTower = 0;
  if (e.code === 'Digit2') state.selectedTower = 1;
  if (e.code === 'Digit3') state.selectedTower = 2;
  if (e.code === 'Digit4') state.selectedTower = 3;
  if (e.code === 'Digit5') state.selectedTower = 4;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    state.selectedTower = (state.selectedTower - 1 + towers.length) % towers.length;
  }
  if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    state.selectedTower = (state.selectedTower + 1) % towers.length;
  }
  if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowDown' || e.code === 'KeyS') {
    triggerRhythmBeat(true);
  }
  if (e.code === 'Space') {
    e.preventDefault();
    triggerRhythmBeat(false);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

canvas.addEventListener('pointerdown', (e) => {
  if (!state.running) return;
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
  let nearest = 0;
  let minDist = Infinity;
  towers.forEach((t, idx) => {
    const d = Math.abs(x - t.x);
    if (d < minDist) {
      minDist = d;
      nearest = idx;
    }
  });
  state.selectedTower = nearest;
  isDraggingRotor = true;
  lastPointerY = e.clientY;
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.running || !isDraggingRotor) return;
  const dy = lastPointerY - e.clientY;
  lastPointerY = e.clientY;
  const activeTower = towers[state.selectedTower];
  activeTower.pitch = Math.max(0, Math.min(90, activeTower.pitch + dy * 0.35));
});

window.addEventListener('pointerup', () => {
  isDraggingRotor = false;
});

canvas.addEventListener('wheel', (e) => {
  if (!state.running) return;
  e.preventDefault();
  const activeTower = towers[state.selectedTower];
  activeTower.pitch = Math.max(0, Math.min(90, activeTower.pitch - Math.sign(e.deltaY) * 4));
}, { passive: false });

startBtn.addEventListener('click', () => {
  AudioEngine.init();
  resetGame('standard');
  state.running = true;
  startScreen.classList.add('hidden');
  instructionsScreen.classList.add('hidden');
  exitScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  winScreen.classList.add('hidden');
});

hardBtn.addEventListener('click', () => {
  AudioEngine.init();
  resetGame('hard');
  state.running = true;
  startScreen.classList.add('hidden');
  instructionsScreen.classList.add('hidden');
  exitScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  winScreen.classList.add('hidden');
});

tutorialBtn.addEventListener('click', () => {
  AudioEngine.init();
  resetGame('tutorial');
  state.running = true;
  startScreen.classList.add('hidden');
  instructionsScreen.classList.add('hidden');
  exitScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  winScreen.classList.add('hidden');
});

instructionsBtn.addEventListener('click', () => {
  startScreen.classList.add('hidden');
  instructionsScreen.classList.remove('hidden');
});

backToMenuBtn.addEventListener('click', () => {
  instructionsScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
});

exitBtn.addEventListener('click', () => {
  state.running = false;
  startScreen.classList.add('hidden');
  exitScreen.classList.remove('hidden');
  rhythmEl.textContent = 'CLOSED';
});

reopenMenuBtn.addEventListener('click', () => {
  exitScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
  rhythmEl.textContent = 'READY';
});

restartBtn.addEventListener('click', () => {
  resetGame();
  state.running = true;
  gameOverScreen.classList.add('hidden');
});

gameoverMenuBtn.addEventListener('click', () => {
  gameOverScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
  rhythmEl.textContent = 'READY';
});

winRestartBtn.addEventListener('click', () => {
  resetGame();
  state.running = true;
  winScreen.classList.add('hidden');
});

winMenuBtn.addEventListener('click', () => {
  winScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
  rhythmEl.textContent = 'READY';
});

updateMenuLocks();
updateHud();
lastTime = performance.now();
requestAnimationFrame(loop);
