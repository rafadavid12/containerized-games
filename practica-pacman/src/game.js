const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const powerTimerEl = document.getElementById('power-timer');
const livesEl = document.getElementById('lives-display');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg = document.getElementById('overlay-msg');

const TILE_SIZE = 30;
const ROWS = 21;
const COLS = 19;

// Mapa simétrico y equilibrado arriba y abajo
// 1: Pared, 0: Punto, 2: Vacío, 3: Super Píldora, 4: Puerta de fantasmas
const MAP = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,3,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,3,1],
  [1,0,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1,0,1],
  [1,0,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1,0,1],
  [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
  [1,0,1,1,0,1,0,1,1,1,1,1,0,1,0,1,1,0,1],
  [1,0,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,0,1],
  [1,1,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1,1,1],
  [2,2,2,1,0,1,0,0,0,0,0,0,0,1,0,1,2,2,2],
  [1,1,1,1,0,1,0,1,1,4,1,1,0,1,0,1,1,1,1],
  [0,0,0,0,0,0,0,1,2,2,2,1,0,0,0,0,0,0,0],
  [1,1,1,1,0,1,0,1,1,1,1,1,0,1,0,1,1,1,1],
  [2,2,2,1,0,1,0,0,0,2,0,0,0,1,0,1,2,2,2],
  [1,1,1,1,0,1,0,1,1,1,1,1,0,1,0,1,1,1,1],
  [1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1],
  [1,0,1,1,0,1,1,1,0,1,0,1,1,1,0,1,1,0,1],
  [1,0,1,1,0,1,1,1,0,2,0,1,1,1,0,1,1,0,1],
  [1,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,1],
  [1,0,1,1,1,1,0,1,1,1,1,1,0,1,1,1,1,0,1],
  [1,3,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,3,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

let grid = [];
let score = 0;
let lives = 3;
let gameState = 'START';
let frightenedTime = 0;
let combo = 0;
let audioMuted = false;

// Sistema de Frutas Clásicas en el centro (col 9, fila 12)
const FRUITS = [
  { icon: '🍒', pts: 100, color: '#ff0055' },
  { icon: '🍓', pts: 300, color: '#ff3366' },
  { icon: '🍊', pts: 500, color: '#ff9900' },
  { icon: '🍎', pts: 700, color: '#ff0000' },
  { icon: '🍈', pts: 1000, color: '#00ff66' }
];

let activeFruit = null;
let fruitSpawnTimer = 8.0;
let fruitIndex = 0;
let floatingTexts = [];

let audioCtx = null;
function beep(freq, type = 'sine', dur = 0.07) {
  if (audioMuted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    g.gain.setValueAtTime(0.06, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch (e) {}
}

function playFruitSound() {
  beep(587, 'triangle', 0.1);
  setTimeout(() => beep(880, 'triangle', 0.18), 90);
}

const pacman = {
  col: 9, row: 16,
  x: 9 * TILE_SIZE + 15, y: 16 * TILE_SIZE + 15,
  dirX: 0, dirY: 0,
  nextDirX: 0, nextDirY: 0,
  progress: 0,
  speedTilesPerSec: 5.2,
  mouth: 0.2, mouthDir: 1
};

let ghosts = [];

function createGhosts() {
  ghosts = [
    { name: 'Blinky', col: 9, row: 8,  dirX: 1,  dirY: 0,  color: '#ff0033', speed: 4.4, wait: 0,   inHouse: false, frightened: false },
    { name: 'Pinky',  col: 9, row: 10, dirX: 0,  dirY: -1, color: '#ffb8ff', speed: 4.2, wait: 1.0, inHouse: true,  frightened: false },
    { name: 'Inky',   col: 8, row: 10, dirX: 1,  dirY: 0,  color: '#00ffff', speed: 4.0, wait: 3.0, inHouse: true,  frightened: false },
    { name: 'Clyde',  col: 10,row: 10, dirX: -1, dirY: 0,  color: '#ffb847', speed: 3.8, wait: 5.0, inHouse: true,  frightened: false }
  ];
  ghosts.forEach(g => {
    g.x = g.col * TILE_SIZE + 15;
    g.y = g.row * TILE_SIZE + 15;
    g.progress = 0;
  });
}

function isWalkable(c, r, allowDoor = false) {
  if (r === 10 && (c < 0 || c >= COLS)) return true; // Túnel
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
  const tile = grid[r][c];
  if (tile === 1) return false;
  if (tile === 4) return allowDoor;
  return true;
}

document.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (e.key.toLowerCase() === 'm') { audioMuted = !audioMuted; return; }

  if (gameState !== 'PLAYING') {
    startNewGame();
    return;
  }

  if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w')    { pacman.nextDirX = 0;  pacman.nextDirY = -1; }
  if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's')  { pacman.nextDirX = 0;  pacman.nextDirY = 1; }
  if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a')  { pacman.nextDirX = -1; pacman.nextDirY = 0; }
  if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') { pacman.nextDirX = 1;  pacman.nextDirY = 0; }
});

function addFloatingText(text, x, y, color = '#ffe600') {
  floatingTexts.push({ text, x, y, color, life: 1.2 });
}

function updateFruit(dt) {
  if (activeFruit) {
    activeFruit.timer -= dt;
    if (Math.hypot(pacman.x - activeFruit.x, pacman.y - activeFruit.y) < 20) {
      score += activeFruit.pts;
      scoreEl.textContent = score;
      playFruitSound();
      addFloatingText(`+${activeFruit.pts}`, activeFruit.x, activeFruit.y, activeFruit.color);
      activeFruit = null;
      fruitSpawnTimer = 14.0;
      fruitIndex = (fruitIndex + 1) % FRUITS.length;
    } else if (activeFruit.timer <= 0) {
      activeFruit = null;
      fruitSpawnTimer = 12.0;
    }
  } else {
    fruitSpawnTimer -= dt;
    if (fruitSpawnTimer <= 0) {
      const f = FRUITS[fruitIndex];
      activeFruit = {
        icon: f.icon,
        pts: f.pts,
        color: f.color,
        col: 9,
        row: 12,
        x: 9 * TILE_SIZE + 15,
        y: 12 * TILE_SIZE + 15,
        timer: 10.0
      };
    }
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    floatingTexts[i].y -= 25 * dt;
    floatingTexts[i].life -= dt;
    if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
  }
}

function updatePacman(dt) {
  if (pacman.dirX === 0 && pacman.dirY === 0) {
    if ((pacman.nextDirX !== 0 || pacman.nextDirY !== 0) &&
        isWalkable(pacman.col + pacman.nextDirX, pacman.row + pacman.nextDirY, false)) {
      pacman.dirX = pacman.nextDirX;
      pacman.dirY = pacman.nextDirY;
    }
  } else {
    if (pacman.nextDirX === -pacman.dirX && pacman.nextDirY === -pacman.dirY) {
      pacman.col += pacman.dirX;
      pacman.row += pacman.dirY;
      pacman.dirX = pacman.nextDirX;
      pacman.dirY = pacman.nextDirY;
      pacman.progress = 1 - pacman.progress;
    }

    pacman.progress += pacman.speedTilesPerSec * dt;

    if (pacman.progress >= 1) {
      pacman.col += pacman.dirX;
      pacman.row += pacman.dirY;
      pacman.progress = 0;

      if (pacman.col < 0) pacman.col = COLS - 1;
      if (pacman.col >= COLS) pacman.col = 0;

      eatPellet(pacman.col, pacman.row);

      if ((pacman.nextDirX !== 0 || pacman.nextDirY !== 0) &&
          isWalkable(pacman.col + pacman.nextDirX, pacman.row + pacman.nextDirY, false)) {
        pacman.dirX = pacman.nextDirX;
        pacman.dirY = pacman.nextDirY;
      } else if (!isWalkable(pacman.col + pacman.dirX, pacman.row + pacman.dirY, false)) {
        pacman.dirX = 0;
        pacman.dirY = 0;
      }
    }
  }

  pacman.x = (pacman.col + pacman.dirX * pacman.progress) * TILE_SIZE + 15;
  pacman.y = (pacman.row + pacman.dirY * pacman.progress) * TILE_SIZE + 15;

  pacman.mouth += 1.5 * dt * pacman.mouthDir;
  if (pacman.mouth > 0.38) pacman.mouthDir = -1;
  if (pacman.mouth < 0.04) pacman.mouthDir = 1;
}

function eatPellet(c, r) {
  if (!grid[r]) return;
  if (grid[r][c] === 0) {
    grid[r][c] = 2;
    score += 10;
    scoreEl.textContent = score;
    beep(440, 'sine', 0.04);
    checkWin();
  } else if (grid[r][c] === 3) {
    grid[r][c] = 2;
    score += 50;
    scoreEl.textContent = score;
    frightenedTime = 9.0;
    combo = 0;
    // Al comer una Super Píldora, todos los fantasmas actuales pasan a estado vulnerable
    ghosts.forEach(g => {
      g.frightened = true;
    });
    beep(720, 'triangle', 0.25);
    checkWin();
  }
}

function updateGhosts(dt) {
  ghosts.forEach(g => {
    if (g.wait > 0) {
      g.wait -= dt;
      return;
    }

    if (g.inHouse) {
      const targetX = 9 * TILE_SIZE + 15;
      const targetY = 8 * TILE_SIZE + 15;
      const speedPx = 90 * dt;

      if (Math.abs(g.x - targetX) > 2) {
        g.x += Math.sign(targetX - g.x) * speedPx;
      } else {
        g.x = targetX;
        g.y -= speedPx;
        if (g.y <= targetY) {
          g.y = targetY;
          g.col = 9;
          g.row = 8;
          g.inHouse = false;
          g.progress = 0;
          g.dirX = Math.random() < 0.5 ? -1 : 1;
          g.dirY = 0;
        }
      }
      return;
    }

    // La velocidad depende de si ESE fantasma específico está asustado
    const curSpeed = g.frightened ? g.speed * 0.55 : g.speed;
    g.progress += curSpeed * dt;

    if (g.progress >= 1) {
      g.col += g.dirX;
      g.row += g.dirY;
      g.progress = 0;

      if (g.col < 0) g.col = COLS - 1;
      if (g.col >= COLS) g.col = 0;

      const dirs = [
        { x: 1, y: 0 }, { x: -1, y: 0 },
        { x: 0, y: 1 }, { x: 0, y: -1 }
      ].filter(d => {
        if (d.x === -g.dirX && d.y === -g.dirY) return false;
        return isWalkable(g.col + d.x, g.row + d.y, false);
      });

      if (dirs.length === 0) {
        if (isWalkable(g.col - g.dirX, g.row - g.dirY, false)) {
          g.dirX = -g.dirX;
          g.dirY = -g.dirY;
        } else {
          g.dirX = 0;
          g.dirY = 0;
        }
      } else {
        if (g.frightened) {
          // Si este fantasma está asustado, huye de Pac-Man
          dirs.sort((a, b) => {
            const da = Math.hypot((g.col + a.x) - pacman.col, (g.row + a.y) - pacman.row);
            const db = Math.hypot((g.col + b.x) - pacman.col, (g.row + b.y) - pacman.row);
            return db - da;
          });
          g.dirX = dirs[0].x;
          g.dirY = dirs[0].y;
        } else if (Math.random() < 0.65) {
          // Si no está asustado, persigue a Pac-Man
          dirs.sort((a, b) => {
            const da = Math.hypot((g.col + a.x) - pacman.col, (g.row + a.y) - pacman.row);
            const db = Math.hypot((g.col + b.x) - pacman.col, (g.row + b.y) - pacman.row);
            return da - db;
          });
          g.dirX = dirs[0].x;
          g.dirY = dirs[0].y;
        } else {
          const pick = dirs[Math.floor(Math.random() * dirs.length)];
          g.dirX = pick.x;
          g.dirY = pick.y;
        }
      }
    }

    g.x = (g.col + g.dirX * g.progress) * TILE_SIZE + 15;
    g.y = (g.row + g.dirY * g.progress) * TILE_SIZE + 15;

    // Colisión con Pac-Man
    if (Math.hypot(pacman.x - g.x, pacman.y - g.y) < 20) {
      if (g.frightened) {
        combo++;
        const pts = 200 * combo;
        score += pts;
        scoreEl.textContent = score;
        beep(920, 'square', 0.25);
        addFloatingText(`+${pts}`, g.x, g.y, '#00f0ff');
        
        // Al ser comido y enviarse a la casa, pierde el efecto vulnerable y renace normal
        g.frightened = false;
        g.col = 9;
        g.row = 10;
        g.x = 9 * TILE_SIZE + 15;
        g.y = 10 * TILE_SIZE + 15;
        g.inHouse = true;
        g.wait = 1.5;
        g.progress = 0;
      } else {
        lives--;
        livesEl.textContent = '🟡'.repeat(Math.max(0, lives));
        beep(150, 'sawtooth', 0.45);
        if (lives <= 0) {
          gameState = 'GAMEOVER';
          overlayTitle.textContent = 'GAME OVER';
          overlayMsg.innerHTML = 'Presiona <strong>ESPACIO</strong> para jugar de nuevo';
          overlay.classList.remove('hidden');
        } else {
          resetRound();
        }
      }
    }
  });

  if (frightenedTime > 0) {
    frightenedTime -= dt;
    // Si ya te comiste a todos los fantasmas azules o se acabó el tiempo, apagar el cronómetro
    const anyFrightened = ghosts.some(g => g.frightened);
    if (frightenedTime <= 0 || !anyFrightened) {
      frightenedTime = 0;
      ghosts.forEach(g => { g.frightened = false; });
      powerTimerEl.textContent = 'OFF';
      powerTimerEl.style.color = '#fff';
    } else {
      powerTimerEl.textContent = frightenedTime.toFixed(1) + 's';
      powerTimerEl.style.color = '#00f0ff';
    }
  }
}

function checkWin() {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (grid[r][c] === 0 || grid[r][c] === 3) return;
    }
  }
  gameState = 'VICTORY';
  overlayTitle.textContent = '¡NIVEL COMPLETADO!';
  overlayMsg.innerHTML = `Puntaje: ${score} | Presiona <strong>ESPACIO</strong> para reiniciar`;
  overlay.classList.remove('hidden');
}

