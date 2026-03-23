import {
  GameState,
  Player,
  Enemy,
  Vec2,
  Wall,
  AmbientParticle,
  DeathGhost,
  DeathBurst,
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
  RECALL_SHAKE_MAGNITUDE,
  RECALL_SHAKE_DURATION,
  FLASH_DURATION,
  WALL_FLASH_DURATION,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  ENEMY_COLOR,
  ENEMY_BODY_COLOR,
  ENEMY_GLOW,
  ENEMY_ACCENT,
  PLAYER_COLOR,
  PLAYER_BODY_COLOR,
  PLAYER_GLOW,
  PLAYER_ACCENT,
  NEAR_MISS_RADIUS,
  NEAR_MISS_STACK_MAX,
  NEAR_MISS_SPEED_BONUS,
  NEAR_MISS_EFFECT_DURATION,
  HIT_STOP_DURATION,
  DEATH_GHOST_DURATION,
  DEATH_GHOST_KNOCKBACK,
} from "./constants";
import {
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

const AMBIENT_COUNT = 40;

function makeAmbientParticle(): AmbientParticle {
  return {
    x: randomRange(20, CANVAS_WIDTH - 20),
    y: randomRange(20, CANVAS_HEIGHT - 20),
    vx: randomRange(-8, 8),
    vy: randomRange(-6, 6),
    r: randomRange(1, 3),
    alpha: randomRange(0.04, 0.14),
    phase: randomRange(0, Math.PI * 2),
  };
}

function createPlayer(): Player {
  return {
    pos: { ...PLAYER_SPAWN },
    vel: { x: 0, y: 0 },
    radius: PLAYER_RADIUS,
    alive: true,
    facing: { x: 1, y: 0 },
    score: 0,
    bounceTime: 0,
    shootSnapT: 1,
    recallPullT: 1,
    nearMissStacks: 0,
  };
}

function createArrow() {
  return {
    pos: { x: -100, y: -100 },
    vel: { x: 0, y: 0 },
    dir: { x: 1, y: 0 },
    state: "none" as const,
    trail: [] as Vec2[],
    stuckAt: null as Vec2 | null,
    recallOrigin: null as Vec2 | null,
    pulseT: 0,
    nearZoneIds: [] as number[],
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
    bounceTime: randomRange(0, Math.PI * 2),
  };
}

export function createInitialState(): GameState {
  const ambientParticles: AmbientParticle[] = [];
  for (let i = 0; i < AMBIENT_COUNT; i++) {
    ambientParticles.push(makeAmbientParticle());
  }

  return {
    player: createPlayer(),
    arrow: createArrow(),
    enemies: [createEnemy(0)],
    walls: [...ARENA_WALLS],
    particles: [],
    ambientParticles,
    wallFlashes: [],
    nearMissEffects: [],
    deathGhosts: [],
    deathBursts: [],
    phase: "playing",
    shakeX: 0,
    shakeY: 0,
    shakeMagnitude: 0,
    shakeTimer: 0,
    slowMoTimer: 0,
    hitStopTimer: 0,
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
}

export function resetRound(state: GameState): void {
  state.player = createPlayer();
  state.player.score = state.totalRoundsWon;
  state.arrow = createArrow();
  state.enemies = [createEnemy(state.enemyIdCounter++)];
  state.particles = [];
  state.wallFlashes = [];
  state.nearMissEffects = [];
  state.deathGhosts = [];
  state.deathBursts = [];
  state.phase = "playing";
  state.shakeX = 0;
  state.shakeY = 0;
  state.shakeMagnitude = 0;
  state.shakeTimer = 0;
  state.slowMoTimer = 0;
  state.hitStopTimer = 0;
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
  for (let i = 0; i < count / 2; i++) {
    const speed = randomRange(200, 520);
    const dir = randomDir();
    state.particles.push({
      pos: { ...pos },
      vel: scale(dir, speed),
      life: PARTICLE_LIFETIME * 0.45,
      maxLife: PARTICLE_LIFETIME * 0.45,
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

function triggerRecallShake(state: GameState) {
  state.shakeMagnitude = RECALL_SHAKE_MAGNITUDE;
  state.shakeTimer = RECALL_SHAKE_DURATION;
}

function triggerSlowMo(state: GameState) {
  state.slowMoTimer = SLOW_MO_DURATION;
}

function triggerFlash(state: GameState, color: string) {
  state.flashTimer = FLASH_DURATION;
  state.flashColor = color;
}

function triggerWallFlash(state: GameState, wallIdx: number) {
  const existing = state.wallFlashes.find(f => f.wallIdx === wallIdx);
  if (existing) {
    existing.timer = WALL_FLASH_DURATION;
  } else {
    state.wallFlashes.push({ wallIdx, timer: WALL_FLASH_DURATION });
  }
}

function triggerNearMiss(state: GameState, ex: number, ey: number) {
  state.player.nearMissStacks = Math.min(
    state.player.nearMissStacks + 1,
    NEAR_MISS_STACK_MAX
  );
  state.nearMissEffects.push({
    x: ex, y: ey,
    timer: NEAR_MISS_EFFECT_DURATION,
    maxTimer: NEAR_MISS_EFFECT_DURATION,
  });
  audio.nearMiss();
}

// Checks each alive enemy against the arrow position.
// Uses enter/exit zone tracking on arrow.nearZoneIds so each pass only fires once.
function checkNearMiss(state: GameState, arrowX: number, arrowY: number) {
  const { arrow, enemies } = state;
  const HIT_R = 6 + ENEMY_RADIUS; // 22

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const dx = arrowX - enemy.pos.x;
    const dy = arrowY - enemy.pos.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const inZone = d < NEAR_MISS_RADIUS && d > HIT_R;
    const idx = arrow.nearZoneIds.indexOf(enemy.id);

    if (inZone && idx === -1) {
      // Entering zone
      arrow.nearZoneIds.push(enemy.id);
    } else if (!inZone && idx !== -1) {
      // Exiting zone — near miss confirmed
      arrow.nearZoneIds.splice(idx, 1);
      triggerNearMiss(state, enemy.pos.x, enemy.pos.y);
    }
  }
}

function updateNearMissEffects(state: GameState, dt: number) {
  for (let i = state.nearMissEffects.length - 1; i >= 0; i--) {
    state.nearMissEffects[i].timer -= dt;
    if (state.nearMissEffects[i].timer <= 0) {
      state.nearMissEffects.splice(i, 1);
    }
  }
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
  for (let i = 0; i < walls.length; i++) {
    const wall = walls[i];
    const res = segmentRect(arrow.pos.x, arrow.pos.y, newX, newY, wall);
    if (res.hit) {
      arrow.pos = {
        x: arrow.pos.x + stepX * res.t,
        y: arrow.pos.y + stepY * res.t,
      };
      arrow.state = "stuck";
      arrow.stuckAt = { ...arrow.pos };
      arrow.nearZoneIds = []; // clear zone on stick — recall is a fresh pass
      triggerWallFlash(state, i);
      audio.wallHit();
      hitWall = true;
      break;
    }
  }

  if (!hitWall) {
    for (const enemy of enemies) {
      if (!enemy.alive) continue;
      if (circleCircle(newX, newY, 6, enemy.pos.x, enemy.pos.y, enemy.radius)) {
        // Arrow hit — skip near miss and eliminate
        enemy.alive = false;
        arrow.state = "none";
        arrow.nearZoneIds = [];
        spawnParticles(state, enemy.pos, ENEMY_COLOR, PARTICLE_COUNT);
        spawnDeathGhost(state, enemy.pos, { x: -arrow.dir.x, y: -arrow.dir.y }, arrow.dir, true);
        triggerShake(state);
        triggerFlash(state, "#ff6622");
        state.hitStopTimer = HIT_STOP_DURATION;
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

    checkNearMiss(state, newX, newY);

    if (
      arrow.pos.x < 0 || arrow.pos.x > CANVAS_WIDTH ||
      arrow.pos.y < 0 || arrow.pos.y > CANVAS_HEIGHT
    ) {
      arrow.state = "none";
      arrow.nearZoneIds = [];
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
    arrow.nearZoneIds = [];
    state.canShoot = true;
    return;
  }

  const dir = normalize(toPlayer);
  const speedMult = 1 + player.nearMissStacks * NEAR_MISS_SPEED_BONUS;
  const newX = arrow.pos.x + dir.x * ARROW_RECALL_SPEED * speedMult * dt;
  const newY = arrow.pos.y + dir.y * ARROW_RECALL_SPEED * speedMult * dt;

  arrow.trail.push({ ...arrow.pos });
  if (arrow.trail.length > TRAIL_MAX_LENGTH) arrow.trail.shift();

  const totalDist = arrow.recallOrigin
    ? dist(arrow.recallOrigin, player.pos)
    : d;
  arrow.pulseT = totalDist > 0 ? 1 - d / totalDist : 1;

  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    if (circleCircle(newX, newY, 6, enemy.pos.x, enemy.pos.y, enemy.radius)) {
      enemy.alive = false;
      arrow.nearZoneIds = [];
      spawnParticles(state, enemy.pos, ENEMY_COLOR, PARTICLE_COUNT * 1.5);
      spawnDeathGhost(state, enemy.pos, { x: -dir.x, y: -dir.y }, dir, true);
      triggerRecallShake(state);
      triggerFlash(state, "#ff6600");
      state.hitStopTimer = HIT_STOP_DURATION;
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
  checkNearMiss(state, newX, newY);
}

let patrolIdx = 0;

function updateEnemyAI(state: GameState, dt: number) {
  const { enemies, player, walls } = state;

  for (const enemy of enemies) {
    if (!enemy.alive) continue;

    enemy.bounceTime += dt * 4.2;

    const distToPlayer = dist(enemy.pos, player.pos);

    if (enemy.state === "patrolling") {
      const d = dist(enemy.pos, enemy.patrolTarget);
      if (d < 8) {
        patrolIdx = (patrolIdx + 1) % PATROL_POINTS.length;
        enemy.patrolTarget = { ...PATROL_POINTS[patrolIdx] };
      }
      const dir = normalize(sub(enemy.patrolTarget, enemy.pos));
      enemy.vel.x = dir.x * ENEMY_SPEED;
      enemy.vel.y = dir.y * ENEMY_SPEED;
      if (distToPlayer < 280) enemy.state = "chasing";
    } else if (enemy.state === "chasing") {
      if (distToPlayer > 380) enemy.state = "patrolling";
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
      const enemyDir = normalize(sub(player.pos, enemy.pos));
      spawnParticles(state, player.pos, PLAYER_COLOR, PARTICLE_COUNT);
      spawnDeathGhost(state, player.pos, { x: -enemyDir.x, y: -enemyDir.y }, enemyDir, false);
      triggerShake(state);
      triggerFlash(state, "#ffffff");
      state.hitStopTimer = HIT_STOP_DURATION;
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

  player.bounceTime += dt * 5.0;

  if (player.shootSnapT < 1) player.shootSnapT = Math.min(1, player.shootSnapT + dt / 0.22);
  if (player.recallPullT < 1) player.recallPullT = Math.min(1, player.recallPullT + dt / 0.35);

  let inputX = 0;
  let inputY = 0;
  if (keys.has("w") || keys.has("arrowup")) inputY -= 1;
  if (keys.has("s") || keys.has("arrowdown")) inputY += 1;
  if (keys.has("a") || keys.has("arrowleft")) inputX -= 1;
  if (keys.has("d") || keys.has("arrowright")) inputX += 1;

  const mag = Math.sqrt(inputX * inputX + inputY * inputY);
  if (mag > 0) { inputX /= mag; inputY /= mag; }

  if (mag > 0) {
    const accelFactor = Math.min(PLAYER_ACCEL * dt, 1);
    player.vel.x += (inputX * PLAYER_SPEED - player.vel.x) * accelFactor;
    player.vel.y += (inputY * PLAYER_SPEED - player.vel.y) * accelFactor;
  } else {
    const decelFactor = Math.min(PLAYER_DECEL * dt, 1);
    player.vel.x *= (1 - decelFactor);
    player.vel.y *= (1 - decelFactor);
    if (Math.abs(player.vel.x) < 2) player.vel.x = 0;
    if (Math.abs(player.vel.y) < 2) player.vel.y = 0;
  }

  player.pos.x += player.vel.x * dt;
  player.pos.y += player.vel.y * dt;
  resolvePlayerWallCollision(player, state.walls);

  const toMouse = sub(state.mousePos, player.pos);
  if (len(toMouse) > 0.1) player.facing = normalize(toMouse);
}

function updateAmbientParticles(state: GameState, dt: number) {
  for (const p of state.ambientParticles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.phase += dt * 0.8;
    if (p.x < 0 || p.x > CANVAS_WIDTH || p.y < 0 || p.y > CANVAS_HEIGHT) {
      const np = makeAmbientParticle();
      p.x = np.x; p.y = np.y;
      p.vx = np.vx; p.vy = np.vy;
    }
  }
}

function updateWallFlashes(state: GameState, dt: number) {
  for (let i = state.wallFlashes.length - 1; i >= 0; i--) {
    state.wallFlashes[i].timer -= dt;
    if (state.wallFlashes[i].timer <= 0) {
      state.wallFlashes.splice(i, 1);
    }
  }
}

function updateParticles(state: GameState, dt: number) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) { state.particles.splice(i, 1); continue; }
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
    state.shakeX = 0; state.shakeY = 0; state.shakeMagnitude = 0;
  }
}

function spawnDeathGhost(
  state: GameState,
  pos: Vec2,
  facing: Vec2,
  knockbackDir: Vec2,
  isEnemy: boolean
) {
  const ghost: DeathGhost = {
    x: pos.x,
    y: pos.y,
    vx: knockbackDir.x * DEATH_GHOST_KNOCKBACK,
    vy: knockbackDir.y * DEATH_GHOST_KNOCKBACK,
    facingX: facing.x,
    facingY: facing.y,
    color: isEnemy ? ENEMY_COLOR : PLAYER_COLOR,
    bodyColor: isEnemy ? ENEMY_BODY_COLOR : PLAYER_BODY_COLOR,
    accentColor: isEnemy ? ENEMY_ACCENT : PLAYER_ACCENT,
    glowColor: isEnemy ? ENEMY_GLOW : PLAYER_GLOW,
    isEnemy,
    bounceTime: 0,
    timer: DEATH_GHOST_DURATION,
    maxTimer: DEATH_GHOST_DURATION,
  };
  state.deathGhosts.push(ghost);

  const burst: DeathBurst = {
    x: pos.x,
    y: pos.y,
    color: isEnemy ? ENEMY_COLOR : PLAYER_COLOR,
    timer: 0.28,
    maxTimer: 0.28,
  };
  state.deathBursts.push(burst);
}

function updateDeathGhosts(state: GameState, dt: number) {
  const friction = 8;
  for (let i = state.deathGhosts.length - 1; i >= 0; i--) {
    const g = state.deathGhosts[i];
    g.timer -= dt;
    if (g.timer <= 0) {
      state.deathGhosts.splice(i, 1);
      continue;
    }
    g.vx *= Math.max(0, 1 - friction * dt);
    g.vy *= Math.max(0, 1 - friction * dt);
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    g.bounceTime += dt * 3;
  }
}

function updateDeathBursts(state: GameState, dt: number) {
  for (let i = state.deathBursts.length - 1; i >= 0; i--) {
    state.deathBursts[i].timer -= dt;
    if (state.deathBursts[i].timer <= 0) {
      state.deathBursts.splice(i, 1);
    }
  }
}

function updateFlash(state: GameState, dt: number) {
  if (state.flashTimer > 0) state.flashTimer -= dt;
}

export function update(state: GameState, rawDt: number) {
  updateAmbientParticles(state, rawDt);

  if (state.phase === "roundOver") {
    state.roundOverTimer += rawDt;

    // Brief hit-stop freeze immediately after elimination
    if (state.hitStopTimer > 0) {
      state.hitStopTimer -= rawDt;
      // During hitStop: run shake + flash so the impact flash reads, but freeze everything else
      updateDeathGhosts(state, rawDt); // ghosts start moving right away for impact feel
      updateDeathBursts(state, rawDt);
      updateShake(state, rawDt);
      updateFlash(state, rawDt);
      return;
    }

    updateParticles(state, rawDt);
    updateDeathGhosts(state, rawDt);
    updateDeathBursts(state, rawDt);
    updateNearMissEffects(state, rawDt);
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
  updateWallFlashes(state, dt);
  updateNearMissEffects(state, dt);
  updateShake(state, rawDt);
  updateFlash(state, rawDt);

  if (state.mouseDown.left && state.canShoot && state.player.alive) {
    const { arrow, player } = state;
    if (arrow.state === "none") {
      const dir = normalize(sub(state.mousePos, player.pos));
      const speedMult = 1 + player.nearMissStacks * NEAR_MISS_SPEED_BONUS;
      arrow.pos = { ...player.pos };
      arrow.vel = scale(dir, ARROW_SPEED * speedMult);
      arrow.dir = dir;
      arrow.state = "flying";
      arrow.trail = [];
      arrow.stuckAt = null;
      arrow.recallOrigin = null;
      player.shootSnapT = 0;
      audio.shoot();
      state.mouseDown.left = false;
    }
  }

  if (state.mouseDown.right && state.player.alive) {
    const { arrow } = state;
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
