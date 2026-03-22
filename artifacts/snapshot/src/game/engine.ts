import {
  GameState,
  Player,
  Arrow,
  Enemy,
  Particle,
  Vec2,
  Wall,
} from "./types";
import {
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_ACCEL,
  PLAYER_DECEL,
  ENEMY_RADIUS,
  ENEMY_SPEED,
  ARROW_SPEED,
  ARROW_RECALL_SPEED,
  TRAIL_MAX_LENGTH,
  PARTICLE_LIFETIME,
  PARTICLE_COUNT,
  SLOW_MO_DURATION,
  SLOW_MO_FACTOR,
  SHAKE_MAGNITUDE,
  SHAKE_DURATION,
  FLASH_DURATION,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  ENEMY_COLOR,
  PLAYER_COLOR,
  ARROW_COLOR,
} from "./constants";
import {
  add,
  sub,
  scale,
  len,
  dist,
  normalize,
  clamp,
  circleRect,
  circleCircle,
  segmentRect,
  randomRange,
  randomDir,
} from "./math";
import { ARENA_WALLS, PATROL_POINTS, PLAYER_SPAWN, ENEMY_SPAWN } from "./map";
import { audio } from "./audio";

function createPlayer(): Player {
  return {
    pos: { ...PLAYER_SPAWN },
    vel: { x: 0, y: 0 },
    radius: PLAYER_RADIUS,
    alive: true,
    facing: { x: 1, y: 0 },
    score: 0,
  };
}

function createArrow(): Arrow {
  return {
    pos: { x: -100, y: -100 },
    vel: { x: 0, y: 0 },
    dir: { x: 1, y: 0 },
    state: "none",
    trail: [],
    stuckAt: null,
    recallOrigin: null,
    pulseT: 0,
  };
}

function createEnemy(id: number): Enemy {
  return {
    pos: { ...ENEMY_SPAWN },
    vel: { x: 0, y: 0 },
    radius: ENEMY_RADIUS,
    alive: true,
    state: "patrolling",
    patrolTarget: { ...PATROL_POINTS[0] },
    id,
  };
}

export function createInitialState(): GameState {
  const state: GameState = {
    player: createPlayer(),
    arrow: createArrow(),
    enemies: [createEnemy(0)],
    walls: [...ARENA_WALLS],
    particles: [],
    phase: "playing",
    shakeX: 0,
    shakeY: 0,
    shakeMagnitude: 0,
    shakeTimer: 0,
    slowMoTimer: 0,
    roundTimer: 0,
    roundOverTimer: 0,
    roundResult: null,
    enemyIdCounter: 1,
    keys: new Set<string>(),
    mousePos: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 },
    mouseDown: { left: false, right: false },
    canShoot: true,
    totalRoundsWon: 0,
    flashTimer: 0,
    flashColor: "#ffffff",
  };
  return state;
}

export function resetRound(state: GameState): void {
  state.player = createPlayer();
  state.player.score = state.totalRoundsWon;
  state.arrow = createArrow();
  state.enemies = [createEnemy(state.enemyIdCounter++)];
  state.particles = [];
  state.phase = "playing";
  state.shakeX = 0;
  state.shakeY = 0;
  state.shakeMagnitude = 0;
  state.shakeTimer = 0;
  state.slowMoTimer = 0;
  state.roundTimer = 0;
  state.roundOverTimer = 0;
  state.roundResult = null;
  state.canShoot = true;
  state.flashTimer = 0;
}

function spawnParticles(
  state: GameState,
  pos: Vec2,
  color: string,
  count: number = PARTICLE_COUNT
) {
  for (let i = 0; i < count; i++) {
    const speed = randomRange(80, 400);
    const dir = randomDir();
    state.particles.push({
      pos: { ...pos },
      vel: scale(dir, speed),
      life: PARTICLE_LIFETIME,
      maxLife: PARTICLE_LIFETIME,
      radius: randomRange(2.5, 8),
      color,
      alpha: 1,
    });
  }
  // Extra small sparks for impact feel
  for (let i = 0; i < count / 2; i++) {
    const speed = randomRange(200, 520);
    const dir = randomDir();
    state.particles.push({
      pos: { ...pos },
      vel: scale(dir, speed),
      life: PARTICLE_LIFETIME * 0.5,
      maxLife: PARTICLE_LIFETIME * 0.5,
      radius: randomRange(1, 3),
      color: "#ffffff",
      alpha: 1,
    });
  }
}

