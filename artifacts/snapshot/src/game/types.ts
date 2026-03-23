export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Player {
  pos: Vec2;
  vel: Vec2;
  radius: number;
  alive: boolean;
  facing: Vec2;
  score: number;
  bounceTime: number;
  shootSnapT: number;
  recallPullT: number;
  nearMissStacks: number;
}

export type ArrowState = "flying" | "stuck" | "recalling" | "none";

export interface Arrow {
  pos: Vec2;
  vel: Vec2;
  dir: Vec2;
  state: ArrowState;
  trail: Vec2[];
  stuckAt: Vec2 | null;
  recallOrigin: Vec2 | null;
  pulseT: number;
  nearZoneIds: number[];
}

export type EnemyState = "patrolling" | "chasing" | "dead";

export interface Enemy {
  pos: Vec2;
  vel: Vec2;
  radius: number;
  alive: boolean;
  state: EnemyState;
  patrolTarget: Vec2;
  id: number;
  bounceTime: number;
}

export interface Particle {
  pos: Vec2;
  vel: Vec2;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
  alpha: number;
}

export interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
}

export interface NearMissEffect {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
}

export interface WallFlash {
  wallIdx: number;
  timer: number;
}

export interface DeathGhost {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  color: string;
  bodyColor: string;
  accentColor: string;
  glowColor: string;
  isEnemy: boolean;
  bounceTime: number;
  timer: number;
  maxTimer: number;
}

export interface DeathBurst {
  x: number;
  y: number;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface Wall extends Rect {}

export type GamePhase = "playing" | "roundOver" | "paused";

export interface GameState {
  player: Player;
  arrow: Arrow;
  enemies: Enemy[];
  walls: Wall[];
  particles: Particle[];
  ambientParticles: AmbientParticle[];
  wallFlashes: WallFlash[];
  nearMissEffects: NearMissEffect[];
  deathGhosts: DeathGhost[];
  deathBursts: DeathBurst[];
  phase: GamePhase;
  shakeX: number;
  shakeY: number;
  shakeMagnitude: number;
  shakeTimer: number;
  slowMoTimer: number;
  hitStopTimer: number;
  roundTimer: number;
  roundOverTimer: number;
  roundResult: "win" | "lose" | null;
  enemyIdCounter: number;
  keys: Set<string>;
  mousePos: Vec2;
  mouseDown: { left: boolean; right: boolean };
  canShoot: boolean;
  totalRoundsWon: number;
  flashTimer: number;
  flashColor: string;
}
