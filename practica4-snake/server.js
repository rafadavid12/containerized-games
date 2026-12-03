const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3000;
const DB_DIR = process.env.DB_DIR || path.join(__dirname, 'data');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

const dbPath = path.join(DB_DIR, 'snake_top10.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('Error al conectar BD:', err.message);
  else console.log(`[BD] Base de datos conectada en: ${dbPath}`);
});

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS top_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      player_name TEXT NOT NULL,
      score INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'src', 'public')));

app.get('/api/top-ten', (req, res) => {
  db.all('SELECT player_name, score, created_at FROM top_scores ORDER BY score DESC, created_at ASC LIMIT 10', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/healthz', (req, res) => {
  res.status(200).send('OK');
});

function saveScore(name, score) {
  if (score <= 0) return;
  const stmt = db.prepare('INSERT INTO top_scores (player_name, score) VALUES (?, ?)');
  stmt.run([name, score], function (err) {
    if (err) console.error('[BD Error]:', err.message);
    else console.log(`[BD] Puntaje guardado: ${name} -> ${score}`);
  });
  stmt.finalize();
}

// ---------------- LÓGICA DE JUEGO ESTILO GOOGLE SNAKE ----------------
const GRID_SIZE = 20; // 20x20 casillas amplias como en el juego original
const players = new Map();
let currentApple = null;

function getRandomFreeTile() {
  const occupied = new Set();
  players.forEach((p) => {
    if (p.alive) {
      p.body.forEach((seg) => occupied.add(`${seg.x},${seg.y}`));
    }
  });

  let x, y, tries = 0;
  do {
    x = Math.floor(Math.random() * GRID_SIZE);
    y = Math.floor(Math.random() * GRID_SIZE);
    tries++;
  } while (occupied.has(`${x},${y}`) && tries < 200);

  return { x, y };
}

function spawnSingleApple() {
  const pos = getRandomFreeTile();
  return { x: pos.x, y: pos.y };
}

currentApple = spawnSingleApple();

// Paleta de colores atractivos estilo Google Snake
const SNAKE_COLORS = [
  { body: '#4285F4', dark: '#3367D6' }, // Azul clásico
  { body: '#EA4335', dark: '#C5221F' }, // Rojo
  { body: '#FBBC04', dark: '#E37400' }, // Amarillo/Naranja
  { body: '#9333EA', dark: '#7E22CE' }, // Morado
  { body: '#06B6D4', dark: '#0891B2' }, // Cian
  { body: '#EC4899', dark: '#DB2777' }  // Rosa
];

wss.on('connection', (ws) => {
  const playerId = Math.random().toString(36).substring(2, 9);
  const colorScheme = SNAKE_COLORS[players.size % SNAKE_COLORS.length];

  const startX = Math.floor(Math.random() * (GRID_SIZE - 8)) + 4;
  const startY = Math.floor(Math.random() * (GRID_SIZE - 8)) + 4;

  const player = {
    id: playerId,
    name: `Jugador-${playerId.substring(0, 4)}`,
    colors: colorScheme,
    body: [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY }
    ],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    score: 0,
    alive: true,
    ws: ws
  };

  players.set(playerId, player);

  ws.send(JSON.stringify({
    type: 'INIT',
    playerId: playerId,
    gridSize: GRID_SIZE,
    colors: colorScheme
  }));

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      if (data.type === 'SET_NAME') {
        player.name = (data.name || '').substring(0, 15) || player.name;
      } else if (data.type === 'CHANGE_DIR') {
        const { x, y } = data.dir;
        if (x !== -player.dir.x || y !== -player.dir.y) {
          player.nextDir = { x, y };
        }
      } else if (data.type === 'RESPAWN') {
        respawnPlayer(player);
      }
    } catch (e) {}
  });

  ws.on('close', () => {
    if (player.alive && player.score > 0) {
      saveScore(player.name, player.score);
    }
    players.delete(playerId);
  });
});

function respawnPlayer(player) {
  const startX = Math.floor(Math.random() * (GRID_SIZE - 8)) + 4;
  const startY = Math.floor(Math.random() * (GRID_SIZE - 8)) + 4;
  player.body = [
    { x: startX, y: startY },
    { x: startX - 1, y: startY },
    { x: startX - 2, y: startY }
  ];
  player.dir = { x: 1, y: 0 };
  player.nextDir = { x: 1, y: 0 };
  player.score = 0;
  player.alive = true;
}

// Tick a 115 ms para movimiento fluido y reactivo
const TICK_RATE = 115;
setInterval(() => {
  let appleEaten = false;

  players.forEach((p) => {
    if (!p.alive) return;
    p.dir = p.nextDir;
    const head = { ...p.body[0] };
    head.x += p.dir.x;
    head.y += p.dir.y;

    // Paredes
    if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
      handleDeath(p);
      return;
    }

    // Auto-colisión
    for (let i = 0; i < p.body.length; i++) {
      if (p.body[i].x === head.x && p.body[i].y === head.y) {
        handleDeath(p);
        return;
      }
    }

    // Colisión con otros jugadores
    players.forEach((other) => {
      if (!other.alive) return;
      other.body.forEach((seg, idx) => {
        if (other.id === p.id && idx === 0) return;
        if (seg.x === head.x && seg.y === head.y) {
          handleDeath(p);
        }
      });
    });

    if (!p.alive) return;

    p.body.unshift(head);

    // Comer la manzana única
    if (currentApple && head.x === currentApple.x && head.y === currentApple.y) {
      p.score += 10;
      appleEaten = true;
    } else {
      p.body.pop();
    }
  });

  if (appleEaten || !currentApple) {
    currentApple = spawnSingleApple();
  }

  const snapshot = {
    type: 'STATE',
    apple: currentApple,
    players: Array.from(players.values()).map(p => ({
      id: p.id,
      name: p.name,
      colors: p.colors,
      body: p.body,
      dir: p.dir,
      score: p.score,
      alive: p.alive
    }))
  };

  const payload = JSON.stringify(snapshot);
  players.forEach((p) => {
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(payload);
    }
  });
}, TICK_RATE);

function handleDeath(player) {
  player.alive = false;
  saveScore(player.name, player.score);
  if (player.ws.readyState === WebSocket.OPEN) {
    player.ws.send(JSON.stringify({
      type: 'DEAD',
      finalScore: player.score
    }));
  }
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Servidor Snake] Corriendo en http://0.0.0.0:${PORT}`);
});