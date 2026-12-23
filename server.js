'use strict';

const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 50;
const MAX_HP = 200;

const app = express();
app.use(cors({ origin: '*' }));

const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));

const players = new Map();

app.get('/status', (req, res) => {
  res.json({
    status: 'ok',
    game: "Dwivedi's Drive — Online Combat Multiplayer v15",
    playersOnline: players.size,
    maxPlayers: MAX_PLAYERS,
    uptimeSec: Math.round(process.uptime())
  });
});

app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

app.get('/', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  transports: ['websocket', 'polling'],
  pingInterval: 15000,
  pingTimeout: 20000
});

const AVATAR_COLORS = [
  0x2563eb, 0x16a34a, 0xd97706, 0x9333ea, 0xe11d48,
  0x0891b2, 0xea580c, 0x4f46e5, 0x059669, 0xdb2777
];
const VALID_WEAPONS = new Set(['fist', 'smg', 'ar', 'marksman', 'sniper', 'rpg']);
const VALID_SHOT_KINDS = new Set(['smg', 'ar', 'marksman', 'sniper', 'rpg', 'jet', 'heli', 'tank', 'missile']);

function sanitizeName(raw) {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, 18);
  return cleaned || 'Player';
}

function sanitizeNumber(v, fallback, minVal, maxVal) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(minVal, Math.min(maxVal, n));
}

function sanitizeStr(raw, fallback, maxLen = 40) {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeState(raw, fallbackHp = MAX_HP) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const mode = src.mode === 'driving' ? 'driving' : 'onfoot';
  const vType = sanitizeStr(src.vType, 'none', 20);
  const vName = sanitizeStr(src.vName, '', 48);
  const weapon = VALID_WEAPONS.has(src.weapon) ? src.weapon : 'fist';
  return {
    x: Math.round(sanitizeNumber(src.x, -281, -800, 800) * 100) / 100,
    y: Math.round(sanitizeNumber(src.y, 0, -5, 220) * 100) / 100,
    z: Math.round(sanitizeNumber(src.z, 246, -800, 800) * 100) / 100,
    yaw: Math.round(sanitizeNumber(src.yaw, -1.57, -100, 100) * 1000) / 1000,
    pitch: Math.round(sanitizeNumber(src.pitch, 0, -2, 2) * 1000) / 1000,
    roll: Math.round(sanitizeNumber(src.roll, 0, -2, 2) * 1000) / 1000,
    speed: Math.round(sanitizeNumber(src.speed, 0, -60, 140) * 10) / 10,
    mode,
    swim: !!src.swim,
    vType: mode === 'driving' ? vType : 'none',
    vName: mode === 'driving' ? vName : '',
    vColor: Number.isFinite(Number(src.vColor)) ? (Number(src.vColor) & 0xffffff) : 0xdc2626,
    weapon,
    hp: Math.round(sanitizeNumber(fallbackHp, MAX_HP, 0, MAX_HP)),
    healing: !!src.healing
  };
}