function triggerShake(state: GameState) {
  state.shakeMagnitude = SHAKE_MAGNITUDE;
  state.shakeTimer = SHAKE_DURATION;
}

function triggerSlowMo(state: GameState) {
  state.slowMoTimer = SLOW_MO_DURATION;
}

function triggerFlash(state: GameState, color: string) {
  state.flashTimer = FLASH_DURATION;
  state.flashColor = color;
}

function resolvePlayerWallCollision(player: Player, walls: Wall[]) {
  for (const wall of walls) {
    if (!circleRect(player.pos.x, player.pos.y, player.radius, wall)) continue;
    const cx = wall.x + wall.w / 2;
    const cy = wall.y + wall.h / 2;
    const dx = player.pos.x - cx;
    const dy = player.pos.y - cy;
    const halfW = wall.w / 2 + player.radius;
    const halfH = wall.h / 2 + player.radius;
    const ox = halfW - Math.abs(dx);
    const oy = halfH - Math.abs(dy);
    if (ox < oy) {
      player.pos.x += Math.sign(dx) * ox;
      player.vel.x = 0;
    } else {
      player.pos.y += Math.sign(dy) * oy;
      player.vel.y = 0;
    }
  }
  player.pos.x = clamp(player.pos.x, player.radius, CANVAS_WIDTH - player.radius);
  player.pos.y = clamp(player.pos.y, player.radius, CANVAS_HEIGHT - player.radius);
}

function resolveEnemyWallCollision(enemy: Enemy, walls: Wall[]) {
  for (const wall of walls) {
    if (!circleRect(enemy.pos.x, enemy.pos.y, enemy.radius, wall)) continue;
    const cx = wall.x + wall.w / 2;
    const cy = wall.y + wall.h / 2;
    const dx = enemy.pos.x - cx;
    const dy = enemy.pos.y - cy;
    const halfW = wall.w / 2 + enemy.radius;
    const halfH = wall.h / 2 + enemy.radius;
    const ox = halfW - Math.abs(dx);
    const oy = halfH - Math.abs(dy);
    if (ox < oy) {
      enemy.pos.x += Math.sign(dx) * ox;
      enemy.vel.x = 0;
    } else {
      enemy.pos.y += Math.sign(dy) * oy;
      enemy.vel.y = 0;
    }
  }
  enemy.pos.x = clamp(enemy.pos.x, enemy.radius, CANVAS_WIDTH - enemy.radius);
  enemy.pos.y = clamp(enemy.pos.y, enemy.radius, CANVAS_HEIGHT - enemy.radius);
}

function updateArrowFly(state: GameState, dt: number) {
  const { arrow, walls, enemies } = state;
  if (arrow.state !== "flying") return;

  const stepX = arrow.vel.x * dt;
  const stepY = arrow.vel.y * dt;
  const newX = arrow.pos.x + stepX;
  const newY = arrow.pos.y + stepY;

  let hitWall = false;
  for (const wall of walls) {
    const res = segmentRect(
      arrow.pos.x, arrow.pos.y,
      newX, newY,
      wall
    );
    if (res.hit) {
      arrow.pos = {
        x: arrow.pos.x + stepX * res.t,
        y: arrow.pos.y + stepY * res.t,
      };
      arrow.state = "stuck";
      arrow.stuckAt = { ...arrow.pos };
      audio.wallHit();
      hitWall = true;
      break;
    }
  }

  if (!hitWall) {
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      if (circleCircle(newX, newY, 6, enemy.pos.x, enemy.pos.y, enemy.radius)) {
        enemy.alive = false;
        arrow.state = "none";
        spawnParticles(state, enemy.pos, ENEMY_COLOR, PARTICLE_COUNT);
        triggerShake(state);
        triggerSlowMo(state);
        triggerFlash(state, "#ff6622");
        audio.eliminate();
        state.player.score++;
        state.totalRoundsWon++;
        state.phase = "roundOver";
        state.roundResult = "win";
        audio.roundWin();
        return;
      }
    }
    arrow.pos.x = newX;
    arrow.pos.y = newY;
    arrow.trail.push({ ...arrow.pos });
    if (arrow.trail.length > TRAIL_MAX_LENGTH) arrow.trail.shift();

    if (
      arrow.pos.x < 0 || arrow.pos.x > CANVAS_WIDTH ||
      arrow.pos.y < 0 || arrow.pos.y > CANVAS_HEIGHT
    ) {
      arrow.state = "none";
    }
  }
}

