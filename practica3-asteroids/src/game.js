const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const levelEl = document.getElementById('level');

let score = 0;
let lives = 3;
let level = 1;
let gameOver = false;

const ship = {
  x: canvas.width / 2,
  y: canvas.height / 2,
  r: 14,
  a: 90 / 180 * Math.PI,
  rot: 0,
  thrusting: false,
  thrust: { x: 0, y: 0 }
};

let asteroids = [];
let lasers = [];

document.addEventListener('keydown', (e) => {
  if (gameOver && e.code === 'Space') restartGame();
  if (e.code === 'ArrowLeft' || e.key === 'a' || e.key === 'A') ship.rot = 0.07;
  if (e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') ship.rot = -0.07;
  if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') ship.thrusting = true;
  if (e.code === 'Space') shootLaser();
});

document.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') ship.rot = 0;
  if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') ship.thrusting = false;
});

function createAsteroid(x, y, r) {
  const lvlMult = 1 + 0.1 * level;
  return {
    x: x,
    y: y,
    xv: (Math.random() - 0.5) * 2 * lvlMult,
    yv: (Math.random() - 0.5) * 2 * lvlMult,
    r: r,
    a: Math.random() * Math.PI * 2,
    vert: Math.floor(Math.random() * 4 + 7),
    offs: Array.from({ length: 12 }, () => Math.random() * 0.4 + 0.8)
  };
}

function initAsteroids() {
  asteroids = [];
  for (let i = 0; i < 4 + level; i++) {
    let x, y;
    do {
      x = Math.random() * canvas.width;
      y = Math.random() * canvas.height;
    } while (Math.hypot(ship.x - x, ship.y - y) < 160);
    asteroids.push(createAsteroid(x, y, 40));
  }
}

function shootLaser() {
  if (lasers.length < 5 && !gameOver) {
    lasers.push({
      x: ship.x + 4 / 3 * ship.r * Math.cos(ship.a),
      y: ship.y - 4 / 3 * ship.r * Math.sin(ship.a),
      xv: 6 * Math.cos(ship.a),
      yv: -6 * Math.sin(ship.a),
      life: 60
    });
  }
}

function restartGame() {
  score = 0;
  lives = 3;
  level = 1;
  gameOver = false;
  ship.x = canvas.width / 2;
  ship.y = canvas.height / 2;
  ship.thrust = { x: 0, y: 0 };
  scoreEl.textContent = score;
  livesEl.textContent = lives;
  levelEl.textContent = level;
  initAsteroids();
}

function update() {
  if (ship.thrusting) {
    ship.thrust.x += 0.1 * Math.cos(ship.a);
    ship.thrust.y -= 0.1 * Math.sin(ship.a);
  } else {
    ship.thrust.x *= 0.98;
    ship.thrust.y *= 0.98;
  }
  ship.x += ship.thrust.x;
  ship.y += ship.thrust.y;
  ship.a += ship.rot;

  if (ship.x < 0 - ship.r) ship.x = canvas.width + ship.r;
  if (ship.x > canvas.width + ship.r) ship.x = 0 - ship.r;
  if (ship.y < 0 - ship.r) ship.y = canvas.height + ship.r;
  if (ship.y > canvas.height + ship.r) ship.y = 0 - ship.r;

  for (let i = lasers.length - 1; i >= 0; i--) {
    lasers[i].x += lasers[i].xv;
    lasers[i].y += lasers[i].yv;
    lasers[i].life--;

    if (lasers[i].x < 0) lasers[i].x = canvas.width;
    if (lasers[i].x > canvas.width) lasers[i].x = 0;
    if (lasers[i].y < 0) lasers[i].y = canvas.height;
    if (lasers[i].y > canvas.height) lasers[i].y = 0;

    if (lasers[i].life <= 0) lasers.splice(i, 1);
  }

  for (let i = asteroids.length - 1; i >= 0; i--) {
    let a = asteroids[i];
    a.x += a.xv;
    a.y += a.yv;

    if (a.x < 0 - a.r) a.x = canvas.width + a.r;
    if (a.x > canvas.width + a.r) a.x = 0 - a.r;
    if (a.y < 0 - a.r) a.y = canvas.height + a.r;
    if (a.y > canvas.height + a.r) a.y = 0 - a.r;

    for (let j = lasers.length - 1; j >= 0; j--) {
      if (Math.hypot(lasers[j].x - a.x, lasers[j].y - a.y) < a.r) {
        lasers.splice(j, 1);
        score += a.r > 25 ? 20 : 50;
        scoreEl.textContent = score;

        if (a.r > 20) {
          asteroids.push(createAsteroid(a.x, a.y, a.r / 2));
          asteroids.push(createAsteroid(a.x, a.y, a.r / 2));
        }
        asteroids.splice(i, 1);
        break;
      }
    }

    if (!gameOver && a && Math.hypot(ship.x - a.x, ship.y - a.y) < ship.r + a.r) {
      lives--;
      livesEl.textContent = lives;
      ship.x = canvas.width / 2;
      ship.y = canvas.height / 2;
      ship.thrust = { x: 0, y: 0 };
      if (lives <= 0) gameOver = true;
    }
  }

  if (asteroids.length === 0) {
    level++;
    levelEl.textContent = level;
    initAsteroids();
  }
}