function resetRound() {
  pacman.col = 9; pacman.row = 16;
  pacman.x = 9 * TILE_SIZE + 15; pacman.y = 16 * TILE_SIZE + 15;
  pacman.dirX = 0; pacman.dirY = 0;
  pacman.nextDirX = 0; pacman.nextDirY = 0;
  pacman.progress = 0;
  frightenedTime = 0;
  activeFruit = null;
  fruitSpawnTimer = 8.0;
  powerTimerEl.textContent = 'OFF';
  powerTimerEl.style.color = '#fff';
  createGhosts();
}

function startNewGame() {
  grid = JSON.parse(JSON.stringify(MAP));
  score = 0;
  lives = 3;
  fruitIndex = 0;
  scoreEl.textContent = '0';
  livesEl.textContent = '🟡🟡🟡';
  resetRound();
  eatPellet(pacman.col, pacman.row);
  gameState = 'PLAYING';
  overlay.classList.add('hidden');
}

function draw() {
  ctx.fillStyle = '#020408';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = grid[r][c];
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      if (tile === 1) {
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 6;
        ctx.shadowColor = '#00f0ff';
        ctx.strokeRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
      } else if (tile === 4) {
        ctx.strokeStyle = '#ff007f';
        ctx.lineWidth = 4;
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ff007f';
        ctx.beginPath();
        ctx.moveTo(x, y + 15);
        ctx.lineTo(x + TILE_SIZE, y + 15);
        ctx.stroke();
      } else if (tile === 0) {
        ctx.fillStyle = '#ffe600';
        ctx.shadowBlur = 4;
        ctx.shadowColor = '#ffe600';
        ctx.beginPath();
        ctx.arc(x + 15, y + 15, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (tile === 3) {
        const pulse = Math.sin(Date.now() / 140) * 2;
        ctx.fillStyle = '#ff0055';
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#ff0055';
        ctx.beginPath();
        ctx.arc(x + 15, y + 15, 7 + pulse, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Dibujar Fruta de Bono en el centro si está activa
  if (activeFruit) {
    const bounce = Math.sin(Date.now() / 150) * 2;
    ctx.save();
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowBlur = 14;
    ctx.shadowColor = activeFruit.color;
    ctx.fillText(activeFruit.icon, activeFruit.x, activeFruit.y + bounce);
    ctx.restore();
  }

  // Dibujar Pac-Man
  let angle = 0;
  if (pacman.dirX === -1) angle = Math.PI;
  if (pacman.dirY === -1) angle = 1.5 * Math.PI;
  if (pacman.dirY === 1)  angle = 0.5 * Math.PI;

  ctx.fillStyle = '#ffe600';
  ctx.shadowBlur = 14;
  ctx.shadowColor = '#ffe600';
  ctx.beginPath();
  ctx.arc(pacman.x, pacman.y, 12, angle + pacman.mouth * Math.PI, angle + (2 - pacman.mouth) * Math.PI);
  ctx.lineTo(pacman.x, pacman.y);
  ctx.closePath();
  ctx.fill();

  // Dibujar Fantasmas
  ghosts.forEach(g => {
    ctx.shadowBlur = 12;
    if (g.frightened) {
      const flash = frightenedTime < 2.5 && Math.floor(frightenedTime * 5) % 2 === 0;
      ctx.fillStyle = flash ? '#ffffff' : '#1d4ed8';
      ctx.shadowColor = flash ? '#ffffff' : '#3b82f6';
    } else {
      ctx.fillStyle = g.color;
      ctx.shadowColor = g.color;
    }

    ctx.beginPath();
    ctx.arc(g.x, g.y - 2, 12, Math.PI, 0, false);
    ctx.lineTo(g.x + 12, g.y + 12);
    ctx.lineTo(g.x + 6,  g.y + 8);
    ctx.lineTo(g.x,      g.y + 12);
    ctx.lineTo(g.x - 6,  g.y + 8);
    ctx.lineTo(g.x - 12, g.y + 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(g.x - 4, g.y - 3, 3.5, 0, Math.PI * 2);
    ctx.arc(g.x + 4, g.y - 3, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = g.frightened ? '#ff0055' : '#020408';
    ctx.beginPath();
    ctx.arc(g.x - 4 + g.dirX * 1.5, g.y - 3 + g.dirY * 1.5, 1.8, 0, Math.PI * 2);
    ctx.arc(g.x + 4 + g.dirX * 1.5, g.y - 3 + g.dirY * 1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  });

  // Dibujar textos flotantes (+100, +200, etc.)
  floatingTexts.forEach(ft => {
    ctx.save();
    ctx.font = 'bold 14px Orbitron, monospace';
    ctx.fillStyle = ft.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = ft.color;
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  });
}

grid = JSON.parse(JSON.stringify(MAP));
createGhosts();

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (gameState === 'PLAYING') {
    updatePacman(dt);
    updateGhosts(dt);
    updateFruit(dt);
  }
  draw();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);