function updateArrowRecall(state: GameState, dt: number) {
  const { arrow, player } = state;
  if (arrow.state !== "recalling") return;

  const toPlayer = sub(player.pos, arrow.pos);
  const d = len(toPlayer);

  if (d < 20) {
    arrow.state = "none";
    arrow.trail = [];
    arrow.recallOrigin = null;
    arrow.pulseT = 0;
    state.canShoot = true;
    return;
  }

  const dir = normalize(toPlayer);
  const speed = ARROW_RECALL_SPEED;
  const newX = arrow.pos.x + dir.x * speed * dt;
  const newY = arrow.pos.y + dir.y * speed * dt;

  arrow.trail.push({ ...arrow.pos });
  if (arrow.trail.length > TRAIL_MAX_LENGTH) arrow.trail.shift();

  // Advance pulse along the path (0→1 = arrow→player)
  const totalDist = arrow.recallOrigin
    ? dist(arrow.recallOrigin, player.pos)
    : d;
  const traveled = totalDist > 0 ? 1 - d / totalDist : 1;
  arrow.pulseT = traveled;

  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    if (circleCircle(newX, newY, 6, enemy.pos.x, enemy.pos.y, enemy.radius)) {
      enemy.alive = false;
      spawnParticles(state, enemy.pos, ENEMY_COLOR, PARTICLE_COUNT);
      triggerShake(state);
      triggerSlowMo(state);
      triggerFlash(state, "#ff4400");
      audio.eliminate();
      state.player.score++;
      state.totalRoundsWon++;
      arrow.state = "none";
      arrow.trail = [];
      arrow.recallOrigin = null;
      state.canShoot = true;
      state.phase = "roundOver";
      state.roundResult = "win";
      audio.roundWin();
      return;
    }
  }

  arrow.pos.x = newX;
  arrow.pos.y = newY;
  arrow.dir = dir;
}

let patrolIdx = 0;

function updateEnemyAI(state: GameState, dt: number) {
  const { enemies, player, walls } = state;

  for (const enemy of enemies) {
    if (!enemy.alive) continue;

    const distToPlayer = dist(enemy.pos, player.pos);

    if (enemy.state === "patrolling") {
      const target = enemy.patrolTarget;
      const d = dist(enemy.pos, target);

      if (d < 8) {
        patrolIdx = (patrolIdx + 1) % PATROL_POINTS.length;
        enemy.patrolTarget = { ...PATROL_POINTS[patrolIdx] };
      }

      const dir = normalize(sub(target, enemy.pos));
      enemy.vel.x = dir.x * ENEMY_SPEED;
      enemy.vel.y = dir.y * ENEMY_SPEED;

      if (distToPlayer < 280) {
        enemy.state = "chasing";
      }
    } else if (enemy.state === "chasing") {
      if (distToPlayer > 380) {
        enemy.state = "patrolling";
      }

      const dir = normalize(sub(player.pos, enemy.pos));
      enemy.vel.x = dir.x * ENEMY_SPEED * 1.3;
      enemy.vel.y = dir.y * ENEMY_SPEED * 1.3;
    }

    enemy.pos.x += enemy.vel.x * dt;
    enemy.pos.y += enemy.vel.y * dt;
    resolveEnemyWallCollision(enemy, walls);

    if (!player.alive) continue;
    if (circleCircle(enemy.pos.x, enemy.pos.y, enemy.radius, player.pos.x, player.pos.y, player.radius)) {
      player.alive = false;
      spawnParticles(state, player.pos, PLAYER_COLOR, PARTICLE_COUNT);
      triggerShake(state);
      triggerSlowMo(state);
      triggerFlash(state, "#ffffff");
      audio.eliminate();
      state.phase = "roundOver";
      state.roundResult = "lose";
      audio.roundLose();
    }
  }
}

