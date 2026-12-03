const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const livePlayersEl = document.getElementById('live-players');
const top10ListEl = document.getElementById('top10-list');
const playerNameInput = document.getElementById('player-name');
const btnUpdateName = document.getElementById('btn-update-name');
const btnRefreshTop = document.getElementById('btn-refresh-top');
const deathModal = document.getElementById('death-modal');
const finalScoreText = document.getElementById('final-score-text');
const btnRespawn = document.getElementById('btn-respawn');

let myPlayerId = null;
let gridSize = 20;
let tileSize = canvas.width / gridSize;
let gameState = { players: [], apple: null };

const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const wsUrl = `${protocol}//${window.location.host}`;
const socket = new WebSocket(wsUrl);

socket.onopen = () => {
  console.log('[WS] Conectado a la partida');
  loadTopTen();
};

socket.onmessage = (event) => {
  const data = JSON.parse(event.data);

  if (data.type === 'INIT') {
    myPlayerId = data.playerId;
    gridSize = data.gridSize;
    tileSize = canvas.width / gridSize;
    playerNameInput.value = `Jugador-${myPlayerId.substring(0, 4)}`;
  } else if (data.type === 'STATE') {
    gameState = data;
    updateLiveLeaderboard();
  } else if (data.type === 'DEAD') {
    finalScoreText.textContent = `Puntaje: ${data.finalScore} pts`;
    deathModal.classList.remove('hidden');
    loadTopTen();
  }
};

document.addEventListener('keydown', (e) => {
  let dir = null;
  if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') dir = { x: 0, y: -1 };
  if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') dir = { x: 0, y: 1 };
  if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') dir = { x: -1, y: 0 };
  if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') dir = { x: 1, y: 0 };

  if (dir && socket.readyState === WebSocket.OPEN) {
    e.preventDefault();
    socket.send(JSON.stringify({ type: 'CHANGE_DIR', dir }));
  }
});

btnUpdateName.addEventListener('click', () => {
  const name = playerNameInput.value.trim();
  if (name && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'SET_NAME', name }));
  }
});

btnRespawn.addEventListener('click', () => {
  deathModal.classList.add('hidden');
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'RESPAWN' }));
  }
});

btnRefreshTop.addEventListener('click', loadTopTen);

function loadTopTen() {
  fetch('/api/top-ten')
    .then(res => res.json())
    .then(data => {
      top10ListEl.innerHTML = '';
      if (!data || data.length === 0) {
        top10ListEl.innerHTML = '<li style="justify-content:center; color:#64748b;">Sin récords aún</li>';
        return;
      }
      const medals = ['🥇', '🥈', '🥉'];
      data.forEach((item, index) => {
        const li = document.createElement('li');
        const badge = medals[index] || `<span style="color:#64748b; font-size:0.75rem;">#${index + 1}</span>`;
        li.innerHTML = `
          <span style="display:flex; align-items:center; gap:8px;">
            ${badge} <span>${item.player_name}</span>
          </span>
          <strong>${item.score}</strong>
        `;
        top10ListEl.appendChild(li);
      });
    })
    .catch(() => {
      top10ListEl.innerHTML = '<li style="justify-content:center; color:#f87171;">Error al cargar</li>';
    });
}

function updateLiveLeaderboard() {
  const sorted = [...gameState.players].sort((a, b) => b.score - a.score);
  livePlayersEl.innerHTML = '';
  sorted.forEach(p => {
    const item = document.createElement('div');
    item.className = 'player-item';
    const isMe = p.id === myPlayerId;
    item.style.border = isMe ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(255, 255, 255, 0.04)';
    item.innerHTML = `
      <span style="display:flex; align-items:center; gap:8px;">
        <span style="width:10px; height:10px; border-radius:50%; background:${p.colors.body}; box-shadow:0 0 8px ${p.colors.body};"></span>
        <span>${isMe ? '<strong style="color:#38bdf8;">(Tú)</strong> ' : ''}${p.name}</span>
      </span>
      <span style="font-weight:700; color:${p.alive ? '#f1f5f9' : '#64748b'};">
        ${p.score} <small style="font-size:0.65rem;">${p.alive ? '🟢' : '💀'}</small>
      </span>
    `;
    livePlayersEl.appendChild(item);
  });
}

/* ---------------- RENDERIZADO VISUAL COSMIC GLASS ---------------- */

// Fondo estilo mosaico espacial
function drawGrid() {
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#0f172a' : '#0b1120';
      ctx.fillRect(c * tileSize, r * tileSize, tileSize, tileSize);
    }
  }

  // Líneas finas decorativas
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= gridSize; i++) {
    ctx.beginPath();
    ctx.moveTo(i * tileSize, 0);
    ctx.lineTo(i * tileSize, canvas.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * tileSize);
    ctx.lineTo(canvas.width, i * tileSize);
    ctx.stroke();
  }
}

