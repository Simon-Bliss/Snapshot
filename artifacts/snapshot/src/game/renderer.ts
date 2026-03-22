import { GameState } from "./types";
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PLAYER_COLOR,
  PLAYER_GLOW,
  ENEMY_COLOR,
  ENEMY_GLOW,
  ARROW_COLOR,
  ARROW_GLOW,
  ARROW_TRAIL_COLOR,
  WALL_COLOR,
  WALL_BORDER_COLOR,
  FLOOR_COLOR,
  FLOOR_ACCENT,
  ARROW_LENGTH,
  ARROW_WIDTH,
} from "./constants";
import { normalize, sub, scale, add } from "./math";

function drawGlowCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  glowColor: string,
  glowSize: number
) {
  ctx.save();
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = glowSize;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  glowing: boolean
) {
  const len = ARROW_LENGTH;
  const tailX = x - dx * len;
  const tailY = y - dy * len;

  ctx.save();
  if (glowing) {
    ctx.shadowColor = ARROW_GLOW;
    ctx.shadowBlur = 18;
  }

  ctx.strokeStyle = ARROW_COLOR;
  ctx.lineWidth = ARROW_WIDTH;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(x, y);
  ctx.stroke();

  const arrowSize = 8;
  const perpX = -dy;
  const perpY = dx;

  ctx.fillStyle = ARROW_COLOR;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - dx * arrowSize + perpX * 4, y - dy * arrowSize + perpY * 4);
  ctx.lineTo(x - dx * arrowSize - perpX * 4, y - dy * arrowSize - perpY * 4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawArrowTrail(
  ctx: CanvasRenderingContext2D,
  trail: { x: number; y: number }[]
) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 1; i < trail.length; i++) {
    const t = i / trail.length;
    const alpha = t * 0.7;
    const width = t * 3;
    ctx.strokeStyle = `rgba(255, 235, 59, ${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloor(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = FLOOR_COLOR;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.strokeStyle = FLOOR_ACCENT;
  ctx.lineWidth = 1;
  const gridSize = 50;
  for (let x = 0; x <= CANVAS_WIDTH; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= CANVAS_HEIGHT; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CANVAS_WIDTH, y);
    ctx.stroke();
  }
}

function drawWalls(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const wall of state.walls) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 8;
    ctx.fillStyle = WALL_COLOR;
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    ctx.restore();

    ctx.strokeStyle = WALL_BORDER_COLOR;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wall.x + 0.5, wall.y + 0.5, wall.w - 1, wall.h - 1);

    ctx.fillStyle = "rgba(84, 110, 122, 0.4)";
    ctx.fillRect(wall.x, wall.y, wall.w, 4);
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, state: GameState) {
  const { player } = state;
  if (!player.alive) return;

  const { x, y } = player.pos;
  const r = player.radius;

  drawGlowCircle(ctx, x, y, r, PLAYER_COLOR, PLAYER_GLOW, 22);

  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const eyeX = x + player.facing.x * (r * 0.45);
  const eyeY = y + player.facing.y * (r * 0.45);
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#001520";
  ctx.fill();
}

function drawEnemies(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const enemy of state.enemies) {
    if (!enemy.alive) continue;
    const { x, y } = enemy.pos;
    const r = enemy.radius;

    drawGlowCircle(ctx, x, y, r, ENEMY_COLOR, ENEMY_GLOW, 18);

    if (enemy.state === "chasing") {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 100, 100, 0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const eyeX = x + (state.player.pos.x - x) * 0.4;
    const eyeY = y + (state.player.pos.y - y) * 0.4;
    const n = normalize(sub(state.player.pos, enemy.pos));
    const ex = x + n.x * r * 0.4;
    const ey = y + n.y * r * 0.4;
    ctx.beginPath();
    ctx.arc(ex, ey, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#1a0000";
    ctx.fill();
  }
}

function drawArrowObj(ctx: CanvasRenderingContext2D, state: GameState) {
  const { arrow } = state;
  if (arrow.state === "none") return;

  if (arrow.state === "recalling") {
    drawArrowTrail(ctx, arrow.trail);
  }

  drawArrow(ctx, arrow.pos.x, arrow.pos.y, arrow.dir.x, arrow.dir.y, true);

  if (arrow.state === "stuck") {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 235, 59, 0.3)";
    ctx.lineWidth = 1;
    const time = Date.now() * 0.003;
    const pulsR = 10 + Math.sin(time) * 3;
    ctx.beginPath();
    ctx.arc(arrow.pos.x, arrow.pos.y, pulsR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.pos.x, p.pos.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHUD(ctx: CanvasRenderingContext2D, state: GameState) {
  const { arrow, player, totalRoundsWon } = state;

  ctx.font = "bold 18px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillText(`Wins: ${totalRoundsWon}`, 30, 48);

  const arrowStatus = arrow.state === "none"
    ? "READY"
    : arrow.state === "flying"
    ? "FLYING"
    : arrow.state === "stuck"
    ? "STUCK – Right-click to recall"
    : "RECALLING";

  ctx.font = "bold 13px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle =
    arrow.state === "flying"
      ? "#ffeb3b"
      : arrow.state === "stuck"
      ? "#ff9800"
      : arrow.state === "recalling"
      ? "#00e5ff"
      : "rgba(255,255,255,0.5)";
  ctx.fillText(arrowStatus, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 14);

  ctx.font = "bold 12px 'Segoe UI', sans-serif";
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillText("WASD move  •  LMB shoot  •  RMB recall", CANVAS_WIDTH - 20, CANVAS_HEIGHT - 14);
}

function drawRoundOver(ctx: CanvasRenderingContext2D, state: GameState) {
  if (state.phase !== "roundOver") return;

  const t = Math.min(state.roundOverTimer / 0.4, 1);
  ctx.save();
  ctx.globalAlpha = t * 0.65;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = t;
  const color = state.roundResult === "win" ? "#00e5ff" : "#ff4444";
  const msg = state.roundResult === "win" ? "ELIMINATED" : "YOU'RE OUT";
  const sub2 = state.roundResult === "win"
    ? `Total Wins: ${state.totalRoundsWon}`
    : "Press R or click to retry";

  ctx.font = "bold 56px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.shadowColor = color;
  ctx.shadowBlur = 30;
  ctx.fillStyle = color;
  ctx.fillText(msg, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);

  ctx.shadowBlur = 0;
  ctx.font = "bold 22px 'Segoe UI', sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.fillText(sub2, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);

  ctx.font = "16px 'Segoe UI', sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillText("Press R or Click to play again", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 65);
  ctx.restore();
}

function drawTitle(ctx: CanvasRenderingContext2D) {
  ctx.font = "bold 26px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.shadowColor = "#00e5ff";
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#00e5ff";
  ctx.fillText("SNAPSHOT", 30, 34);
  ctx.shadowBlur = 0;

  ctx.font = "12px 'Segoe UI', sans-serif";
  ctx.fillStyle = "rgba(0,229,255,0.5)";
  ctx.fillText("miss once. hit twice.", 30, 52);
}

export function render(ctx: CanvasRenderingContext2D, state: GameState) {
  if (!state || !state.walls) return;

  ctx.save();
  ctx.translate(state.shakeX, state.shakeY);

  drawFloor(ctx);
  drawWalls(ctx, state);
  drawArrowObj(ctx, state);
  drawParticles(ctx, state);
  drawPlayer(ctx, state);
  drawEnemies(ctx, state);

  ctx.restore();

  drawTitle(ctx);
  drawHUD(ctx, state);
  drawRoundOver(ctx, state);
}
