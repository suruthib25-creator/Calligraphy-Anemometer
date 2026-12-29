const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const balanceEl = document.getElementById('balance');
const pressureEl = document.getElementById('pressure');
const rhythmEl = document.getElementById('rhythm');
const startScreen = document.getElementById('start-screen');
const startBtn = document.getElementById('start-btn');

const state = {
  running: false,
  score: 0,
  balance: 100,
  pressure: 24,
  time: 0,
};

const towers = [
  { x: 180, y: 310, angle: 0, speed: 1.6, label: 'West Tower' },
  { x: 450, y: 260, angle: 0.8, speed: 1.6, label: 'Central Spire' },
  { x: 720, y: 310, angle: 1.6, speed: 1.6, label: 'East Tower' },
];

let lastTime = 0;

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

  // Subtle calligraphy ruling lines
  ctx.strokeStyle = 'rgba(120, 88, 45, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 70; y < canvas.height; y += 44) {
    ctx.beginPath();
    ctx.moveTo(36, y);
    ctx.lineTo(canvas.width - 36, y);
    ctx.stroke();
  }
}

function drawBrassRotor(tower) {
  // Tower pedestal
  ctx.fillStyle = '#7c5a27';
  ctx.fillRect(tower.x - 10, tower.y, 20, 170);

  ctx.strokeStyle = '#4a3312';
  ctx.lineWidth = 2;
  ctx.strokeRect(tower.x - 10, tower.y, 20, 170);

  // Brass hub
  ctx.save();
  ctx.translate(tower.x, tower.y);
  ctx.rotate(tower.angle);

  ctx.strokeStyle = '#8c6b32';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    const a = (Math.PI * 2 * i) / 3;
    const cx = Math.cos(a) * 44;
    const cy = Math.sin(a) * 44;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cx, cy);
    ctx.stroke();

    // Anemometer cup
    ctx.fillStyle = '#c89e4c';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c4118';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.fillStyle = '#b08435';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tower label
  ctx.fillStyle = '#3e2b18';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(tower.label, tower.x, tower.y + 195);
}

function drawScene() {
  drawParchment();

  // Title watermark
  ctx.fillStyle = 'rgba(62, 43, 24, 0.22)';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('G0861 — Calligraphy Anemometer', canvas.width / 2, 44);

  for (const tower of towers) {
    drawBrassRotor(tower);
  }
}

function update(dt) {
  state.time += dt;
  for (const tower of towers) {
    tower.angle += tower.speed * dt;
  }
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

startBtn.addEventListener('click', () => {
  state.running = true;
  startScreen.classList.add('hidden');
  rhythmEl.textContent = 'ACTIVE';
});

scoreEl.textContent = state.score;
balanceEl.textContent = `${state.balance}%`;
pressureEl.textContent = `${state.pressure}%`;

lastTime = performance.now();
requestAnimationFrame(loop);