function updatePlayer(state: GameState, dt: number) {
  const { player, keys } = state;
  if (!player.alive) return;

  let inputX = 0;
  let inputY = 0;
  if (keys.has("w") || keys.has("arrowup")) inputY -= 1;
  if (keys.has("s") || keys.has("arrowdown")) inputY += 1;
  if (keys.has("a") || keys.has("arrowleft")) inputX -= 1;
  if (keys.has("d") || keys.has("arrowright")) inputX += 1;

  const mag = Math.sqrt(inputX * inputX + inputY * inputY);
  if (mag > 0) {
    inputX /= mag;
    inputY /= mag;
  }

  // Acceleration toward target velocity
  const targetVx = inputX * PLAYER_SPEED;
  const targetVy = inputY * PLAYER_SPEED;

  if (mag > 0) {
    // Accelerate: approach target vel fast
    const accelFactor = Math.min(PLAYER_ACCEL * dt, 1);
    player.vel.x += (targetVx - player.vel.x) * accelFactor;
    player.vel.y += (targetVy - player.vel.y) * accelFactor;
  } else {
    // Decelerate: friction stops quickly but not instantly
    const decelFactor = Math.min(PLAYER_DECEL * dt, 1);
    player.vel.x *= (1 - decelFactor);
    player.vel.y *= (1 - decelFactor);
    // Snap to zero when very slow
    if (Math.abs(player.vel.x) < 2) player.vel.x = 0;
    if (Math.abs(player.vel.y) < 2) player.vel.y = 0;
  }

  player.pos.x += player.vel.x * dt;
  player.pos.y += player.vel.y * dt;
  resolvePlayerWallCollision(player, state.walls);

  const toMouse = sub(state.mousePos, player.pos);
  const mlen = len(toMouse);
  if (mlen > 0.1) {
    player.facing = normalize(toMouse);
  }
}

function updateParticles(state: GameState, dt: number) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.pos.x += p.vel.x * dt;
    p.pos.y += p.vel.y * dt;
    p.vel.x *= 0.90;
    p.vel.y *= 0.90;
    p.alpha = p.life / p.maxLife;
    p.radius *= 0.982;
  }
}

function updateShake(state: GameState, dt: number) {
  if (state.shakeTimer > 0) {
    state.shakeTimer -= dt;
    const t = state.shakeTimer / SHAKE_DURATION;
    const m = state.shakeMagnitude * t;
    state.shakeX = (Math.random() * 2 - 1) * m;
    state.shakeY = (Math.random() * 2 - 1) * m;
  } else {
    state.shakeX = 0;
    state.shakeY = 0;
    state.shakeMagnitude = 0;
  }
}

function updateFlash(state: GameState, dt: number) {
  if (state.flashTimer > 0) {
    state.flashTimer -= dt;
  }
}

export function update(state: GameState, rawDt: number) {
  if (state.phase === "roundOver") {
    state.roundOverTimer += rawDt;
    updateParticles(state, rawDt);
    updateShake(state, rawDt);
    updateFlash(state, rawDt);
    return;
  }

  if (state.phase !== "playing") return;

  let dt = rawDt;
  if (state.slowMoTimer > 0) {
    state.slowMoTimer -= rawDt;
    dt = rawDt * SLOW_MO_FACTOR;
  }

  state.roundTimer += rawDt;

  updatePlayer(state, dt);
  updateArrowFly(state, dt);
  updateArrowRecall(state, dt);
  updateEnemyAI(state, dt);
  updateParticles(state, dt);
  updateShake(state, rawDt);
  updateFlash(state, rawDt);

  if (state.mouseDown.left && state.canShoot && state.player.alive) {
    const { arrow, player } = state;
    if (arrow.state === "none") {
      const dir = normalize(sub(state.mousePos, player.pos));
      arrow.pos = { ...player.pos };
      arrow.vel = scale(dir, ARROW_SPEED);
      arrow.dir = dir;
      arrow.state = "flying";
      arrow.trail = [];
      arrow.stuckAt = null;
      arrow.recallOrigin = null;
      audio.shoot();
      state.mouseDown.left = false;
    }
  }

  if (state.mouseDown.right && state.player.alive) {
    const { arrow, player } = state;
    if (arrow.state === "flying" || arrow.state === "stuck") {
      arrow.recallOrigin = { ...arrow.pos };
      arrow.pulseT = 0;
      arrow.state = "recalling";
      arrow.stuckAt = null;
      audio.recall();
      state.mouseDown.right = false;
    }
  }
}

export function handleMouseDown(state: GameState, button: number, canvasX: number, canvasY: number) {
  state.mousePos = { x: canvasX, y: canvasY };
  if (button === 0) state.mouseDown.left = true;
  if (button === 2) state.mouseDown.right = true;
}

export function handleMouseUp(state: GameState, button: number) {
  if (button === 0) state.mouseDown.left = false;
  if (button === 2) state.mouseDown.right = false;
}

export function handleMouseMove(state: GameState, canvasX: number, canvasY: number) {
  state.mousePos = { x: canvasX, y: canvasY };
}

export function handleKeyDown(state: GameState, key: string) {
  state.keys.add(key.toLowerCase());
}

export function handleKeyUp(state: GameState, key: string) {
  state.keys.delete(key.toLowerCase());
}
