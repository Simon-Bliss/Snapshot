import { Wall, Vec2 } from "./types";
import { CANVAS_WIDTH, CANVAS_HEIGHT } from "./constants";

export const ARENA_WALLS: Wall[] = [
  { x: 0, y: 0, w: CANVAS_WIDTH, h: 20 },
  { x: 0, y: CANVAS_HEIGHT - 20, w: CANVAS_WIDTH, h: 20 },
  { x: 0, y: 0, w: 20, h: CANVAS_HEIGHT },
  { x: CANVAS_WIDTH - 20, y: 0, w: 20, h: CANVAS_HEIGHT },

  { x: 120, y: 100, w: 160, h: 28 },
  { x: 620, y: 100, w: 160, h: 28 },
  { x: 120, y: 520, w: 160, h: 28 },
  { x: 620, y: 520, w: 160, h: 28 },

  { x: 380, y: 70, w: 28, h: 120 },
  { x: 380, y: 460, w: 28, h: 120 },
  { x: 70, y: 290, w: 120, h: 28 },
  { x: 710, y: 290, w: 120, h: 28 },

  { x: 320, y: 230, w: 80, h: 28 },
  { x: 500, y: 230, w: 80, h: 28 },
  { x: 320, y: 390, w: 80, h: 28 },
  { x: 500, y: 390, w: 80, h: 28 },
];

export const PLAYER_SPAWN: Vec2 = { x: 140, y: 320 };
export const ENEMY_SPAWN: Vec2 = { x: 760, y: 320 };

export const PATROL_POINTS: Vec2[] = [
  { x: 760, y: 180 },
  { x: 760, y: 460 },
  { x: 650, y: 320 },
  { x: 760, y: 320 },
];