// Manzana flotante con aura de luz
function drawApple(x, y) {
  const now = performance.now();
  const floatOffset = Math.sin(now / 200) * 2;
  const cx = x * tileSize + tileSize / 2;
  const cy = y * tileSize + tileSize / 2 + floatOffset;
  const r = tileSize * 0.42;

  // Sombra proyectada en el piso
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, y * tileSize + tileSize - 3, r * 0.8, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Halo luminoso exterior
  ctx.save();
  ctx.shadowColor = '#f43f5e';
  ctx.shadowBlur = 18;

  // Cuerpo de la fruta con degradado radial
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
  grad.addColorStop(0, '#fda4af');
  grad.addColorStop(0.4, '#f43f5e');
  grad.addColorStop(1, '#9f1239');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.arc(cx, cy + 1, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rabito
  ctx.save();
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r + 3);
  ctx.quadraticCurveTo(cx - 2, cy - r - 4, cx + 4, cy - r - 5);
  ctx.stroke();

  // Hoja esmeralda
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.ellipse(cx + 4, cy - r - 3, 4.5, 2.2, Math.PI / 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Serpiente estilizada con lengua y ojos con reflejo
function drawSnake(p) {
  if (!p.alive || p.body.length === 0) return;

  const color = p.colors.body;
  const darkColor = p.colors.dark || color;
  const head = p.body[0];
  const dir = p.dir || { x: 1, y: 0 };
  const isMe = p.id === myPlayerId;

  // Sombra suave bajo el cuerpo
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  for (let i = 0; i < p.body.length; i++) {
    const seg = p.body[i];
    ctx.beginPath();
    ctx.roundRect(seg.x * tileSize + 2, seg.y * tileSize + 4, tileSize - 4, tileSize - 4, 8);
    ctx.fill();
  }
  ctx.restore();

  // Cuerpo con segmentos conectados redondeados
  for (let i = p.body.length - 1; i >= 0; i--) {
    const seg = p.body[i];
    const px = seg.x * tileSize;
    const py = seg.y * tileSize;

    ctx.save();
    if (i === 0 && isMe) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
    }

    // Degradado progresivo hacia la cola
    const factor = i / p.body.length;
    ctx.fillStyle = factor > 0.5 ? darkColor : color;

    const roundness = (i === 0 || i === p.body.length - 1) ? tileSize * 0.45 : tileSize * 0.3;
    ctx.beginPath();
    ctx.roundRect(px + 1.5, py + 1.5, tileSize - 3, tileSize - 3, roundness);
    ctx.fill();
    ctx.restore();
  }

  const cx = head.x * tileSize + tileSize / 2;
  const cy = head.y * tileSize + tileSize / 2;

  // Lengua animada que asoma cada 2 segundos
  const tongueCycle = performance.now() % 2200;
  if (tongueCycle < 350) {
    const tongueProgress = Math.sin((tongueCycle / 350) * Math.PI);
    const tongueLength = tileSize * 0.5 * tongueProgress;
    ctx.save();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const tx = cx + dir.x * (tileSize * 0.45 + tongueLength);
    const ty = cy + dir.y * (tileSize * 0.45 + tongueLength);

    ctx.beginPath();
    ctx.moveTo(cx + dir.x * (tileSize * 0.4), cy + dir.y * (tileSize * 0.4));
    ctx.lineTo(tx, ty);
    // Punta bífida
    if (dir.x !== 0) {
      ctx.lineTo(tx + dir.x * 3, ty - 3);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + dir.x * 3, ty + 3);
    } else {
      ctx.lineTo(tx - 3, ty + dir.y * 3);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + 3, ty + dir.y * 3);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Ojos expresivos
  const eyeOffset = tileSize * 0.24;
  const eyeRadius = tileSize * 0.19;
  const pupilRadius = tileSize * 0.1;

  let eye1 = { x: cx, y: cy };
  let eye2 = { x: cx, y: cy };

  if (dir.x === 1) {
    eye1 = { x: cx + tileSize * 0.15, y: cy - eyeOffset };
    eye2 = { x: cx + tileSize * 0.15, y: cy + eyeOffset };
  } else if (dir.x === -1) {
    eye1 = { x: cx - tileSize * 0.15, y: cy - eyeOffset };
    eye2 = { x: cx - tileSize * 0.15, y: cy + eyeOffset };
  } else if (dir.y === -1) {
    eye1 = { x: cx - eyeOffset, y: cy - tileSize * 0.15 };
    eye2 = { x: cx + eyeOffset, y: cy - tileSize * 0.15 };
  } else if (dir.y === 1) {
    eye1 = { x: cx - eyeOffset, y: cy + tileSize * 0.15 };
    eye2 = { x: cx + eyeOffset, y: cy + tileSize * 0.15 };
  }

  // Globo ocular blanco
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eye1.x, eye1.y, eyeRadius, 0, Math.PI * 2);
  ctx.arc(eye2.x, eye2.y, eyeRadius, 0, Math.PI * 2);
  ctx.fill();

  // Pupilas orientadas a la dirección de movimiento
  ctx.fillStyle = '#0f172a';
  const px1 = eye1.x + dir.x * 2.5;
  const py1 = eye1.y + dir.y * 2.5;
  const px2 = eye2.x + dir.x * 2.5;
  const py2 = eye2.y + dir.y * 2.5;
  ctx.beginPath();
  ctx.arc(px1, py1, pupilRadius, 0, Math.PI * 2);
  ctx.arc(px2, py2, pupilRadius, 0, Math.PI * 2);
  ctx.fill();

  // Reflejo blanco en las pupilas
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px1 - 1, py1 - 1, pupilRadius * 0.4, 0, Math.PI * 2);
  ctx.arc(px2 - 1, py2 - 1, pupilRadius * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function render() {
  drawGrid();

  if (gameState.apple) {
    drawApple(gameState.apple.x, gameState.apple.y);
  }

  gameState.players.forEach(drawSnake);

  requestAnimationFrame(render);
}

requestAnimationFrame(render);  