io.on('connection', (socket) => {
  if (players.size >= MAX_PLAYERS) {
    socket.emit('serverFull', { message: `Server full (${MAX_PLAYERS} players online). Try again soon.` });
    socket.disconnect(true);
    return;
  }

  let registered = false;
  let lastMoveAt = 0;
  let lastShotAt = 0;

  socket.on('join', (payload) => {
    const safeName = sanitizeName(payload && payload.name);
    const existing = players.get(socket.id);
    const shirtColor = existing ? existing.shirtColor : AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const initState = sanitizeState(payload && payload.state, existing ? existing.hp : MAX_HP);

    const playerObj = {
      id: socket.id,
      name: safeName,
      shirtColor,
      ...initState,
      lastHornAt: existing ? existing.lastHornAt : 0
    };

    players.set(socket.id, playerObj);
    registered = true;

    const snapshot = [];
    for (const [id, p] of players.entries()) {
      if (id !== socket.id) snapshot.push(p);
    }

    socket.emit('welcome', {
      selfId: socket.id,
      shirtColor,
      players: snapshot,
      onlineCount: players.size
    });

    socket.broadcast.emit('playerJoined', {
      player: playerObj,
      onlineCount: players.size
    });
  });

  socket.on('move', (rawState) => {
    if (!registered) return;
    const now = Date.now();
    if (now - lastMoveAt < 30) return;
    lastMoveAt = now;

    const p = players.get(socket.id);
    if (!p) return;

    const clean = sanitizeState(rawState, p.hp);
    p.x = clean.x;
    p.y = clean.y;
    p.z = clean.z;
    p.yaw = clean.yaw;
    p.pitch = clean.pitch;
    p.roll = clean.roll;
    p.speed = clean.speed;
    p.mode = clean.mode;
    p.swim = clean.swim;
    p.vType = clean.vType;
    p.vName = clean.vName;
    p.vColor = clean.vColor;
    p.weapon = clean.weapon;
    p.healing = clean.healing;

    socket.broadcast.emit('playerMoved', {
      id: socket.id,
      name: p.name,
      shirtColor: p.shirtColor,
      x: p.x, y: p.y, z: p.z,
      yaw: p.yaw, pitch: p.pitch, roll: p.roll,
      speed: p.speed, mode: p.mode, swim: p.swim,
      vType: p.vType, vName: p.vName, vColor: p.vColor,
      weapon: p.weapon, hp: p.hp, healing: p.healing
    });
  });

  socket.on('shoot', (raw) => {
    if (!registered) return;
    const now = Date.now();
    if (now - lastShotAt < 35) return;
    lastShotAt = now;
    const p = players.get(socket.id);
    if (!p || !raw || typeof raw !== 'object') return;

    const kind = VALID_SHOT_KINDS.has(raw.kind) ? raw.kind : 'ar';
    socket.broadcast.emit('playerShot', {
      id: socket.id,
      name: p.name,
      ox: sanitizeNumber(raw.ox, p.x, -800, 800),
      oy: sanitizeNumber(raw.oy, p.y + 1.4, -5, 240),
      oz: sanitizeNumber(raw.oz, p.z, -800, 800),
      dx: sanitizeNumber(raw.dx, 0, -2, 2),
      dy: sanitizeNumber(raw.dy, 0, -2, 2),
      dz: sanitizeNumber(raw.dz, -1, -2, 2),
      kind,
      speed: sanitizeNumber(raw.speed, 190, 50, 380),
      color: Number.isFinite(Number(raw.color)) ? (Number(raw.color) & 0xffffff) : 0xfde047
    });
  });

  socket.on('hit', (raw) => {
    if (!registered || !raw || typeof raw !== 'object') return;
    const attacker = players.get(socket.id);
    const target = players.get(raw.targetId);
    if (!attacker || !target || attacker.id === target.id) return;

    const dmg = Math.round(sanitizeNumber(raw.damage, 18, 1, 140));
    target.hp = Math.max(0, (target.hp == null ? MAX_HP : target.hp) - dmg);

    io.emit('playerDamaged', {
      attackerId: attacker.id,
      attackerName: attacker.name,
      targetId: target.id,
      damage: dmg,
      headshot: !!raw.headshot,
      hp: target.hp
    });

    if (target.hp <= 0) {
      io.emit('playerEliminated', {
        attackerId: attacker.id,
        attackerName: attacker.name,
        targetId: target.id,
        targetName: target.name
      });
      setTimeout(() => {
        const t = players.get(target.id);
        if (t) t.hp = MAX_HP;
      }, 2200);
    }
  });

  socket.on('vehicleBlast', (raw) => {
    if (!registered || !raw || typeof raw !== 'object') return;
    socket.broadcast.emit('vehicleBlasted', {
      x: sanitizeNumber(raw.x, 0, -800, 800),
      y: sanitizeNumber(raw.y, 1.4, -5, 240),
      z: sanitizeNumber(raw.z, 0, -800, 800)
    });
  });

  socket.on('heal', (raw) => {
    if (!registered) return;
    const p = players.get(socket.id);
    if (!p) return;
    const amt = Math.round(sanitizeNumber(raw && raw.amount, 75, 1, 100));
    p.hp = Math.min(MAX_HP, (p.hp == null ? MAX_HP : p.hp) + amt);
    p.healing = false;
    socket.broadcast.emit('playerHealed', {
      id: socket.id,
      name: p.name,
      amount: amt,
      hp: p.hp
    });
  });

  socket.on('horn', () => {
    if (!registered) return;
    const p = players.get(socket.id);
    if (!p) return;
    const now = Date.now();
    if (now - p.lastHornAt < 900) return;
    p.lastHornAt = now;
    socket.broadcast.emit('playerHorn', {
      id: socket.id, name: p.name, x: p.x, z: p.z, vName: p.vName
    });
  });

  socket.on('disconnect', () => {
    const p = players.get(socket.id);
    if (p) {
      players.delete(socket.id);
      socket.broadcast.emit('playerLeft', {
        id: socket.id, name: p.name, onlineCount: players.size
      });
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Dwivedi's Drive Online Combat v15 Server running on port ${PORT}`);
});
