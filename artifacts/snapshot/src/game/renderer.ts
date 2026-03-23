import { GameState } from "./types";
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PLAYER_COLOR,
  PLAYER_BODY_COLOR,
  PLAYER_GLOW,
  PLAYER_ACCENT,
  ENEMY_COLOR,
  ENEMY_BODY_COLOR,
  ENEMY_GLOW,
  ENEMY_ACCENT,
  ARROW_COLOR,
  ARROW_SHAFT_COLOR,
  ARROW_GLOW,
  WALL_FILL,
  WALL_HIGHLIGHT,
  WALL_SHADOW_COLOR,
  WALL_RADIUS,
  ARENA_BORDER_COLOR,
  BG_TOP,
  BG_BOTTOM,
  BG_MID,
  FLASH_DURATION,
  WALL_FLASH_DURATION,
} from "./constants";
import { normalize, sub } from "./math";

let bgGradient: CanvasGradient | null = null;

function getBgGradient(ctx: CanvasRenderingContext2D): CanvasGradient {
  if (!bgGradient) {
    const g = ctx.createRadialGradient(
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, 80,
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, Math.max(CANVAS_WIDTH, CANVAS_HEIGHT) * 0.75
    );
    g.addColorStop(0, BG_MID);
    g.addColorStop(0.55, BG_BOTTOM);
    g.addColorStop(1, BG_TOP);
    bgGradient = g;
  }
  return bgGradient;
}

function drawBackground(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = getBgGradient(ctx);
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
}

function drawEdgeGlow(ctx: CanvasRenderingContext2D) {
  const edgeSize = 60;
  ctx.save();

  // Corner/edge vignette
  const vignette = ctx.createRadialGradient(
    CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_HEIGHT * 0.28,
    CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH * 0.72
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(6,3,20,0.55)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.restore();
}

function drawAmbientParticles(ctx: CanvasRenderingContext2D, state: GameState) {
  ctx.save();
  const t = Date.now() * 0.001;
  for (const p of state.ambientParticles) {
    const pulse = 0.6 + 0.4 * Math.sin(p.phase + t);
    ctx.globalAlpha = p.alpha * pulse;
    ctx.fillStyle = "#a080ff";
    ctx.shadowColor = "#8060ee";
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  const minR = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + minR, y);
  ctx.lineTo(x + w - minR, y);
  ctx.arcTo(x + w, y, x + w, y + minR, minR);
  ctx.lineTo(x + w, y + h - minR);
  ctx.arcTo(x + w, y + h, x + w - minR, y + h, minR);
  ctx.lineTo(x + minR, y + h);
  ctx.arcTo(x, y + h, x, y + h - minR, minR);
  ctx.lineTo(x, y + minR);
  ctx.arcTo(x, y, x + minR, y, minR);
  ctx.closePath();
}

function drawWalls(ctx: CanvasRenderingContext2D, state: GameState) {
  const t = Date.now() * 0.001;

  // Draw arena border frame first
  const border = 20;
  ctx.save();
  ctx.strokeStyle = ARENA_BORDER_COLOR;
  ctx.lineWidth = 3;
  ctx.shadowColor = "#6040c0";
  ctx.shadowBlur = 14;
  ctx.strokeRect(border, border, CANVAS_WIDTH - border * 2, CANVAS_HEIGHT - border * 2);
  ctx.restore();

  // Draw arena inner floor (subtle lighter region)
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.015)";
  ctx.fillRect(border, border, CANVAS_WIDTH - border * 2, CANVAS_HEIGHT - border * 2);
  ctx.restore();

  // Draw interior walls only (skip first 4 = border walls)
  for (let i = 4; i < state.walls.length; i++) {
    const wall = state.walls[i];
    const flash = state.wallFlashes.find(f => f.wallIdx === i);
    const flashT = flash ? flash.timer / WALL_FLASH_DURATION : 0;

    const r = WALL_RADIUS;

    // Drop shadow
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = WALL_SHADOW_COLOR;
    roundRect(ctx, wall.x + 3, wall.y + 5, wall.w, wall.h, r);
    ctx.fill();
    ctx.restore();

    // Main body with flash blend
    ctx.save();
    if (flashT > 0) {
      ctx.shadowColor = "#c080ff";
      ctx.shadowBlur = 18 * flashT;
    }
    roundRect(ctx, wall.x, wall.y, wall.w, wall.h, r);
    ctx.fillStyle = WALL_FILL;
    ctx.fill();

    // Flash overlay
    if (flashT > 0) {
      roundRect(ctx, wall.x, wall.y, wall.w, wall.h, r);
      ctx.fillStyle = `rgba(200, 160, 255, ${flashT * 0.5})`;
      ctx.fill();
    }
    ctx.restore();

    // Top highlight
    ctx.save();
    roundRect(ctx, wall.x, wall.y, wall.w, Math.min(6, wall.h / 3), Math.min(r, 4));
    ctx.fillStyle = WALL_HIGHLIGHT;
    ctx.globalAlpha = 0.7;
    ctx.fill();
    ctx.restore();

    // Bottom shadow strip
    ctx.save();
    roundRect(ctx, wall.x, wall.y + wall.h - Math.min(4, wall.h / 4), wall.w, Math.min(4, wall.h / 4), Math.min(r, 3));
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fill();
    ctx.restore();

    // Subtle border
    ctx.save();
    ctx.strokeStyle = WALL_HIGHLIGHT;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.35;
    roundRect(ctx, wall.x, wall.y, wall.w, wall.h, r);
    ctx.stroke();
    ctx.restore();
  }
}

