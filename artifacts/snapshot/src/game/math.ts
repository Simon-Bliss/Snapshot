import { Vec2, Rect } from "./types";

export function vec2(x: number, y: number): Vec2 {
  return { x, y };
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

export function len(v: Vec2): number {
  return Math.sqrt(v.x * v.x + v.y * v.y);
}

export function dist(a: Vec2, b: Vec2): number {
  return len(sub(b, a));
}

export function normalize(v: Vec2): Vec2 {
  const l = len(v);
  if (l === 0) return { x: 0, y: 0 };
  return { x: v.x / l, y: v.y / l };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function circleRect(
  cx: number,
  cy: number,
  r: number,
  rect: Rect
): boolean {
  const nearX = clamp(cx, rect.x, rect.x + rect.w);
  const nearY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nearX;
  const dy = cy - nearY;
  return dx * dx + dy * dy < r * r;
}

export function circleCircle(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const rsum = ar + br;
  return dx * dx + dy * dy < rsum * rsum;
}

export function segmentRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rect: Rect
): { hit: boolean; t: number; nx: number; ny: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tMin = 0;
  let tMax = 1;
  let nx = 0;
  let ny = 0;

  const check = (p: number, d: number, min: number, max: number, eNx: number, eNy: number) => {
    if (Math.abs(d) < 1e-9) {
      if (p < min || p > max) {
        tMax = -1;
      }
      return;
    }
    let t1 = (min - p) / d;
    let t2 = (max - p) / d;
    let n1x = eNx, n1y = eNy;
    if (t1 > t2) {
      [t1, t2] = [t2, t1];
      [n1x, n1y] = [-eNx, -eNy];
    }
    if (t1 > tMin) {
      tMin = t1;
      nx = n1x;
      ny = n1y;
    }
    tMax = Math.min(tMax, t2);
  };

  check(x1, dx, rect.x, rect.x + rect.w, -1, 0);
  check(y1, dy, rect.y, rect.y + rect.h, 0, -1);

  if (tMax >= tMin && tMin >= 0 && tMin <= 1) {
    return { hit: true, t: tMin, nx, ny };
  }
  return { hit: false, t: 1, nx: 0, ny: 0 };
}

export function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function randomDir(): Vec2 {
  const angle = Math.random() * Math.PI * 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}