function render() {
  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.shadowBlur = 12;
  ctx.shadowColor = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(
    ship.x + 4 / 3 * ship.r * Math.cos(ship.a),
    ship.y - 4 / 3 * ship.r * Math.sin(ship.a)
  );
  ctx.lineTo(
    ship.x - ship.r * (2 / 3 * Math.cos(ship.a) + Math.sin(ship.a)),
    ship.y + ship.r * (2 / 3 * Math.sin(ship.a) - Math.cos(ship.a))
  );
  ctx.lineTo(
    ship.x - ship.r * (2 / 3 * Math.cos(ship.a) - Math.sin(ship.a)),
    ship.y + ship.r * (2 / 3 * Math.sin(ship.a) + Math.cos(ship.a))
  );
  ctx.closePath();
  ctx.stroke();

  if (ship.thrusting) {
    ctx.strokeStyle = '#f97316';
    ctx.shadowColor = '#f97316';
    ctx.beginPath();
    ctx.moveTo(
      ship.x - ship.r * (2 / 3 * Math.cos(ship.a) + 0.5 * Math.sin(ship.a)),
      ship.y + ship.r * (2 / 3 * Math.sin(ship.a) - 0.5 * Math.cos(ship.a))
    );
    ctx.lineTo(
      ship.x - ship.r * 5 / 3 * Math.cos(ship.a),
      ship.y + ship.r * 5 / 3 * Math.sin(ship.a)
    );
    ctx.lineTo(
      ship.x - ship.r * (2 / 3 * Math.cos(ship.a) - 0.5 * Math.sin(ship.a)),
      ship.y + ship.r * (2 / 3 * Math.sin(ship.a) + 0.5 * Math.cos(ship.a))
    );
    ctx.stroke();
  }

  ctx.fillStyle = '#ec4899';
  ctx.shadowColor = '#ec4899';
  lasers.forEach(l => {
    ctx.beginPath();
    ctx.arc(l.x, l.y, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.strokeStyle = '#a855f7';
  ctx.shadowColor = '#a855f7';
  asteroids.forEach(a => {
    ctx.beginPath();
    ctx.moveTo(
      a.x + a.r * a.offs[0] * Math.cos(a.a),
      a.y + a.r * a.offs[0] * Math.sin(a.a)
    );
    for (let j = 1; j < a.vert; j++) {
      ctx.lineTo(
        a.x + a.r * a.offs[j] * Math.cos(a.a + j * Math.PI * 2 / a.vert),
        a.y + a.r * a.offs[j] * Math.sin(a.a + j * Math.PI * 2 / a.vert)
      );
    }
    ctx.closePath();
    ctx.stroke();
  });

  if (gameOver) {
    ctx.fillStyle = '#ef4444';
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#ef4444';
    ctx.font = '36px Orbitron';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 20);

    ctx.fillStyle = '#94a3b8';
    ctx.shadowBlur = 0;
    ctx.font = '18px Orbitron';
    ctx.fillText('Presiona Espacio para reiniciar', canvas.width / 2, canvas.height / 2 + 30);
  }
}

function loop() {
  update();
  render();
  requestAnimationFrame(loop);
}

initAsteroids();
loop();