function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.globalAlpha = 0.3;
  const ellipse = ctx.createRadialGradient(x + 3, y + 6, 0, x + 3, y + 6, r * 1.5);
  ellipse.addColorStop(0, "rgba(0,0,0,0.6)");
  ellipse.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = ellipse;
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 8, r * 1.2, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  facing: { x: number; y: number },
  color: string,
  accent: string,
  scale: number = 1
) {
  // Bow is a curved arc pointing toward facing direction
  const bowDist = 14 * scale;
  const bowX = cx + facing.x * bowDist;
  const bowY = cy + facing.y * bowDist;

  // Perpendicular to facing
  const perpX = -facing.y;
  const perpY = facing.x;
  const bowSpan = 10 * scale;
  const bowBend = 7 * scale;

  // Bow curve: two endpoints + midpoint pushed forward
  const p1 = { x: bowX + perpX * bowSpan, y: bowY + perpY * bowSpan };
  const p2 = { x: bowX - perpX * bowSpan, y: bowY - perpY * bowSpan };
  const controlX = bowX + facing.x * bowBend;
  const controlY = bowY + facing.y * bowBend;

  ctx.save();
  // Arm from body to bow handle
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5 * scale;
  ctx.lineCap = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = 4;
  ctx.beginPath();
  ctx.moveTo(cx + facing.x * 6 * scale, cy + facing.y * 6 * scale);
  ctx.lineTo(bowX, bowY);
  ctx.stroke();

  // Bow limb
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5 * scale;
  ctx.lineJoin = "round";
  ctx.shadowColor = accent;
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.quadraticCurveTo(controlX, controlY, p2.x, p2.y);
  ctx.stroke();

  // Bowstring
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 1 * scale;
  ctx.shadowBlur = 2;
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
  ctx.restore();
}

function drawChibiArcher(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: { x: number; y: number },
  headColor: string,
  bodyColor: string,
  accentColor: string,
  glowColor: string,
  bounceTime: number,
  shootSnapT: number,
  recallPullT: number,
  speed: number,
  isEnemy: boolean = false
) {
  const maxSpeed = 285;
  const speedRatio = Math.min(speed / maxSpeed, 1);

  // Idle bounce
  const bounce = Math.sin(bounceTime) * 2.2;

  // Shoot snap: lean back then snap forward
  let snapOffset = 0;
  if (shootSnapT < 1) {
    if (shootSnapT < 0.35) {
      snapOffset = -5 * (shootSnapT / 0.35);
    } else {
      snapOffset = -5 * (1 - (shootSnapT - 0.35) / 0.65);
    }
  }

  // Recall pull: lean back away from arrow
  let pullOffset = 0;
  if (recallPullT < 1) {
    pullOffset = -4 * Math.sin(recallPullT * Math.PI);
  }

  const totalOffsetX = facing.x * (snapOffset + pullOffset);
  const totalOffsetY = facing.y * (snapOffset + pullOffset) + bounce;

  const cx = x + totalOffsetX;
  const cy = y + totalOffsetY;

  // Squash/stretch: wider+shorter when moving, taller when stopped
  const scaleX = 1 + speedRatio * 0.14;
  const scaleY = 1 - speedRatio * 0.12;

  ctx.save();
  ctx.translate(cx, cy);

  // --- Shadow on ground ---
  ctx.save();
  ctx.translate(-totalOffsetX * 0.4, -totalOffsetY * 0.4 + 6);
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = "rgba(0,0,0,0.8)";
  ctx.beginPath();
  ctx.ellipse(0, 8, 13 * scaleX, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Body (small ellipse) ---
  const bodyW = 10 * scaleX;
  const bodyH = 9 * scaleY;
  ctx.save();
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 10;
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, 3, bodyW, bodyH, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body highlight
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.ellipse(-2, 0, bodyW * 0.5, bodyH * 0.5, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Head (larger circle) ---
  const headR = 12;
  ctx.save();
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 14;
  ctx.fillStyle = headColor;
  ctx.beginPath();
  ctx.arc(0, -10, headR, 0, Math.PI * 2);
  ctx.fill();
  // Head shine
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(-3, -13, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Eyes (track facing direction) ---
  const eyeOffX = facing.x * 4;
  const eyeOffY = facing.y * 4;
  const perpX = -facing.y * 3;
  const perpY = facing.x * 3;

  ctx.save();
  ctx.fillStyle = "#1a0a2e";
  // Left eye
  ctx.beginPath();
  ctx.ellipse(eyeOffX + perpX, -10 + eyeOffY + perpY, 2.5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Right eye
  ctx.beginPath();
  ctx.ellipse(eyeOffX - perpX, -10 + eyeOffY - perpY, 2.5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eye shine dots
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.beginPath();
  ctx.arc(eyeOffX + perpX + 1, -10 + eyeOffY + perpY - 1, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(eyeOffX - perpX + 1, -10 + eyeOffY - perpY - 1, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // --- Cheeks (cute detail) ---
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = isEnemy ? "#ff8080" : "#80d8ff";
  ctx.beginPath();
  ctx.ellipse(perpX * 1.3 + eyeOffX * 0.3, -8 + eyeOffY * 0.3, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-perpX * 1.3 + eyeOffX * 0.3, -8 + eyeOffY * 0.3, 3.5, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // --- Bow (drawn in world space so it doesn't get double-transformed) ---
  const bowScale = 1 + speedRatio * 0.05;
  drawBow(ctx, cx, cy + 3, facing, bodyColor, accentColor, bowScale);

  // Recall hand glow
  if (recallPullT < 1) {
    const glowAlpha = (1 - recallPullT) * 0.7;
    const handX = cx + facing.x * 14;
    const handY = cy + facing.y * 14 + 3;
    ctx.save();
    ctx.globalAlpha = glowAlpha;
    ctx.shadowColor = "#ffaa44";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "#ffcc66";
    ctx.beginPath();
    ctx.arc(handX, handY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, state: GameState) {
  const { player } = state;
  if (!player.alive) return;
  const speed = Math.sqrt(player.vel.x ** 2 + player.vel.y ** 2);
  drawChibiArcher(
    ctx,
    player.pos.x, player.pos.y,
    player.facing,
    PLAYER_COLOR, PLAYER_BODY_COLOR, PLAYER_ACCENT, PLAYER_GLOW,
    player.bounceTime, player.shootSnapT, player.recallPullT,
    speed, false
  );
}

function drawEnemies(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    const speed = Math.sqrt(enemy.vel.x ** 2 + enemy.vel.y ** 2);
    const facing = speed > 5
      ? { x: enemy.vel.x / speed, y: enemy.vel.y / speed }
      : normalize(sub(state.player.pos, enemy.pos));

    // Aggro pulse ring when chasing
    if (enemy.state === "chasing") {
      const pulseT = (Date.now() * 0.004) % (Math.PI * 2);
      ctx.save();
      ctx.strokeStyle = ENEMY_GLOW;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(pulseT);
      ctx.shadowColor = ENEMY_GLOW;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(enemy.pos.x, enemy.pos.y, 24 + Math.sin(pulseT) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawChibiArcher(
      ctx,
      enemy.pos.x, enemy.pos.y,
      facing,
      ENEMY_COLOR, ENEMY_BODY_COLOR, ENEMY_ACCENT, ENEMY_GLOW,
      enemy.bounceTime, 1, 1,
      speed, true
    );
  }
}

function drawArrowTrail(
  ctx: CanvasRenderingContext2D,
  trail: { x: number; y: number }[],
  isRecalling: boolean
) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Build the path once — one draw call per pass instead of one per segment
  const path = new Path2D();
  path.moveTo(trail[0].x, trail[0].y);
  for (let i = 1; i < trail.length; i++) {
    path.lineTo(trail[i].x, trail[i].y);
  }
  const head = trail[trail.length - 1];
  const tail = trail[0];

  if (isRecalling) {
    // Gradient fades from nothing at tail to bright at arrow head
    const g1 = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
    g1.addColorStop(0, "rgba(255, 80, 0, 0)");
    g1.addColorStop(1, "rgba(255, 130, 20, 0.55)");

    // Outer glow — single stroke, shadowBlur once
    ctx.strokeStyle = g1;
    ctx.lineWidth = 14;
    ctx.shadowColor = "#ff6600";
    ctx.shadowBlur = 14;
    ctx.stroke(path);

    const g2 = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
    g2.addColorStop(0, "rgba(255, 180, 50, 0)");
    g2.addColorStop(1, "rgba(255, 225, 100, 1)");

    // Core — single stroke
    ctx.strokeStyle = g2;
    ctx.lineWidth = 4.5;
    ctx.shadowColor = "#ffcc44";
    ctx.shadowBlur = 6;
    ctx.stroke(path);
  } else {
    const g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
    g.addColorStop(0, "rgba(255, 213, 79, 0)");
    g.addColorStop(1, "rgba(255, 213, 79, 0.8)");

    ctx.strokeStyle = g;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = "#ffd54f";
    ctx.shadowBlur = 6;
    ctx.stroke(path);
  }
  ctx.restore();
}

function drawRecallPath(ctx: CanvasRenderingContext2D, state: GameState) {
  const { arrow, player } = state;
  if (arrow.state !== "recalling" && arrow.state !== "stuck") return;
  if (!arrow.recallOrigin && arrow.state !== "stuck") return;

  const origin = arrow.recallOrigin || arrow.pos;
  const px = player.pos.x;
  const py = player.pos.y;

  ctx.save();
  ctx.setLineDash([8, 7]);
  ctx.lineDashOffset = -(Date.now() * 0.045 % 15);
  ctx.strokeStyle = "rgba(255, 150, 50, 0.3)";
  ctx.lineWidth = 2;
  ctx.shadowColor = "#ff9922";
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(origin.x, origin.y);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.restore();

  if (arrow.state === "recalling") {
    const t = arrow.pulseT;
    const pulseX = origin.x + (px - origin.x) * t;
    const pulseY = origin.y + (py - origin.y) * t;
    const time = Date.now() * 0.008;
    const pulseBeat = 1 + 0.18 * Math.sin(time * 3);

    ctx.save();
    // Outer corona
    ctx.shadowColor = "#ff6600";
    ctx.shadowBlur = 40;
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = "#ff8800";
    ctx.beginPath();
    ctx.arc(pulseX, pulseY, 18 * pulseBeat, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    // Mid glow
    ctx.shadowColor = "#ffaa33";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "#ffcc55";
    ctx.beginPath();
    ctx.arc(pulseX, pulseY, 10 * pulseBeat, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    // Bright core
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(pulseX, pulseY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (arrow.state === "stuck") {
    const time = Date.now() * 0.003;
    const pulsR = 10 + Math.sin(time * 2.5) * 4;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 150, 50, 0.6)";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#ff9922";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(arrow.pos.x, arrow.pos.y, pulsR, 0, Math.PI * 2);
    ctx.stroke();
    // Second ring
    ctx.strokeStyle = "rgba(255, 200, 80, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(arrow.pos.x, arrow.pos.y, pulsR + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawArrowObj(ctx: CanvasRenderingContext2D, state: GameState) {
  const { arrow } = state;
  if (arrow.state === "none") return;

  const isRecalling = arrow.state === "recalling";
  const isStuck = arrow.state === "stuck";

  drawArrowTrail(ctx, arrow.trail, isRecalling);

  const dx = arrow.dir.x;
  const dy = arrow.dir.y;
  const ax = arrow.pos.x;
  const ay = arrow.pos.y;
  const shaftLen = 22;
  const tailX = ax - dx * shaftLen;
  const tailY = ay - dy * shaftLen;

  ctx.save();
  // Glow
  ctx.shadowColor = isRecalling ? "#ffaa33" : ARROW_GLOW;
  ctx.shadowBlur = isRecalling ? 28 : 20;

  // Shaft
  ctx.strokeStyle = isStuck ? ARROW_SHAFT_COLOR : (isRecalling ? "#ffaa33" : ARROW_COLOR);
  ctx.lineWidth = isRecalling ? 4.5 : 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(ax, ay);
  ctx.stroke();

  // Fletching (feathers at tail)
  const perpX = -dy * 5;
  const perpY = dx * 5;
  ctx.strokeStyle = isRecalling ? "#ffcc66" : ARROW_COLOR;
  ctx.lineWidth = 2;
  ctx.shadowBlur = 4;
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(tailX - dx * 3 + perpX, tailY - dy * 3 + perpY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(tailX - dx * 3 - perpX, tailY - dy * 3 - perpY);
  ctx.stroke();

  // Arrowhead
  const arrowSize = 9;
  const perpAX = -dy * 4.5;
  const perpAY = dx * 4.5;
  ctx.fillStyle = isRecalling ? "#ffcc66" : ARROW_COLOR;
  ctx.shadowBlur = isRecalling ? 20 : 14;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - dx * arrowSize + perpAX, ay - dy * arrowSize + perpAY);
  ctx.lineTo(ax - dx * arrowSize - perpAX, ay - dy * arrowSize - perpAY);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // When stuck: show embedded effect (small impact marks)
  if (isStuck) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = ARROW_SHAFT_COLOR;
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + 0.5;
      ctx.beginPath();
      ctx.moveTo(ax - dx * 4, ay - dy * 4);
      ctx.lineTo(
        ax - dx * 4 + Math.cos(angle) * 5,
        ay - dy * 4 + Math.sin(angle) * 5
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = p.color === "#ffffff" ? 5 : 12;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawNearMissEffects(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const effect of state.nearMissEffects) {
    const progress = 1 - effect.timer / effect.maxTimer; // 0 → 1
    const alpha = effect.timer / effect.maxTimer;        // 1 → 0

    ctx.save();

    // Outer expanding ring
    const r1 = 20 + progress * 40;
    ctx.strokeStyle = `rgba(255, 220, 80, ${alpha * 0.7})`;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = "#ffcc44";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, r1, 0, Math.PI * 2);
    ctx.stroke();

    // Inner faster ring
    const r2 = 14 + progress * 24;
    ctx.strokeStyle = `rgba(255, 255, 160, ${alpha * 0.9})`;
    ctx.lineWidth = 1.5;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, r2, 0, Math.PI * 2);
    ctx.stroke();

    // Centre flash dot
    if (progress < 0.25) {
      const dotAlpha = alpha * (1 - progress / 0.25);
      ctx.fillStyle = `rgba(255, 255, 200, ${dotAlpha})`;
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawDeathBursts(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const b of state.deathBursts) {
    const progress = 1 - b.timer / b.maxTimer; // 0 → 1
    const alpha = b.timer / b.maxTimer;          // 1 → 0
    ctx.save();

    // Bright white inner ring (fast, compact)
    const r1 = 10 + progress * 28;
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
    ctx.lineWidth = 3;
    ctx.shadowColor = "#ffffff";
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r1, 0, Math.PI * 2);
    ctx.stroke();

    // Colour outer ring (slower, larger)
    const r2 = 18 + progress * 44;
    ctx.strokeStyle = `rgba(${hexToRgb(b.color)}, ${alpha * 0.6})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r2, 0, Math.PI * 2);
    ctx.stroke();

    // Solid flash disc at very start
    if (progress < 0.18) {
      const discAlpha = alpha * (1 - progress / 0.18);
      ctx.fillStyle = `rgba(255, 255, 255, ${discAlpha * 0.8})`;
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 30;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

// Simple hex→"r, g, b" helper for rgba strings
function hexToRgb(hex: string): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

function drawDeathGhosts(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const g of state.deathGhosts) {
    const alpha = Math.pow(g.timer / g.maxTimer, 0.7); // non-linear fade: hold then drop
    ctx.save();
    ctx.globalAlpha = alpha;
    // Slight upward drift + squash (flatten vertically as ghost falls)
    const squashY = 1 + (1 - g.timer / g.maxTimer) * 0.35;
    const squashX = 1 - (1 - g.timer / g.maxTimer) * 0.2;
    ctx.translate(g.x, g.y);
    ctx.scale(squashX, squashY);
    ctx.translate(-g.x, -g.y);
    drawChibiArcher(
      ctx,
      g.x,
      g.y,
      { x: g.facingX, y: g.facingY },
      g.color,
      g.bodyColor,
      g.accentColor,
      g.glowColor,
      g.bounceTime,
      1,   // shootSnapT = done
      1,   // recallPullT = done
      0,   // speed = 0 (no idle sway)
      g.isEnemy
    );
    ctx.restore();
  }
}

function drawFlash(ctx: CanvasRenderingContext2D, state: GameState) {
  if (state.flashTimer <= 0) return;
  const alpha = (state.flashTimer / FLASH_DURATION) * 0.52;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = state.flashColor;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.restore();
}

function drawNearMissHUD(ctx: CanvasRenderingContext2D, state: GameState) {
  const stacks = state.player.nearMissStacks;
  const maxStacks = 5;
  const pipR = 5;
  const pipGap = 14;
  const startX = 22;
  const y = 72;

  ctx.save();
  for (let i = 0; i < maxStacks; i++) {
    const px = startX + i * pipGap;
    const filled = i < stacks;
    if (filled) {
      ctx.shadowColor = "#ffcc44";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#ffd54f";
    } else {
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,0.15)";
    }
    ctx.beginPath();
    ctx.arc(px, y, pipR, 0, Math.PI * 2);
    ctx.fill();
  }
  if (stacks > 0) {
    ctx.shadowBlur = 0;
    ctx.font = "bold 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,213,79,0.8)";
    const pct = Math.round(stacks * 5);
    ctx.fillText(`+${pct}% spd`, startX + maxStacks * pipGap + 2, y + 4);
  }
  ctx.restore();
}

function drawHUD(ctx: CanvasRenderingContext2D, state: GameState) {
  const { arrow, totalRoundsWon } = state;

  // Score badge
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath();
  roundRect(ctx, 20, 20, 110, 38, 10);
  ctx.fill();
  ctx.restore();

  ctx.font = "bold 18px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.shadowColor = "#4fc3f7";
  ctx.shadowBlur = 8;
  ctx.fillText(`★ ${totalRoundsWon}`, 38, 44);
  ctx.shadowBlur = 0;

  drawNearMissHUD(ctx, state);

  const arrowStatus = arrow.state === "none"
    ? "READY"
    : arrow.state === "flying"
    ? "FLYING ›"
    : arrow.state === "stuck"
    ? "STUCK — RMB to recall"
    : "‹ RECALLING";

  ctx.font = "bold 13px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";

  const statusColor = arrow.state === "flying"
    ? "#ffd54f"
    : arrow.state === "stuck"
    ? "#ffb74d"
    : arrow.state === "recalling"
    ? "#ffaa33"
    : "rgba(255,255,255,0.4)";

  ctx.fillStyle = statusColor;
  if (arrow.state === "recalling") {
    ctx.shadowColor = "#ff9922";
    ctx.shadowBlur = 12;
  }
  ctx.fillText(arrowStatus, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 12);
  ctx.shadowBlur = 0;

  ctx.font = "12px 'Segoe UI', sans-serif";
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillText("WASD  •  LMB shoot  •  RMB recall", CANVAS_WIDTH - 18, CANVAS_HEIGHT - 12);
}

function drawRoundOver(ctx: CanvasRenderingContext2D, state: GameState) {
  if (state.phase !== "roundOver") return;

  const t = Math.min(state.roundOverTimer / 0.4, 1);
  ctx.save();
  ctx.globalAlpha = t * 0.7;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = t;
  const color = state.roundResult === "win" ? "#4fc3f7" : "#ef5350";
  const msg = state.roundResult === "win" ? "ELIMINATED!" : "YOU'RE OUT!";
  const sub2 = state.roundResult === "win"
    ? `★ Total Wins: ${state.totalRoundsWon}`
    : "Better luck next time";

  // Big message with glow
  ctx.font = "bold 58px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.shadowColor = color;
  ctx.shadowBlur = 40;
  ctx.fillStyle = color;
  ctx.fillText(msg, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 18);

  ctx.shadowBlur = 0;
  ctx.font = "bold 22px 'Segoe UI', sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText(sub2, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 32);

  ctx.font = "15px 'Segoe UI', sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillText("Press R or Click to play again", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 66);
  ctx.restore();
}

function drawTitle(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.font = "bold 24px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.shadowColor = "#4fc3f7";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#4fc3f7";
  ctx.fillText("SNAPSHOT", 30, 32);
  ctx.shadowBlur = 0;
  ctx.font = "11px 'Segoe UI', sans-serif";
  ctx.fillStyle = "rgba(179,229,252,0.5)";
  ctx.fillText("miss once. hit twice.", 30, 48);
  ctx.restore();
}

export function render(ctx: CanvasRenderingContext2D, state: GameState) {
  if (!state || !state.walls) return;

  ctx.save();
  ctx.translate(state.shakeX, state.shakeY);

  drawBackground(ctx);
  drawEdgeGlow(ctx);
  drawAmbientParticles(ctx, state);
  drawWalls(ctx, state);
  drawRecallPath(ctx, state);
  drawArrowObj(ctx, state);
  drawParticles(ctx, state);
  drawNearMissEffects(ctx, state);
  drawPlayer(ctx, state);
  drawEnemies(ctx, state);

  ctx.restore();

  drawFlash(ctx, state);
  drawTitle(ctx);
  drawHUD(ctx, state);
  drawRoundOver(ctx, state);
}
