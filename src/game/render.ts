/*
 * Breezevale — canvas renderer (visuals only; no rules live here).
 */
import { CROPS, ITEMS, SEASON_PALETTE, TILE, TILE_TYPE } from "./data";
import {
  buildingDef, centerOfT, COLS, ROWS, tileOf, itemName, WORLD_H, WORLD_W,
  type Decor, type GameState, type Site, type Tree, type Villager,
} from "./engine";
type Ctx = CanvasRenderingContext2D;
export interface Cam { x: number; y: number; zoom: number; w: number; h: number }
/* ---------- colour helpers ---------- */
export function hexToRgb(h: string): [number, number, number] {
  if (h.startsWith("rgb")) { const m = h.match(/[\d.]+/g)!.map(Number); return [m[0], m[1], m[2]]; }
  let s = h.replace("#", ""); if (s.length === 3) s = s.split("").map((c) => c + c).join("");
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}
function shade(h: string, f: number): string {
  const [r, g, b] = hexToRgb(h);
  if (f < 1) return `rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)})`;
  const t = f - 1;
  return `rgb(${Math.round(r + (255 - r) * t)},${Math.round(g + (255 - g) * t)},${Math.round(b + (255 - b) * t)})`;
}
const rgba = (h: string, a: number) => { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})`; };
function hash(x: number, y: number, s = 0): number {
  let n = Math.imul(x + 374761393 + s * 668265263, 1274126177) ^ Math.imul(y + 982451653, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
/* ---------- pre-rendered ground layer ---------- */
const groundCache = new WeakMap<GameState, { canvas: HTMLCanvasElement; key: string }>();
function paintTile(ctx: Ctx, S: GameState, x: number, y: number, t: number) {
  const px = x * TILE, py = y * TILE, P = SEASON_PALETTE[S.season];
  const c = S.grid[y][x];
  switch (t) {
    case TILE_TYPE.GRASS: {
      const tr = S.trees.some((tr) => tr.tx === x && tr.ty === y);
      const grass = tr ? (hash(x, y) < 0.5 ? P.grassB : shade(P.grassB, 0.92)) : (hash(x, y) < 0.5 ? P.grassA : P.grassB);
      ctx.fillStyle = grass; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = "rgba(0,0,0,0.022)"; ctx.fillRect(px + ((x + y) & 1) * TILE / 2, py + ((x + y) & 2) * TILE / 4, TILE / 2, TILE / 2);
      for (let i = 0; i < 3; i++) {
        const gx = px + 4 + hash(x, y, i) * (TILE - 8), gy = py + 6 + hash(x, y, i + 9) * (TILE - 10);
        ctx.strokeStyle = shade(grass, hash(x, y, i + 20) < 0.5 ? 0.82 : 1.12);
        ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(gx, gy + 5); ctx.lineTo(gx - 2, gy); ctx.moveTo(gx, gy + 5); ctx.lineTo(gx + 1, gy - 1); ctx.stroke();
      }
      if (hash(x, y, 77) < 0.08) { ctx.fillStyle = "rgba(255,255,255,0.28)"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(px + 8 + hash(x, y, i + 30) * 30, py + 8 + hash(x, y, i + 33) * 30, 1.4, 0, Math.PI * 2); ctx.fill(); } }
      break;
    }
    case TILE_TYPE.PATH: {
      const g = hash(x, y);
      ctx.fillStyle = S.season === "Winter" ? "#c3ced2" : g < 0.5 ? "#d8c59d" : "#d0bc93"; ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      for (let i = 0; i < 3; i++) { const sx = px + 3 + hash(x, y, i) * 26, sy = py + 3 + hash(x, y, i + 5) * 26; ctx.beginPath(); ctx.ellipse(sx + 6, sy + 6, 6 + hash(x, y, i + 3) * 4, 3.5, hash(x, y, i) * 2, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "rgba(120,95,60,0.22)";
      for (let i = 0; i < 4; i++) { const sx = px + 2 + hash(x, y, i + 11) * (TILE - 4), sy = py + 2 + hash(x, y, i + 17) * (TILE - 4); ctx.beginPath(); ctx.arc(sx, sy, 1.3, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = "rgba(90,70,40,0.12)"; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      break;
    }
    case TILE_TYPE.PLAZA: {
      if (c.overlay === "pier") { paintWater(ctx, S, x, y); paintPier(ctx, x, y); break; }
      ctx.fillStyle = "#d8cdb6"; ctx.fillRect(px, py, TILE, TILE);
      for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
        const v = hash(x * 2 + sx, y * 2 + sy);
        ctx.fillStyle = v < 0.33 ? "#e2d8c2" : v < 0.66 ? "#d3c8ae" : "#dbd0b8";
        ctx.beginPath(); ctx.roundRect(px + sx * 24 + 1, py + sy * 24 + 1, 22, 22, 4); ctx.fill();
        ctx.strokeStyle = "rgba(120,100,70,0.28)"; ctx.lineWidth = 1; ctx.stroke();
      }
      break;
    }
    case TILE_TYPE.SOIL: paintSoil(ctx, S, x, y); break;
    case TILE_TYPE.SAND: {
      ctx.fillStyle = hash(x, y) < 0.5 ? P.sandA : P.sandB; ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = "rgba(150,120,70,0.18)"; ctx.lineWidth = 1.2;
      for (let i = 0; i < 2; i++) { const yy = py + 12 + i * 16 + hash(x, y, i) * 6; ctx.beginPath(); ctx.moveTo(px + 6, yy); ctx.bezierCurveTo(px + 16, yy - 3, px + 30, yy + 3, px + 42, yy); ctx.stroke(); }
      break;
    }
    case TILE_TYPE.WATER: paintWater(ctx, S, x, y); break;
    case TILE_TYPE.BRIDGE: paintWater(ctx, S, x, y); paintBridge(ctx, S, x, y); break;
    case TILE_TYPE.PASTURE: {
      ctx.fillStyle = S.season === "Winter" ? shade(P.grassA, 0.97) : hash(x, y) < 0.5 ? shade("#7eb860", 0.96) : "#7eb860"; ctx.fillRect(px, py, TILE, TILE);
      for (let i = 0; i < 3; i++) { const gx = px + 5 + hash(x, y, i) * 38, gy = py + 8 + hash(x, y, i + 3) * 34; ctx.strokeStyle = "#6aa24e"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(gx, gy + 4); ctx.lineTo(gx - 2, gy); ctx.moveTo(gx, gy + 4); ctx.lineTo(gx + 1, gy - 1); ctx.stroke(); }
      break;
    }
    case TILE_TYPE.QUARRY: {
      ctx.fillStyle = hash(x, y) < 0.5 ? "#b9b3a5" : "#b0aa9b"; ctx.fillRect(px, py, TILE, TILE);
      for (let i = 0; i < 3; i++) {
        const sx = px + 6 + hash(x, y, i) * 30, sy = py + 8 + hash(x, y, i + 3) * 30, r = 4 + hash(x, y, i + 6) * 5;
        ctx.fillStyle = i === 0 ? "#8f8b80" : "#a19c90"; ctx.beginPath(); ctx.moveTo(sx - r, sy + r * 0.6); ctx.lineTo(sx - r * 0.3, sy - r); ctx.lineTo(sx + r * 0.8, sy - r * 0.3); ctx.lineTo(sx + r, sy + r * 0.6); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(60,55,45,0.35)"; ctx.lineWidth = 1; ctx.stroke();
      }
      break;
    }
  }
  if (S.season === "Winter" && t !== TILE_TYPE.WATER && t !== TILE_TYPE.BRIDGE) {
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    if (hash(x, y, 5) < 0.4) { ctx.beginPath(); ctx.ellipse(px + 10 + hash(x, y) * 28, py + 10 + hash(x, y, 2) * 28, 5 + hash(x, y, 3) * 6, 2.4, 0, 0, Math.PI * 2); ctx.fill(); }
  }
}
function paintSoil(ctx: Ctx, S: GameState, x: number, y: number) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = S.season === "Winter" ? "#9d8362" : "#7d5a3c"; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.fillStyle = "rgba(0,0,0,0.14)"; ctx.fillRect(px + 2, py + 2, TILE - 4, 4);
  for (let i = 0; i < 4; i++) { const yy = py + 9 + i * 9; ctx.fillStyle = i % 2 ? "rgba(255,220,170,0.22)" : "rgba(50,30,15,0.25)"; ctx.fillRect(px + 4, yy, TILE - 8, 2); }
  if (S.crops.some((c) => c.tx === x && c.ty === y)) { ctx.fillStyle = "rgba(90,60,35,0.5)"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(px + 11 + i * 13, py + 40 + (i % 2) * 3, 5, 3, 0, 0, Math.PI * 2); ctx.fill(); } }
}
function paintWater(ctx: Ctx, S: GameState, x: number, y: number) {
  const px = x * TILE, py = y * TILE, n = hash(x, y);
  if (S.season === "Winter") {
    ctx.fillStyle = "#c6dcea"; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px + 4 + n * 12, py + 8); ctx.lineTo(px + 20 + n * 6, py + 20); ctx.lineTo(px + 14 + n * 8, py + 34); ctx.moveTo(px + 26, py + 10 + n * 10); ctx.lineTo(px + 40, py + 26 + n * 6); ctx.stroke();
    return;
  }
  const deep = S.season === "Autumn" ? "#3f7f7a" : S.season === "Summer" ? "#3f95a8" : "#447fa3";
  const light = S.season === "Autumn" ? "#6aa69a" : "#6fb6c8";
  ctx.fillStyle = hash(x, y) < 0.5 ? deep : shade(deep, 0.95); ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = light; ctx.globalAlpha = 0.35; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4); ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  for (let i = 0; i < 3; i++) { const rr = 1.2 + hash(x, y, i + 40) * 1.4; ctx.beginPath(); ctx.arc(px + 6 + hash(x, y, i + 50) * 36, py + 6 + hash(x, y, i + 60) * 36, rr, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = 1.4; ctx.lineCap = "round";
  for (let i = 0; i < 2; i++) { const xx = px + 8 + hash(x, y, i) * 20, yy = py + 12 + hash(x, y, i + 2) * 24; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.quadraticCurveTo(xx + 8, yy - 3, xx + 16, yy); ctx.stroke(); }
}
function paintBridge(ctx: Ctx, S: GameState, x: number, y: number) {
  const px = x * TILE, py = y * TILE;
  const side = (dx: number, dy: number) => { const c = S.grid[y + dy]?.[x + dx]; return c && (c.t === TILE_TYPE.BRIDGE || c.t === TILE_TYPE.PATH || c.t === TILE_TYPE.SAND); };
  const horiz = side(-1, 0) || side(1, 0);
  if (horiz) {
    ctx.fillStyle = "#a3764a"; ctx.fillRect(px, py + 6, TILE, 36);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? "#b98b58" : "#c29661"; ctx.fillRect(px, py + 8 + i * 9, TILE, 7); }
    ctx.fillStyle = "#7a5331"; ctx.fillRect(px, py + 4, TILE, 4); ctx.fillRect(px, py + 40, TILE, 4);
    ctx.fillStyle = "#6b4728"; ctx.fillRect(px + 6, py + 1, 4, 10); ctx.fillRect(px + TILE - 10, py + 1, 4, 10);
  } else {
    ctx.fillStyle = "#a3764a"; ctx.fillRect(px + 6, py, 36, TILE);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? "#b98b58" : "#c29661"; ctx.fillRect(px + 8, py + i * 12, 32, 10); }
    ctx.fillStyle = "#7a5331"; ctx.fillRect(px + 4, py, 4, TILE); ctx.fillRect(px + 40, py, 4, TILE);
  }
}
function paintPier(ctx: Ctx, x: number, y: number) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = "#8a5f37"; ctx.beginPath(); ctx.roundRect(px + 4, py + 5, TILE - 8, TILE - 8, 4); ctx.fill();
  ctx.fillStyle = "#c6965d";
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.roundRect(px + 6, py + 7 + i * 9.5, TILE - 12, 8, 2); ctx.fill(); }
  ctx.fillStyle = "rgba(0,0,0,0.22)"; for (let i = 0; i < 4; i++) ctx.fillRect(px + 6, py + 15 + i * 9.5, TILE - 12, 1.5);
  ctx.fillStyle = "#6b4728"; for (const [dx, dy] of [[7, 10], [TILE - 7, 10], [7, TILE - 12], [TILE - 7, TILE - 12]]) { ctx.beginPath(); ctx.arc(px + dx, py + dy, 2.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = "rgba(70,45,20,0.6)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + 7, py + 10); ctx.lineTo(px + 7, py + TILE - 12); ctx.moveTo(px + TILE - 7, py + 10); ctx.lineTo(px + TILE - 7, py + TILE - 12); ctx.stroke();
}
function buildGround(S: GameState): HTMLCanvasElement {
  const key = S.season;
  const cached = groundCache.get(S);
  if (cached && cached.key === key) return cached.canvas;
  const canvas = cached?.canvas ?? document.createElement("canvas");
  canvas.width = WORLD_W; canvas.height = WORLD_H;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    let t: number = S.grid[y][x].t;
    if (t === TILE_TYPE.SOIL && !S.crops.some((c) => c.tx === x && c.ty === y)) t = TILE_TYPE.GRASS;
    paintTile(ctx, S, x, y, t);
  }
  groundCache.set(S, { canvas, key });
  return canvas;
}
/* ---------- fish & items ---------- */
const FISH_COL: Record<string, [string, string, string]> = {
  fish: ["#5aa6cc", "#1e5875", "#e8f4f8"], golden_carp: ["#f6c431", "#a16207", "#fff7cc"], trout: ["#cf7b5c", "#5b2d1a", "#f6d7c8"],
  pike: ["#7d9a35", "#2f3b10", "#e2ecb6"], catfish: ["#7b8794", "#1f2937", "#d7dde3"], moonlight_koi: ["#f4f0e6", "#d98d24", "#f59e0b"],
  frost_minnow: ["#bfdbfe", "#3b82f6", "#f8fbff"], starfin: ["#9aa8f5", "#312e81", "#e0e7ff"], firebell_eel: ["#f97316", "#7c2d12", "#ffe4c4"],
};
export function drawFish(ctx: Ctx, id: string, x: number, y: number, size: number) {
  const r = size * 0.42, [c1, c2, c3] = FISH_COL[id] ?? FISH_COL["fish"];
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = "round";
  ctx.fillStyle = c1; ctx.strokeStyle = c2; ctx.lineWidth = Math.max(1, size * 0.055);
  if (id === "firebell_eel") {
    ctx.beginPath(); ctx.moveTo(-r * 0.95, r * 0.1); ctx.bezierCurveTo(-r * 0.5, -r * 0.6, 0, r * 0.5, r * 0.55, -r * 0.2); ctx.bezierCurveTo(r * 0.8, -r * 0.5, r * 0.95, -r * 0.2, r * 0.95, -r * 0.05); ctx.quadraticCurveTo(r * 0.6, r * 0.15, r * 0.2, r * 0.1); ctx.quadraticCurveTo(-r * 0.3, r * 0.05, -r * 0.7, r * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c3; ctx.beginPath(); ctx.ellipse(r * 0.82, -r * 0.14, r * 0.1, r * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(r * 0.5, 0); ctx.lineTo(r * 0.98, -r * 0.48); ctx.lineTo(r * 0.82, 0); ctx.lineTo(r * 0.98, r * 0.48); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-r * 0.1, 0, r * 0.68, r * 0.42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c3; ctx.beginPath(); ctx.ellipse(-r * 0.12, r * 0.14, r * 0.44, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.4); ctx.lineTo(0, -r * 0.7); ctx.lineTo(r * 0.2, -r * 0.38); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-r * 0.48, -r * 0.08, r * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1f2937"; ctx.beginPath(); ctx.arc(-r * 0.5, -r * 0.08, r * 0.07, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
export function drawItem(ctx: Ctx, id: string, x: number, y: number, size: number) {
  const r = size * 0.44;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = "round"; ctx.lineCap = "round";
  const ink = (col: string, k = 0.06) => { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, size * k); };
  if (FISH_COL[id]) { drawFish(ctx, id, 0, 0, size * 0.92); ctx.restore(); return; }
  switch (id) {
    case "wood":
      ctx.fillStyle = "#9a6338"; ink("#52321b"); ctx.beginPath(); ctx.roundRect(-r * 0.9, -r * 0.42, r * 1.8, r * 0.84, r * 0.32); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d4a373"; ctx.beginPath(); ctx.ellipse(r * 0.68, 0, r * 0.24, r * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case "planks":
      for (let i = 0; i < 3; i++) { ctx.fillStyle = i % 2 ? "#cfa06e" : "#b9824f"; ink("#633f1f", 0.05); ctx.beginPath(); ctx.roundRect(-r * 0.95, -r * 0.8 + i * r * 0.55, r * 1.9, r * 0.48, r * 0.1); ctx.fill(); ctx.stroke(); }
      break;
    case "stone": case "cut_stone":
      ink("#475569");
      if (id === "cut_stone") { ctx.fillStyle = "#c3ced8"; ctx.beginPath(); ctx.roundRect(-r * 0.85, -r * 0.62, r * 1.7, r * 1.26, r * 0.16); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#e4ebf1"; ctx.fillRect(-r * 0.65, -r * 0.45, r * 1.3, r * 0.28); }
      else { ctx.fillStyle = "#8894a0"; ctx.beginPath(); ctx.moveTo(-r * 0.82, r * 0.5); ctx.lineTo(-r * 0.6, -r * 0.5); ctx.lineTo(r * 0.15, -r * 0.78); ctx.lineTo(r * 0.86, -r * 0.1); ctx.lineTo(r * 0.6, r * 0.66); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      break;
    case "copper_ore": case "silver_ore": case "gold_ore":
      ink("#334155"); ctx.fillStyle = "#6c7787"; ctx.beginPath(); ctx.moveTo(-r * 0.8, r * 0.5); ctx.lineTo(-r * 0.55, -r * 0.55); ctx.lineTo(r * 0.3, -r * 0.75); ctx.lineTo(r * 0.85, r * 0.1); ctx.lineTo(r * 0.45, r * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = id === "copper_ore" ? "#ea8a4a" : id === "silver_ore" ? "#e2e8f0" : "#facc15";
      for (const [dx, dy, rr] of [[-0.2, -0.15, 0.2], [0.3, 0.1, 0.16], [0.05, 0.32, 0.13]]) { ctx.beginPath(); ctx.arc(dx * r, dy * r, rr * r, 0, Math.PI * 2); ctx.fill(); }
      break;
    case "iron_ingot": case "river_ink": case "river_salt":
      ink("#334155"); ctx.fillStyle = id === "river_ink" ? "#334155" : id === "river_salt" ? "#f1f5f9" : "#9aa6b4";
      ctx.beginPath(); ctx.moveTo(-r * 0.9, r * 0.5); ctx.lineTo(-r * 0.55, -r * 0.45); ctx.lineTo(r * 0.55, -r * 0.45); ctx.lineTo(r * 0.9, r * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case "gem": case "crystal":
      ink(id === "crystal" ? "#b45309" : "#0369a1"); ctx.fillStyle = id === "crystal" ? "#fcd34d" : "#38bdf8";
      ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.lineTo(r * 0.78, -r * 0.15); ctx.lineTo(0, r * 0.95); ctx.lineTo(-r * 0.78, -r * 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.lineTo(r * 0.4, -r * 0.15); ctx.lineTo(0, r * 0.2); ctx.closePath(); ctx.fill();
      break;
    case "berries": case "rosehip":
      ink(id === "rosehip" ? "#881337" : "#3b1e68", 0.05);
      ctx.fillStyle = id === "rosehip" ? "#e11d48" : "#6f42b5"; ctx.beginPath(); ctx.arc(-r * 0.36, r * 0.15, r * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.36, r * 0.15, r * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = id === "rosehip" ? "#fb7185" : "#8e5ce0"; ctx.beginPath(); ctx.arc(0, -r * 0.26, r * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#529c49"; ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.66, r * 0.3, r * 0.14, -0.5, 0, Math.PI * 2); ctx.fill();
      break;
    case "fig":
      ink("#581c87", 0.05); ctx.fillStyle = "#8b3fd0"; ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * 0.62, r * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(0, -r * 0.58, r * 0.2, 0, Math.PI * 2); ctx.fill();
      break;
    case "honey_root":
      ink("#92400e", 0.05); ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.moveTo(-r * 0.42, -r * 0.3); ctx.lineTo(r * 0.42, -r * 0.3); ctx.lineTo(r * 0.05, r * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case "strawberry":
      ink("#8c2222", 0.05); ctx.fillStyle = "#e04f4f"; ctx.beginPath(); ctx.moveTo(0, r * 0.85); ctx.quadraticCurveTo(-r * 0.85, r * 0.1, -r * 0.65, -r * 0.45); ctx.quadraticCurveTo(0, -r * 0.7, r * 0.65, -r * 0.45); ctx.quadraticCurveTo(r * 0.85, r * 0.1, 0, r * 0.85); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#58a34f"; ctx.beginPath(); ctx.ellipse(-r * 0.22, -r * 0.56, r * 0.3, r * 0.14, -0.3, 0, Math.PI * 2); ctx.ellipse(r * 0.22, -r * 0.56, r * 0.3, r * 0.14, 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    case "mushroom":
      ink("#785d45", 0.05); ctx.fillStyle = "#f1e5cd"; ctx.beginPath(); ctx.roundRect(-r * 0.28, -r * 0.05, r * 0.56, r * 0.85, r * 0.2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#c8523b"; ctx.beginPath(); ctx.arc(0, 0, r * 0.78, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case "apple":
      ink("#7f1d1d", 0.05); ctx.fillStyle = "#d64545"; ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.68, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#5ca34b"; ctx.beginPath(); ctx.ellipse(r * 0.35, -r * 0.62, r * 0.28, r * 0.14, -0.4, 0, Math.PI * 2); ctx.fill();
      break;
    case "herbs": case "tea_leaf":
      ctx.strokeStyle = "#2d6a4f"; ctx.lineWidth = Math.max(1, size * 0.07); ctx.beginPath(); ctx.moveTo(0, r * 0.8); ctx.lineTo(0, -r * 0.6); ctx.stroke();
      ctx.fillStyle = id === "tea_leaf" ? "#65a30d" : "#52b788";
      ctx.beginPath(); ctx.ellipse(-r * 0.38, r * 0.1, r * 0.38, r * 0.2, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.38, r * 0.1, r * 0.38, r * 0.2, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -r * 0.5, r * 0.24, r * 0.38, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case "acorn":
      ink("#5c3b1e", 0.05); ctx.fillStyle = "#c48f55"; ctx.beginPath(); ctx.ellipse(0, r * 0.2, r * 0.58, r * 0.66, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#6e4522"; ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.7, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case "wheat": case "golden_grain":
      ctx.strokeStyle = "#9c7820"; ctx.lineWidth = Math.max(1, size * 0.06); ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.lineTo(0, -r * 0.7); ctx.stroke();
      ctx.fillStyle = id === "golden_grain" ? "#fde047" : "#f2c94c";
      for (let i = -2; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(-r * 0.24, i * r * 0.28, r * 0.26, r * 0.13, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(r * 0.24, i * r * 0.28, r * 0.26, r * 0.13, 0.6, 0, Math.PI * 2); ctx.fill(); }
      break;
    case "corn":
      ink("#9c761c", 0.05); ctx.fillStyle = "#f2c94c"; ctx.beginPath(); ctx.ellipse(0, -r * 0.05, r * 0.42, r * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#5ca346"; ctx.beginPath(); ctx.ellipse(-r * 0.5, r * 0.45, r * 0.3, r * 0.14, -0.9, 0, Math.PI * 2); ctx.ellipse(r * 0.5, r * 0.45, r * 0.3, r * 0.14, 0.9, 0, Math.PI * 2); ctx.fill();
      break;
    case "turnip":
      ink("#7e5575", 0.05); ctx.fillStyle = "#b978ab"; ctx.beginPath(); ctx.arc(0, r * 0.15, r * 0.6, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f3eff7"; ctx.beginPath(); ctx.arc(0, r * 0.15, r * 0.6, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case "pumpkin":
      ink("#8c3c0e", 0.05); ctx.fillStyle = "#e07224"; ctx.beginPath(); ctx.ellipse(-r * 0.24, r * 0.12, r * 0.46, r * 0.56, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(r * 0.24, r * 0.12, r * 0.46, r * 0.56, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f08a3e"; ctx.beginPath(); ctx.ellipse(0, r * 0.12, r * 0.34, r * 0.56, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#548c44"; ctx.fillRect(-r * 0.1, -r * 0.72, r * 0.22, r * 0.32);
      break;
    case "cotton": case "wool":
      ink("#a89f91", 0.05); ctx.fillStyle = "#f8f5ee"; ctx.beginPath(); ctx.arc(-r * 0.32, 0, r * 0.4, 0, Math.PI * 2); ctx.arc(r * 0.32, 0, r * 0.4, 0, Math.PI * 2); ctx.arc(0, -r * 0.28, r * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case "egg":
      ink("#c2a77f", 0.05); ctx.fillStyle = "#fdf7eb"; ctx.beginPath(); ctx.ellipse(0, r * 0.06, r * 0.52, r * 0.68, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case "milk":
      ink("#64748b", 0.05); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(-r * 0.48, -r * 0.3, r * 0.96, r * 1.12, r * 0.2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#60a5fa"; ctx.fillRect(-r * 0.46, r * 0.06, r * 0.92, r * 0.34);
      break;
    case "yarn": case "cloth": case "gold_thread":
      ink("#5c2d42", 0.05); ctx.fillStyle = id === "cloth" ? "#a56d9c" : id === "gold_thread" ? "#f5c542" : "#e07a9a";
      ctx.beginPath(); ctx.roundRect(-r * 0.7, -r * 0.6, r * 1.4, r * 1.2, r * 0.3); ctx.fill(); ctx.stroke();
      break;
    case "honey": case "syrup": case "herb_oil": case "vinegar": case "berry_jam": case "tea_pack": case "seed_oil": case "fish_oil":
      ink("#78350f", 0.05);
      ctx.fillStyle = id === "berry_jam" ? "#7c3aed" : id === "herb_oil" || id === "tea_pack" || id === "seed_oil" ? "#65a30d" : id === "vinegar" ? "#d97706" : "#f59e0b";
      ctx.beginPath(); ctx.roundRect(-r * 0.54, -r * 0.3, r * 1.08, r * 1.08, r * 0.26); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e7d5b8"; ctx.beginPath(); ctx.roundRect(-r * 0.4, -r * 0.68, r * 0.8, r * 0.36, r * 0.1); ctx.fill(); ctx.stroke();
      break;
    case "flour": case "cornmeal": case "spice":
      ink("#8c7250", 0.05); ctx.fillStyle = id === "cornmeal" ? "#fde68a" : id === "spice" ? "#d97706" : "#f5efe2";
      ctx.beginPath(); ctx.moveTo(-r * 0.58, r * 0.78); ctx.lineTo(-r * 0.44, -r * 0.45); ctx.lineTo(r * 0.44, -r * 0.45); ctx.lineTo(r * 0.58, r * 0.78); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case "butter": case "honey_but":
      ink("#b45309", 0.05); ctx.fillStyle = id === "honey_but" ? "#fbbf24" : "#fef08a"; ctx.beginPath(); ctx.roundRect(-r * 0.78, -r * 0.35, r * 1.56, r * 0.8, r * 0.15); ctx.fill(); ctx.stroke();
      break;
    case "cheese":
      ink("#a16207", 0.05); ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.moveTo(-r * 0.82, r * 0.52); ctx.lineTo(-r * 0.2, -r * 0.62); ctx.lineTo(r * 0.85, r * 0.52); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case "bread": case "campfire_toast": case "honey_loaf": case "cornbread": case "starch_bread": case "golden_toast":
      ink("#7c4518", 0.05); ctx.fillStyle = id === "campfire_toast" || id === "golden_toast" ? "#e3a857" : id === "honey_loaf" ? "#d68c45" : id === "cornbread" ? "#e9c05a" : "#c9803f";
      ctx.beginPath(); ctx.roundRect(-r * 0.82, -r * 0.36, r * 1.64, r * 0.88, r * 0.4); ctx.fill(); ctx.stroke();
      break;
    case "berry_pie": case "apple_tart": case "berry_tart": case "fig_cake": case "golden_cake": case "cheese_pastry":
      ink("#7c4518", 0.05); ctx.fillStyle = "#e9b777"; ctx.beginPath(); ctx.ellipse(0, r * 0.12, r * 0.85, r * 0.46, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = id.includes("berry") ? "#9333ea" : id === "apple_tart" ? "#e08a3c" : "#facc15";
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.4, r * 0.12 + Math.sin(a) * r * 0.18, r * 0.15, 0, Math.PI * 2); ctx.fill(); }
      break;
    case "forest_stew": case "fish_chowder": case "koi_soup": case "pumpkin_soup":
      ink("#475569", 0.05); ctx.fillStyle = id === "pumpkin_soup" ? "#e8862e" : "#f4efe6"; ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.74, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = id === "koi_soup" ? "#fde68a" : id === "pumpkin_soup" ? "#fbbf24" : id === "fish_chowder" ? "#fbe4c4" : "#d4a373"; ctx.beginPath(); ctx.ellipse(0, r * 0.05, r * 0.66, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case "feast": case "valley_platter": case "campfire_tasting":
      ink("#7c4518", 0.05); ctx.fillStyle = "#b98b58"; ctx.beginPath(); ctx.ellipse(0, r * 0.2, r * 0.92, r * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e9b777"; ctx.beginPath(); ctx.ellipse(0, r * 0.14, r * 0.78, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#c9803f"; ctx.beginPath(); ctx.roundRect(-r * 0.42, -r * 0.2, r * 0.84, r * 0.42, r * 0.2); ctx.fill();
      break;
    case "spiced_cider": case "herb_tea_cup":
      ink("#78350f", 0.05); ctx.fillStyle = id === "spiced_cider" ? "#d97a2b" : "#c8a15a"; ctx.beginPath(); ctx.roundRect(-r * 0.44, -r * 0.2, r * 0.88, r * 0.9, r * 0.18); ctx.fill(); ctx.stroke();
      break;
    default:
      if (ITEMS[id] && ITEMS[id].cat !== "dish") {
        const hue = [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
        ink("#5b4630", 0.05); ctx.fillStyle = `hsl(${hue} 55% 62%)`; ctx.beginPath(); ctx.roundRect(-r * 0.62, -r * 0.55, r * 1.24, r * 1.2, r * 0.3); ctx.fill(); ctx.stroke();
        break;
      }
      ink("#7c6449", 0.05); ctx.fillStyle = "#f4efe6"; ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.74, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.ellipse(0, r * 0.05, r * 0.66, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
export function drawSpecimen(ctx: Ctx, cat: string, id: string, x: number, y: number, size: number, now = 0, color = "#f4efe6", color2 = "#475569") {
  const r = size * 0.42;
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = "round";
  if (cat === "fish" || FISH_COL[id]) { drawFish(ctx, id, 0, 0, size); ctx.restore(); return; }
  if (cat === "insects") {
    const flap = Math.sin(now * 16) * 0.25 + 0.85;
    if (id === "firefly") { ctx.fillStyle = `rgba(254,240,138,${0.4 + Math.sin(now * 6) * 0.3})`; ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = color; ctx.strokeStyle = color2; ctx.lineWidth = Math.max(1, size * 0.04);
    if (id === "ladybug" || id === "emerald_beet" || id === "stag_beetle" || id === "frost_scarab") {
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color2; ctx.beginPath(); ctx.arc(0, -r * 0.58, r * 0.32, 0, Math.PI * 2); ctx.fill();
    } else if (id === "dragonfly" || id === "crystal_mant") {
      ctx.fillStyle = rgba(color, 0.7);
      for (let i = 0; i < 2; i++) { const yy = -r * 0.3 + i * r * 0.42; ctx.beginPath(); ctx.ellipse(-r * 0.6 * flap, yy, r * 0.55 * flap, r * 0.14, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(r * 0.6 * flap, yy, r * 0.55 * flap, r * 0.14, 0.15, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.14, r * 0.74, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = color2; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.ellipse(-r * 0.48 * flap, -r * 0.15, r * 0.58 * flap, r * 0.42, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(r * 0.48 * flap, -r * 0.15, r * 0.58 * flap, r * 0.42, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#292524"; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.18, r * 0.58, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (cat === "wildlife") {
    ctx.fillStyle = color; ctx.strokeStyle = "#334155"; ctx.lineWidth = Math.max(1, size * 0.04);
    ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * 0.72, r * 0.52, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.42, -r * 0.28, r * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (id === "rabbit") { ctx.beginPath(); ctx.ellipse(r * 0.32, -r * 0.78, r * 0.14, r * 0.36, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(r * 0.54, -r * 0.78, r * 0.14, r * 0.36, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    else if (id === "fox" || id === "squirrel") { ctx.fillStyle = color2; ctx.beginPath(); ctx.ellipse(-r * 0.72, -r * 0.1, r * 0.45, r * 0.22, -0.4, 0, Math.PI * 2); ctx.fill(); }
    else if (id === "deer") { ctx.strokeStyle = "#78350f"; ctx.lineWidth = Math.max(1.2, size * 0.05); ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.58); ctx.lineTo(r * 0.28, -r * 1.05); ctx.moveTo(r * 0.52, -r * 0.58); ctx.lineTo(r * 0.72, -r * 1.02); ctx.stroke(); }
    ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(r * 0.52, -r * 0.32, r * 0.08, 0, Math.PI * 2); ctx.fill();
  } else if (cat === "flora") {
    ctx.fillStyle = color; ctx.strokeStyle = color2; ctx.lineWidth = Math.max(1, size * 0.03);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.34, r * 0.2, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2); ctx.fill();
  } else if (cat === "fossils") {
    ctx.fillStyle = color; ctx.strokeStyle = "#475569"; ctx.lineWidth = Math.max(1, size * 0.045);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 1.5); ctx.stroke();
  } else if (cat === "carvings") {
    ctx.fillStyle = color; ctx.strokeStyle = "#52321b"; ctx.lineWidth = Math.max(1, size * 0.045);
    ctx.beginPath(); ctx.roundRect(-r * 0.62, -r * 0.55, r * 1.24, r * 1.1, r * 0.3); ctx.fill(); ctx.stroke();
  } else {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, size * 0.05);
    ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.4); ctx.lineTo(0, -r * 0.5); ctx.lineTo(r * 0.55, r * 0.15); ctx.stroke();
    ctx.fillStyle = "#fff";
    for (const [dx, dy, rr] of [[-0.5, 0.4, 0.16], [0, -0.5, 0.2], [0.55, 0.15, 0.16]]) { ctx.beginPath(); ctx.arc(dx * r, dy * r, rr * r, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}
/* ---------- farm animal sprites: every animal a real silhouette ---------- */
export const ANIMAL_SPRITE = 64;
const animalCache = new Map<string, HTMLCanvasElement>();
export function animalSprite(type: string, ready: boolean): HTMLCanvasElement {
  const key = type + (ready ? "_r" : "");
  const hit = animalCache.get(key); if (hit) return hit;
  const c = document.createElement("canvas"); c.width = ANIMAL_SPRITE * 2; c.height = ANIMAL_SPRITE * 2;
  const ctx = c.getContext("2d")!; ctx.scale(2, 2);
  const variants: Record<string, [string, string]> = { duck: ["chicken", "sepia(1) saturate(3)"], goat: ["sheep", "sepia(0.7)"], alpaca: ["sheep", "sepia(1) saturate(2.5) brightness(0.85)"] };
  if (variants[type]) ctx.filter = variants[type][1];
  drawAnimalShape(ctx, variants[type]?.[0] ?? type, ANIMAL_SPRITE / 2, ANIMAL_SPRITE - 6, 1, 0, ready);
  animalCache.set(key, c);
  return c;
}
export function drawAnimalShape(ctx: Ctx, type: string, x: number, y: number, s: number, t: number, ready: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineJoin = "round"; ctx.lineCap = "round";
  ctx.fillStyle = "rgba(20,30,20,0.22)"; ctx.beginPath(); ctx.ellipse(0, 1, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
  if (type === "chicken") {
    ctx.strokeStyle = "#8b8272"; ctx.lineWidth = 1.1; ctx.fillStyle = "#f4efe4";
    ctx.beginPath(); ctx.moveTo(-3, -14); ctx.quadraticCurveTo(-12, -24, -15, -12); ctx.quadraticCurveTo(-10, -14, -6, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2, -15); ctx.quadraticCurveTo(-8, -27, -11, -18); ctx.quadraticCurveTo(-6, -18, -3, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -10, 10, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e8dfcd"; ctx.beginPath(); ctx.moveTo(-2, -10); ctx.quadraticCurveTo(-8, -4, -1, -3); ctx.quadraticCurveTo(4, -6, 0, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#d98d24"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-3, -2); ctx.lineTo(-3, 1); ctx.moveTo(-3, 1); ctx.lineTo(-5, 1); ctx.moveTo(-3, 1); ctx.lineTo(-1, 1); ctx.moveTo(3, -2); ctx.lineTo(3, 1); ctx.moveTo(3, 1); ctx.lineTo(1, 1); ctx.moveTo(3, 1); ctx.lineTo(5, 1); ctx.stroke();
    ctx.fillStyle = "#fbf7ee"; ctx.strokeStyle = "#8b8272"; ctx.beginPath(); ctx.arc(6, -19, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e2463c"; ctx.beginPath(); ctx.arc(4, -24.5, 1.8, 0, Math.PI * 2); ctx.arc(7, -25.5, 1.9, 0, Math.PI * 2); ctx.arc(9.6, -24.2, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10.2, -16.5, 1.3, 2.3, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f5a623"; ctx.strokeStyle = "#b06d0c"; ctx.beginPath(); ctx.moveTo(10.2, -20.4); ctx.lineTo(14.4, -18.6); ctx.lineTo(10.2, -17.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#1f2937"; ctx.beginPath(); ctx.arc(7.4, -19.6, 1.1, 0, Math.PI * 2); ctx.fill();
    if (ready) drawReadyMark(ctx, 12, -6);
  } else if (type === "cow") {
    ctx.strokeStyle = "#3f3a34"; ctx.lineWidth = 1.4; ctx.fillStyle = "#f7f3ec";
    for (const lx of [-11, -6, 6, 11]) { ctx.beginPath(); ctx.roundRect(lx - 1.5, -9, 3, 9, 1); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.roundRect(-17, -24, 34, 18, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#3b3530";
    ctx.beginPath(); ctx.ellipse(-7, -18, 6, 4.5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(8, -14, 5, 3.4, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f3c5c8"; ctx.beginPath(); ctx.ellipse(0, -6.5, 3, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f7f3ec"; ctx.strokeStyle = "#3f3a34"; ctx.beginPath(); ctx.roundRect(11, -32, 13, 13, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f3b6b8"; ctx.beginPath(); ctx.roundRect(19, -24.5, 6.5, 6.5, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#7a4a4a"; ctx.beginPath(); ctx.arc(22, -21.8, 0.8, 0, Math.PI * 2); ctx.arc(24.4, -21.8, 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1f2937"; ctx.beginPath(); ctx.arc(18, -27.5, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#3f3a34"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-17, -20); ctx.quadraticCurveTo(-22, -18, -21, -11); ctx.stroke();
    ctx.fillStyle = "#3b3530"; ctx.beginPath(); ctx.arc(-21, -10, 1.8, 0, Math.PI * 2); ctx.fill();
    if (ready) drawReadyMark(ctx, 0, -40);
  } else if (type === "sheep") {
    ctx.strokeStyle = "#6b6257"; ctx.lineWidth = 1.3; ctx.fillStyle = "#4c453d";
    for (const lx of [-8, -3, 4, 9]) { ctx.beginPath(); ctx.roundRect(lx - 1.5, -8, 3, 8, 1); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = "#fbf8f1"; ctx.strokeStyle = "#9a917f"; ctx.lineWidth = 1.1;
    for (const [cx, cy, rr] of [[-10, -18, 8], [-3, -23, 8.5], [5, -22, 8.5], [11, -18, 8], [6, -14, 8], [-4, -13, 8.5], [-11, -13, 6.5]]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = "#fbf8f1"; for (const [cx, cy, rr] of [[-9, -17, 6.4], [-2, -22, 6.9], [5, -21, 6.9], [10, -17, 6.4], [5, -13, 6.4], [-4, -12, 6.9], [-10, -13, 5]]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#4c453d"; ctx.strokeStyle = "#2f2a24"; ctx.beginPath(); ctx.ellipse(15, -20, 5.5, 6.2, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(16, -21.5, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1f2937"; ctx.beginPath(); ctx.arc(16.4, -21.4, 0.7, 0, Math.PI * 2); ctx.fill();
    if (ready) drawReadyMark(ctx, 2, -38);
  } else if (type === "pig") {
    ctx.strokeStyle = "#8a4f5b"; ctx.lineWidth = 1.3; ctx.fillStyle = "#d98a96";
    for (const lx of [-11, -5, 5, 11]) { ctx.beginPath(); ctx.roundRect(lx - 1.6, -7, 3.2, 7, 1); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.roundRect(-16, -22, 32, 17, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#c97886"; ctx.beginPath(); ctx.ellipse(-2, -15, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#8a4f5b"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-16, -17); ctx.bezierCurveTo(-21, -20, -23, -14, -19, -13); ctx.bezierCurveTo(-16, -12, -18, -17, -21, -16); ctx.stroke();
    ctx.fillStyle = "#e39aa5"; ctx.beginPath(); ctx.arc(13, -20, 8.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d98a96"; ctx.beginPath(); ctx.moveTo(8.5, -27.5); ctx.lineTo(5, -31.5); ctx.lineTo(12, -28.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(15.5, -28); ctx.lineTo(19.5, -31); ctx.lineTo(19.5, -26.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f2b7c0"; ctx.beginPath(); ctx.ellipse(20.6, -18, 4.2, 3.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#7a3b46"; ctx.beginPath(); ctx.ellipse(20.2, -18.2, 0.9, 1.3, 0, 0, Math.PI * 2); ctx.ellipse(22.4, -18.2, 0.9, 1.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1f2937"; ctx.beginPath(); ctx.arc(15, -22.5, 1.2, 0, Math.PI * 2); ctx.fill();
    if (ready) drawReadyMark(ctx, 4, -38);
  } else {
    ctx.fillStyle = "#8a6a2a"; ctx.beginPath(); ctx.roundRect(-14, -3, 28, 4, 2); ctx.fill();
    const ringCol = ["#e3b24a", "#d9a63c", "#e3b24a", "#d9a63c", "#e3b24a"];
    for (let i = 0; i < 5; i++) {
      const w = 15 - i * 2.6, yy = -6 - i * 4.6;
      ctx.fillStyle = ringCol[i]; ctx.strokeStyle = "#7a5a1f"; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect(-w, yy - 4.6, w * 2, 5.4, 2.8); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = "#4a3312"; ctx.beginPath(); ctx.roundRect(-3.5, -9.5, 7, 5, 2.5); ctx.fill();
    ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#3f2f06"; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(-17, -26, 2.6, 1.8, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(16, -22, 2.6, 1.8, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (ready) drawReadyMark(ctx, 0, -44);
  }
  ctx.restore();
}
function drawReadyMark(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.strokeStyle = "#eab308"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#eab308"; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
}
/* ---------- trees, decor, buildings ---------- */
function drawTree(ctx: Ctx, S: GameState, t: Tree) {
  const x = centerOfT(t.tx), y = centerOfT(t.ty) + 14;
  const P = SEASON_PALETTE[S.season];
  const sway = Math.sin(S.second * 1.3 + t.seed) * 1.6 + (t.shake > 0 ? Math.sin(S.second * 40) * 3 : 0);
  ctx.fillStyle = "rgba(20,30,20,0.2)"; ctx.beginPath(); ctx.ellipse(x, y + 1, t.stump ? 8 : 14, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  if (t.stump) {
    ctx.fillStyle = "#8a5a32"; ctx.strokeStyle = "#4f3018"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(x - 7, y - 9, 14, 10, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d4a373"; ctx.beginPath(); ctx.ellipse(x, y - 9, 7, 3.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    return;
  }
  if (t.kind === "pine") {
    const col = P.pine;
    ctx.fillStyle = "#7a5331"; ctx.strokeStyle = "#4f3018"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(x - 3.6, y - 16, 7.2, 17, 2); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const top = y - 62 + i * 15, bot = y - 28 + i * 13, w = 11 + i * 5.5, sx = sway * (0.4 + i * 0.3);
      ctx.fillStyle = shade(col, i === 2 ? 0.86 : 1); ctx.strokeStyle = shade(col, 0.62); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x + sx, top); ctx.lineTo(x + w, bot); ctx.quadraticCurveTo(x, bot + 5, x - w, bot); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (S.season === "Winter") { ctx.fillStyle = "rgba(255,255,255,0.82)"; ctx.beginPath(); ctx.moveTo(x + sx, top); ctx.lineTo(x + w * 0.55, top + (bot - top) * 0.62); ctx.lineTo(x - w * 0.55, top + (bot - top) * 0.62); ctx.closePath(); ctx.fill(); }
    }
    return;
  }
  const col = t.kind === "oak" ? P.oak : P.birch;
  ctx.fillStyle = t.kind === "birch" ? "#f1ede4" : "#8a5a32"; ctx.strokeStyle = t.kind === "birch" ? "#8d897e" : "#4f3018"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x - (t.kind === "birch" ? 2.6 : 4.2), y - 24, t.kind === "birch" ? 5.2 : 8.4, 25, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(20,30,20,0.14)"; ctx.beginPath(); ctx.ellipse(x, y, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
  for (const [dx, dy, rr, f] of [[-11, -34, 11, 0.86], [11, -34, 11, 0.86], [0, -42, 14, 1], [-6, -26, 10, 0.92], [7, -26, 10, 0.92]]) {
    ctx.fillStyle = shade(col, f); ctx.strokeStyle = shade(col, 0.6); ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(x + dx + sway * 0.7, y + dy, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = shade(col, 1.22); ctx.beginPath(); ctx.arc(x - 5 + sway, y - 48, 6, 0, Math.PI * 2); ctx.arc(x + 6 + sway, y - 40, 4, 0, Math.PI * 2); ctx.fill();
  if (S.season === "Winter") { ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.beginPath(); ctx.ellipse(x + sway, y - 54, 11, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  if (S.season === "Spring" && t.kind === "oak") { ctx.fillStyle = P.blossom; for (const [dx, dy] of [[-10, -40], [9, -46], [2, -30], [-3, -52], [13, -33]]) { ctx.beginPath(); ctx.arc(x + dx + sway, y + dy, 2.4, 0, Math.PI * 2); ctx.fill(); } }
}
function drawDecorShape(ctx: Ctx, S: GameState, type: string, x: number, y: number, d?: Decor) {
  ctx.save(); ctx.translate(x, y);
  if (d && d.constructing) { ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.rect(-16, -62, 32, 64); ctx.clip(); }
  ctx.fillStyle = "rgba(20,30,20,0.2)"; ctx.beginPath(); ctx.ellipse(0, 1, 10, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  const P = SEASON_PALETTE[S.season];
  const night = S.timeMin / 60 >= 18 || S.timeMin / 60 < 6.5;
  switch (type) {
    case "lantern": case "bug_lantern":
      ctx.fillStyle = "#6b4a2c"; ctx.strokeStyle = "#3d2916"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(-2.2, -30, 4.4, 31, 1.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#3d3a35"; ctx.beginPath(); ctx.moveTo(-9, -36); ctx.lineTo(0, -46); ctx.lineTo(9, -36); ctx.closePath(); ctx.fill();
      ctx.fillStyle = night ? "#fff3c4" : "#f7e2a0"; ctx.strokeStyle = "#b9872a"; ctx.beginPath(); ctx.roundRect(-6, -36, 12, 14, 3); ctx.fill(); ctx.stroke();
      break;
    case "bench":
      ctx.fillStyle = "#b9824f"; ctx.strokeStyle = "#633f1f"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(-16, -14, 32, 5, 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.roundRect(-16, -23, 32, 5, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#8a5a32"; ctx.fillRect(-13, -9, 3, 9); ctx.fillRect(10, -9, 3, 9);
      break;
    case "wishing_well":
      ctx.fillStyle = "#b8b2a4"; ctx.strokeStyle = "#57534e"; ctx.lineWidth = 1.2;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.roundRect(i * 8 - 4.4, -12, 8.8, 10, 2.5); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.roundRect(-22, -15, 44, 6, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#6b4a2c"; ctx.fillRect(-17, -40, 3.4, 26); ctx.fillRect(13.6, -40, 3.4, 26);
      ctx.beginPath(); ctx.moveTo(-21, -37); ctx.lineTo(0, -50); ctx.lineTo(21, -37); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case "birdhouse":
      ctx.fillStyle = "#6b4a2c"; ctx.fillRect(-2.4, -26, 4.8, 27); ctx.strokeStyle = "#3d2916"; ctx.lineWidth = 1.2; ctx.strokeRect(-2.4, -26, 4.8, 27);
      ctx.fillStyle = "#d99a55"; ctx.beginPath(); ctx.roundRect(-10, -42, 20, 18, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#a3543a"; ctx.beginPath(); ctx.moveTo(-13, -41); ctx.lineTo(0, -54); ctx.lineTo(13, -41); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#3d2916"; ctx.beginPath(); ctx.arc(0, -32, 3.4, 0, Math.PI * 2); ctx.fill();
      break;
    case "bug_garden":
      for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, fx = Math.cos(a) * 10, fy = -6 - Math.abs(Math.sin(a)) * 10; ctx.fillStyle = "#4fae7a"; ctx.beginPath(); ctx.ellipse(fx, fy + 4, 5, 2.4, a, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = P.flowers[i % 4]; ctx.beginPath(); ctx.arc(fx, fy, 3.4, 0, Math.PI * 2); ctx.fill(); }
      break;
    case "flower_arch":
      ctx.strokeStyle = "#7a5331"; ctx.lineWidth = 4.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-13, -28); ctx.arc(0, -28, 13, Math.PI, 0); ctx.lineTo(13, 0); ctx.stroke();
      for (let i = 0; i < 9; i++) { const a = Math.PI * (i + 0.5) / 9; ctx.fillStyle = i % 2 ? P.flowers[i % 4] : "#52b788"; ctx.beginPath(); ctx.arc(Math.cos(a) * 13, -28 - Math.sin(a) * 13, 3, 0, Math.PI * 2); ctx.fill(); }
      break;
    case "display_stand":
      ctx.fillStyle = "#b9824f"; ctx.strokeStyle = "#633f1f"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(-12, -16, 24, 4, 1.5); ctx.fill(); ctx.stroke();
      ctx.fillRect(-10, -12, 3, 13); ctx.fillRect(7, -12, 3, 13); ctx.strokeRect(-10, -12, 3, 13); ctx.strokeRect(7, -12, 3, 13);
      ctx.fillStyle = "#e9d8a6"; ctx.beginPath(); ctx.arc(-5, -21, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#67e8f9"; ctx.beginPath(); ctx.arc(5, -20, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case "greenhouse":
      ctx.fillStyle = "rgba(190,230,220,0.55)"; ctx.strokeStyle = "#6b8f86"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(-19, -30, 38, 31, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-19, -30); ctx.lineTo(0, -46); ctx.lineTo(19, -30); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(107,143,134,0.7)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, 0); ctx.moveTo(-19, -16); ctx.lineTo(19, -16); ctx.stroke();
      for (let i = -2; i <= 2; i++) { ctx.fillStyle = "#52b788"; ctx.beginPath(); ctx.arc(i * 7, -4, 3.4, 0, Math.PI * 2); ctx.fill(); }
      break;
    case "pier":
      ctx.fillStyle = "#c6965d"; ctx.strokeStyle = "#6b4728"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(-16, -12, 32, 16, 3); ctx.fill(); ctx.stroke();
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-14, -7 + i * 5); ctx.lineTo(14, -7 + i * 5); ctx.stroke(); }
      break;
    default:
      ctx.fillStyle = "#c9a36b"; ctx.strokeStyle = "#6b4728"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(-9, -22, 18, 22, 3); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
function drawRoof(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, ridge: number) {
  ctx.fillStyle = color; ctx.strokeStyle = shade(color, 0.55); ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(x - 8, y + h); ctx.lineTo(x + w / 2, y - ridge); ctx.lineTo(x + w + 8, y + h); ctx.lineTo(x + w, y + h + 3); ctx.lineTo(x, y + h + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = rgba("#ffffff", 0.2); ctx.beginPath(); ctx.moveTo(x + w / 2, y - ridge); ctx.lineTo(x + w * 0.2, y + h); ctx.lineTo(x + w * 0.42, y + h); ctx.closePath(); ctx.fill();
}
function drawWindow(ctx: Ctx, x: number, y: number, w: number, h: number, lit: boolean) {
  ctx.fillStyle = "#5b4630"; ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, 3); ctx.fill();
  ctx.fillStyle = lit ? "#ffe9a8" : "#a9d6e5"; ctx.beginPath(); ctx.roundRect(x, y, w, h, 2); ctx.fill();
  ctx.strokeStyle = "#5b4630"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke();
}
export function drawBuildingShape(ctx: Ctx, S: GameState, type: string, x: number, y: number, w: number, h: number, color: string | undefined, t: number) {
  const night = S.timeMin / 60 >= 18 || S.timeMin / 60 < 6.5;
  const cx = x + w / 2;
  if (type === "playground") {
    const s = Math.sin(t * 2) * 6;
    ctx.save(); ctx.strokeStyle = "#92400e"; ctx.lineWidth = 4; ctx.beginPath();
    ctx.moveTo(x + 8, y + h - 6); ctx.lineTo(x + 22, y + 16); ctx.lineTo(x + w - 22, y + 16); ctx.lineTo(x + w - 8, y + h - 6); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, y + 16); ctx.lineTo(cx + s, y + h - 22); ctx.stroke();
    ctx.fillStyle = "#ef4444"; ctx.fillRect(cx + s - 8, y + h - 22, 16, 5); ctx.restore(); return;
  }
  if (type === "windmill" || type === "red_mill" || type === "blue_mill" || type === "yellow_mill" || type === "black_mill") {
    const roof = color ?? "#b04a3a";
    ctx.fillStyle = "rgba(20,30,20,0.22)"; ctx.beginPath(); ctx.ellipse(cx, y + h - 2, w * 0.46, 10, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, "#e2d1b2"); g.addColorStop(0.5, "#f1e4cb"); g.addColorStop(1, "#c9b690");
    ctx.fillStyle = g; ctx.strokeStyle = "#6b5638"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - w * 0.3, y + h - 6); ctx.lineTo(cx - w * 0.2, y - 14); ctx.lineTo(cx + w * 0.2, y - 14); ctx.lineTo(cx + w * 0.3, y + h - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(107,86,56,0.22)"; ctx.lineWidth = 1; for (let i = 1; i < 5; i++) { const yy = y - 14 + i * (h * 0.16); const half = w * 0.2 + (i / 5) * w * 0.1; ctx.beginPath(); ctx.moveTo(cx - half, yy); ctx.lineTo(cx + half, yy); ctx.stroke(); }
    ctx.fillStyle = "#7a4f2a"; ctx.strokeStyle = "#3d2916"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(cx - 8, y + h - 6); ctx.lineTo(cx - 8, y + h - 22); ctx.arc(cx, y + h - 22, 8, Math.PI, 0); ctx.lineTo(cx + 8, y + h - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    drawWindow(ctx, cx - 6, y + 2, 12, 12, night);
    ctx.fillStyle = roof; ctx.strokeStyle = shade(roof, 0.5); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - w * 0.26, y - 14); ctx.lineTo(cx, y - 36); ctx.lineTo(cx + w * 0.26, y - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    const hx = cx + 6, hy = y - 28;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(S.windmill.sailAngle);
    const L = 30;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.strokeStyle = "#5b4630"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -L); ctx.stroke();
      ctx.fillStyle = "rgba(250,244,230,0.95)"; ctx.strokeStyle = "#8a7350"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, -L + 4); ctx.lineTo(10, -L + 4); ctx.lineTo(10, -5); ctx.lineTo(0, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = "#5b4630"; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  if (type === "kitchen") {
    ctx.fillStyle = "rgba(20,30,20,0.22)"; ctx.beginPath(); ctx.ellipse(cx, y + h - 2, w * 0.46, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f3e6cc"; ctx.strokeStyle = "#6b5638"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x + 6, y - 2, w - 12, h - 2, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#8a6238"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 8, y + 0); ctx.lineTo(x + 8, y + h - 6); ctx.moveTo(x + w - 8, y + 0); ctx.lineTo(x + w - 8, y + h - 6); ctx.moveTo(x + 8, y + 14); ctx.lineTo(x + w - 8, y + 14); ctx.stroke();
    drawRoof(ctx, x + 2, y + 2, w - 4, -12, "#c96f3f", 30);
    ctx.fillStyle = "#9a6c4a"; ctx.strokeStyle = "#5b3d24"; ctx.lineWidth = 1.4; ctx.fillRect(x + w * 0.68, y - 36, 9, 20); ctx.strokeRect(x + w * 0.68, y - 36, 9, 20);
    drawWindow(ctx, x + 12, y + 20, 14, 12, night || !!S.kitchen.job);
    drawWindow(ctx, x + w - 26, y + 20, 14, 12, night);
    ctx.fillStyle = "#7a4f2a"; ctx.strokeStyle = "#3d2916"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(cx - 8, y + h - 24, 16, 22, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f2d9a4"; ctx.beginPath(); ctx.moveTo(cx - 14, y + h - 24); ctx.lineTo(cx + 14, y + h - 24); ctx.lineTo(cx + 10, y + h - 30); ctx.lineTo(cx - 10, y + h - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    return;
  }
  if (type === "cottage") {
    ctx.fillStyle = "rgba(20,30,20,0.22)"; ctx.beginPath(); ctx.ellipse(cx, y + h - 2, w * 0.46, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#efe0c2"; ctx.strokeStyle = "#6b5638"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x + 8, y - 2, w - 16, h - 2, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#8a6238"; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x + 10, y + 0); ctx.lineTo(x + 10, y + h - 6); ctx.moveTo(x + w - 10, y + 0); ctx.lineTo(x + w - 10, y + h - 6); ctx.moveTo(x + 10, y + 16); ctx.lineTo(x + w - 10, y + 16); ctx.stroke();
    drawRoof(ctx, x + 4, y + 4, w - 8, -12, "#a45a3a", 30);
    ctx.fillStyle = "#9a6c4a"; ctx.fillRect(x + w * 0.22, y - 36, 9, 22); ctx.strokeStyle = "#5b3d24"; ctx.lineWidth = 1.4; ctx.strokeRect(x + w * 0.22, y - 36, 9, 22);
    drawWindow(ctx, x + 14, y + 22, 13, 12, night);
    drawWindow(ctx, x + w - 27, y + 22, 13, 12, night);
    ctx.fillStyle = "#7a4f2a"; ctx.strokeStyle = "#3d2916"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(cx - 7, y + h - 23, 14, 21, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = SEASON_PALETTE[S.season].flowers[0]; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 16 + i * 5, y + 37, 2.2, 0, Math.PI * 2); ctx.fill(); }
    return;
  }
  if (type === "greenhouse") { drawDecorShape(ctx, S, "greenhouse", cx, y + h - 8); return; }
  if (type === "barn") {
    ctx.fillStyle = "rgba(20,30,20,0.22)"; ctx.beginPath(); ctx.ellipse(cx, y + h - 2, w * 0.46, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#b8573f"; ctx.strokeStyle = "#6e2f1e"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x + 6, y - 2, w - 12, h - 2, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 1.2; for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + 8 + (w - 16) * i / 6, y + 26); ctx.lineTo(x + 8 + (w - 16) * i / 6, y + h - 4); ctx.stroke(); }
    drawRoof(ctx, x + 2, y - 10, w - 4, 0, "#8a3b2a", 34);
    ctx.fillStyle = "#f3e6cc"; ctx.strokeStyle = "#6e2f1e"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.roundRect(cx - 14, y + h - 34, 28, 32, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#8a3b2a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, y + h - 34); ctx.lineTo(cx, y + h - 3); ctx.moveTo(cx - 14, y + h - 18); ctx.lineTo(cx + 14, y + h - 18); ctx.stroke();
    drawWindow(ctx, x + 12, y + 10, 14, 12, night); drawWindow(ctx, x + w - 26, y + 10, 14, 12, night);
  }
}
/* ---------- progress bars, sites ---------- */
function drawProgressBar(ctx: Ctx, x: number, y: number, w: number, frac: number, color: string, label?: string) {
  const h = 6;
  ctx.fillStyle = "rgba(30,24,16,0.55)"; ctx.beginPath(); ctx.roundRect(x - w / 2 - 1, y - 1, w + 2, h + 2, 4); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x - w / 2, y, Math.max(3, w * clamp01(frac)), h, 3); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.beginPath(); ctx.roundRect(x - w / 2 + 1, y + 1, Math.max(1, w * clamp01(frac) - 2), 1.6, 1); ctx.fill();
  if (label) {
    ctx.font = "700 10px 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "bottom";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(30,24,16,0.75)"; ctx.strokeText(label, x, y - 3); ctx.fillStyle = "#fff8e7"; ctx.fillText(label, x, y - 3);
  }
}
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
function drawSite(ctx: Ctx, S: GameState, s: Site, t: number, labelY: number) {
  const def = buildingDef(s.type);
  const x = s.tx * TILE, y = s.ty * TILE, w = s.w * TILE, h = s.h * TILE, cx = x + w / 2, by = y + h - 6;
  ctx.fillStyle = "rgba(60,45,25,0.22)"; ctx.beginPath(); ctx.roundRect(x + 4, y + h - 16, w - 8, 14, 5); ctx.fill();
  // dug foundation
  ctx.fillStyle = s.phase === "build" ? "#b59870" : "#a68b66"; ctx.strokeStyle = "#6b4f2e"; ctx.lineWidth = 1.6; ctx.setLineDash([6, 4]);
  ctx.beginPath(); ctx.roundRect(x + 6, y + 10, w - 12, h - 18, 4); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
  // corner stakes with string
  ctx.strokeStyle = "#e9d8a6"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + 8, y + 14); ctx.lineTo(x + w - 8, y + 14); ctx.moveTo(x + 8, y + 14); ctx.lineTo(x + 8, y + h - 12); ctx.moveTo(x + w - 8, y + 14); ctx.lineTo(x + w - 8, y + h - 12); ctx.stroke();
  for (const [sx, sy] of [[x + 8, y + 14], [x + w - 8, y + 14], [x + 8, y + h - 12], [x + w - 8, y + h - 12]]) {
    ctx.fillStyle = "#8a5a32"; ctx.strokeStyle = "#4f3018"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(sx - 2.5, sy - 3, 5, 12, 1.5); ctx.fill(); ctx.stroke();
  }
  if (s.phase === "deliver") {
    // material piles: each kind sits on its own pallet, stacking as it arrives
    const keys = Object.keys(s.need);
    keys.forEach((k, i) => {
      const px = x + 22 + i * Math.min(40, (w - 40) / Math.max(1, keys.length)), py = y + h - 20;
      ctx.fillStyle = "#c6965d"; ctx.strokeStyle = "#6b4728"; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(px - 12, py - 2, 24, 5, 1.5); ctx.fill(); ctx.stroke();
      const have = Math.min(s.have[k] ?? 0, 4), frac = (s.have[k] ?? 0) / s.need[k];
      for (let n = 0; n < have; n++) drawItem(ctx, k, px, py - 9 - n * 9, 13);
      if (frac >= 1) { ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.arc(px + 11, py - 4, 4, 0, Math.PI * 2); ctx.fill(); }
    });
    // ghost of what will stand here
    ctx.save(); ctx.globalAlpha = 0.35;
    ctx.strokeStyle = def.color ?? "#3d7a4f"; ctx.lineWidth = 2.4; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.moveTo(x + 14, y + h - 20); ctx.lineTo(x + 14, y + h * 0.45); ctx.lineTo(cx, y + 26); ctx.lineTo(x + w - 14, y + h * 0.45); ctx.lineTo(x + w - 14, y + h - 20); ctx.closePath(); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
    const missing = keys.filter((k) => (s.have[k] ?? 0) < s.need[k]);
    const lbl = missing.length ? `Needs ${missing.map((k) => `${s.need[k] - (s.have[k] ?? 0)} ${itemName(k)}`).join(", ")}` : "Materials ready — builder wanted";
    drawProgressBar(ctx, cx, labelY, Math.min(w - 20, 170), missing.length ? 0.25 : 1, missing.length ? "#f59e0b" : "#22c55e", lbl);
  } else {
    // rising frame of the real building
    const bh = (h - 26) * (0.25 + 0.75 * clamp01(s.progress));
    ctx.fillStyle = shade(def.color ?? "#c9a36b", 0.9); ctx.strokeStyle = shade(def.color ?? "#c9a36b", 0.55); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(x + 16, y + h - 12 - bh, w - 32, bh, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(60,40,20,0.35)"; ctx.lineWidth = 1.2;
    for (let yy = y + h - 26; yy > y + h - 12 - bh; yy -= 16) { ctx.beginPath(); ctx.moveTo(x + 16, yy); ctx.lineTo(x + w - 16, yy); ctx.stroke(); }
    // scaffolding
    ctx.strokeStyle = "#b58a52"; ctx.lineWidth = 2.4; ctx.beginPath();
    ctx.moveTo(x + 10, y + h - 10); ctx.lineTo(x + 10, y + 14); ctx.moveTo(x + w - 10, y + h - 10); ctx.lineTo(x + w - 10, y + 14);
    ctx.moveTo(x + 10, y + 20); ctx.lineTo(x + w - 10, y + 20); ctx.moveTo(x + 10, y + Math.round(h / 2)); ctx.lineTo(x + w - 10, y + Math.round(h / 2));
    ctx.moveTo(x + 10, y + h - 12); ctx.lineTo(x + w - 10, y + 22); ctx.stroke();
    drawProgressBar(ctx, cx, labelY, Math.min(w - 20, 150), s.progress, "#38bdf8", `Building ${def.name} ${Math.round(s.progress * 100)}%`);
  }
  void t; void by;
}
/* ---------- villagers ---------- */
function drawBubble(ctx: Ctx, now: number, type: string, x: number, y: number, life: number) {
  const pop = Math.min(1, (1 - Math.min(1, Math.max(0, life))) * 6 + 0.3);
  ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
  switch (type) {
    case "heart":
      ctx.fillStyle = "#e11d48"; ctx.beginPath(); ctx.moveTo(0, 5); ctx.bezierCurveTo(-9, -2, -6, -8, 0, -3); ctx.bezierCurveTo(6, -8, 9, -2, 0, 5); ctx.fill(); break;
    case "zzz":
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 1.4; ctx.font = "800 11px 'Plus Jakarta Sans', sans-serif"; ctx.textAlign = "center"; ctx.strokeText("z", 0, 0); ctx.fillText("z", 0, 0); break;
    case "music":
      ctx.fillStyle = "#7c3aed"; ctx.beginPath(); ctx.ellipse(-2, 2, 3.4, 2.6, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(0.6, -8, 1.8, 10); ctx.fillRect(0.6, -8, 5, 2); break;
    case "star":
      ctx.fillStyle = "#fbbf24"; ctx.strokeStyle = "#b45309"; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 3 : 6.4; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case "sweat": case "effort":
      ctx.fillStyle = "#60a5fa"; ctx.strokeStyle = "#1d4ed8"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -7); ctx.quadraticCurveTo(5.5, 1, 0, 5); ctx.quadraticCurveTo(-5.5, 1, 0, -7); ctx.fill(); ctx.stroke(); break;
    case "bubbles":
      ctx.strokeStyle = "#fff"; ctx.fillStyle = "rgba(186,230,253,0.75)"; ctx.lineWidth = 1.2;
      for (const [dx, dy, rr] of [[-4, 1, 3.2], [3, -3, 2.4], [4, 3, 1.8]]) { ctx.beginPath(); ctx.arc(dx, dy, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } break;
    case "swim":
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-3.5, -4, 0, 0); ctx.quadraticCurveTo(3.5, 4, 7, 0); ctx.stroke(); break;
    case "lute": case "net": case "carve": case "cook": case "cast": case "hammer":
      ctx.fillStyle = "#fde68a"; ctx.strokeStyle = "#b45309"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#b45309"; ctx.font = "800 9px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(type === "lute" ? "♪" : type === "net" ? "✱" : type === "carve" ? "✦" : type === "cook" ? "♨" : type === "cast" ? "~" : "⚒", 0, 0.5); break;
    default:
      ctx.fillStyle = "#fff8e7"; ctx.strokeStyle = "#b45309"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.arc(-2.4, 0, 1.1, 0, Math.PI * 2); ctx.arc(2.4, 0, 1.1, 0, Math.PI * 2); ctx.fill();
  }
  void now;
  ctx.restore();
}
export function drawVillagerShape(ctx: Ctx, v: Villager, x: number, y: number, t: number, selected = false, hovered = false) {
  const moving = v.route.length > 0;
  const bob = moving ? -Math.abs(Math.sin(t * 10 + v.id)) * 3 : Math.sin(t * 2 + v.id) * 0.7;
  const inWater = v.water || v.wet > 0 && v.state === "ledge";
  const skin = ["#f2c9a0", "#e0aa7c", "#c98d63", "#a8714d", "#f6d8bd"][v.id % 5];
  const hair = ["#3b2a1e", "#6b4423", "#1f1a17", "#a1662f", "#d9b382", "#8c3b2a"][v.id % 6];
  const col = v.color, role = v.roleObj;
  const asleep = v.state === "sleeping";
  ctx.save(); ctx.translate(x, y);
  if (selected || hovered) {
    ctx.strokeStyle = selected ? "#fde68a" : "rgba(255,255,255,0.85)"; ctx.lineWidth = selected ? 2.4 : 1.6;
    ctx.beginPath(); ctx.ellipse(0, 2, 16, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
    if (selected) { ctx.fillStyle = "rgba(253,230,138,0.25)"; ctx.fill(); }
  }
  // shadow / water ring
  if (!inWater) { ctx.fillStyle = "rgba(20,30,20,0.25)"; ctx.beginPath(); ctx.ellipse(0, 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill(); }
  if (inWater) {
    const sw = Math.sin(t * 4 + v.id) * 1.2;
    ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.beginPath(); ctx.ellipse(0, 4, 16 + sw, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(70,150,190,0.55)"; ctx.beginPath(); ctx.ellipse(0, 3, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    const arm = Math.sin(t * 6 + v.id) * 5;
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(-13 - arm * 0.4, -1, 8, 3.6, -0.4 + arm * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13 + arm * 0.4, -1, 8, 3.6, 0.4 - arm * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(-20 - arm, 0, 3.2, 0, Math.PI * 2); ctx.arc(20 + arm, 0, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.translate(0, bob + (inWater ? 5 : 0));
  if (inWater) { ctx.beginPath(); ctx.rect(-40, -30, 80, 32); ctx.clip(); }
  // legs + shoes, alternating swing while walking
  const step = moving ? Math.sin(t * 10 + v.id) * 3.2 : 0;
  ctx.fillStyle = "#4a3b2f"; ctx.strokeStyle = "#2c2218"; ctx.lineWidth = 1;
  for (const lx of [-4, 4]) { ctx.beginPath(); ctx.roundRect(lx - 2.4, -7 + Math.max(0, lx > 0 ? step : -step) * -0.3, 4.8, 8, 2); ctx.fill(); ctx.stroke(); }
  // body
  ctx.fillStyle = shade(col, 0.86); ctx.strokeStyle = shade(col, 0.55); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(-8.5, -21, 17, 17, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = shade(col, 1.06); ctx.beginPath(); ctx.roundRect(-5, -19.5, 10, 14, 4); ctx.fill();
  // arms: reach or swing; carrying holds both forward
  const carry = v.carrying || v.state === "haul" || v.state === "siteDeliver";
  const swing = moving ? Math.sin(t * 10 + v.id) * 3 : 0;
  ctx.fillStyle = shade(col, 0.92); ctx.strokeStyle = shade(col, 0.55);
  if (carry) { ctx.beginPath(); ctx.roundRect(-12, -18, 6, 11, 3); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.roundRect(6, -18, 6, 11, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(-9, -8, 2.6, 0, Math.PI * 2); ctx.arc(9, -8, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  else { ctx.beginPath(); ctx.roundRect(-11.5, -20 + swing * 0.4, 4.6, 12, 2.2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.roundRect(6.9, -20 - swing * 0.4, 4.6, 12, 2.2); ctx.fill(); ctx.stroke(); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(-9.2, -8.5 + swing * 0.4, 2.3, 0, Math.PI * 2); ctx.arc(9.2, -8.5 - swing * 0.4, 2.3, 0, Math.PI * 2); ctx.fill(); }
  // head
  ctx.save(); ctx.translate(0, -29 + (asleep ? 1 : 0));
  // back hair
  ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(0, -1, 9.6, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillStyle = skin; ctx.strokeStyle = "#8d6244"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, 0, 8.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // fringe
  ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(0, -1.5, 8.4, Math.PI, Math.PI * 2); ctx.quadraticCurveTo(4, -5, 0, -4.4); ctx.quadraticCurveTo(-4, -5, -8.4, -1.5); ctx.fill();
  // face
  if (asleep || v.state === "fish" && false) {
    ctx.strokeStyle = "#3b2a1e"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(-3, 1, 1.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.moveTo(4.6, 1); ctx.arc(3, 1, 1.6, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else {
    ctx.fillStyle = "#2b211a"; ctx.beginPath(); ctx.arc(-3, 1, 1.35, 0, Math.PI * 2); ctx.arc(3, 1, 1.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-2.6, 0.5, 0.45, 0, Math.PI * 2); ctx.arc(3.4, 0.5, 0.45, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "rgba(232,120,110,0.35)"; ctx.beginPath(); ctx.ellipse(-5.4, 3.4, 2, 1.2, 0, 0, Math.PI * 2); ctx.ellipse(5.4, 3.4, 2, 1.2, 0, 0, Math.PI * 2); ctx.fill();
  const happy = v.chatPartner !== null || v.mood > 75;
  ctx.strokeStyle = "#7a3b2e"; ctx.lineWidth = 1.2; ctx.beginPath();
  if (happy) ctx.arc(0, 3, 2.4, 0.15 * Math.PI, 0.85 * Math.PI); else { ctx.moveTo(-1.8, 5); ctx.lineTo(1.8, 5); }
  ctx.stroke();
  // hat by role
  const hat = role.hat;
  if (hat === "straw") { ctx.fillStyle = "#e9c46a"; ctx.strokeStyle = "#a67c2e"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(0, -5.5, 12.5, 4.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.roundRect(-6, -12, 12, 7, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#b23a48"; ctx.fillRect(-5.6, -7.4, 11.2, 1.8); }
  else if (hat === "beanie") { ctx.fillStyle = "#c0392b"; ctx.strokeStyle = "#7b241c"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, -4, 8.6, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#e8e2d6"; ctx.fillRect(-8.4, -5.5, 16.8, 2.6); ctx.beginPath(); ctx.arc(0, -12, 2.2, 0, Math.PI * 2); ctx.fill(); }
  else if (hat === "helmet") { ctx.fillStyle = "#d99a1e"; ctx.strokeStyle = "#8a5f0c"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, -3, 9.4, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#f7e3a1"; ctx.beginPath(); ctx.arc(0, -7, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#4a3312"; ctx.fillRect(-10, -4, 20, 2); }
  else if (hat === "toque") { ctx.fillStyle = "#fdfbf6"; ctx.strokeStyle = "#b8ad99"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.roundRect(-7, -11, 14, 5, 1); ctx.fill(); ctx.stroke(); for (const dx of [-5, 0, 5]) { ctx.beginPath(); ctx.arc(dx, -13, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); } }
  else if (hat === "beret") { ctx.fillStyle = "#8e44ad"; ctx.strokeStyle = "#5b2a70"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(-1, -7, 10, 4.6, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  else if (hat === "hardhat") { ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#a16207"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, -3.5, 9.8, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillRect(-11.5, -4.5, 23, 2.4); ctx.strokeRect(-1.4, -12, 2.8, 8); }
  else if (hat === "hood") { ctx.fillStyle = "#5c7f4c"; ctx.strokeStyle = "#3b5a30"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, -1, 10.6, Math.PI * 0.85, Math.PI * 2.15); ctx.quadraticCurveTo(8, 4, 7.4, -1); ctx.lineTo(-7.4, -1); ctx.quadraticCurveTo(-8, 4, -10.4, 0); ctx.fill(); ctx.stroke(); }
  else if (hat === "bucket") { ctx.fillStyle = "#2e86ab"; ctx.strokeStyle = "#1b4f66"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-9.4, -5); ctx.lineTo(-6.8, -13); ctx.lineTo(6.8, -13); ctx.lineTo(9.4, -5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#f6d7c8"; ctx.fillRect(-9, -6.5, 18, 2.2); }
  else if (hat === "veil") { ctx.fillStyle = "#f4f1e8"; ctx.strokeStyle = "#b8ad99"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, -7, 11, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(40,40,40,0.25)"; ctx.beginPath(); ctx.arc(-3, 1, 1.4, 0, Math.PI * 2); ctx.arc(3, 1, 1.4, 0, Math.PI * 2); ctx.fill(); }
  else if (hat === "puff") { ctx.fillStyle = "#fdfbf6"; ctx.strokeStyle = "#b8ad99"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(-4, -11, 4.4, 0, Math.PI * 2); ctx.arc(3, -12, 4.6, 0, Math.PI * 2); ctx.arc(0, -8, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  else if (hat === "ribbon") { ctx.fillStyle = "#a855f7"; ctx.strokeStyle = "#6b21a8"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(-6, -13); ctx.lineTo(-4, -6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(2, -9, 2.2, 0, Math.PI * 2); ctx.fill(); }
  else if (hat === "cloak") { ctx.fillStyle = "#3f7d6c"; ctx.strokeStyle = "#27544a"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, -2, 9.8, Math.PI, 0); ctx.quadraticCurveTo(8, 3, 7, -2); ctx.lineTo(-7, -2); ctx.quadraticCurveTo(-8, 3, -9.8, -2); ctx.fill(); ctx.stroke(); }
  if (asleep) { ctx.fillStyle = "#93c5fd"; ctx.strokeStyle = "#3b82f6"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-2, -9); ctx.lineTo(0, -14); ctx.lineTo(4, -14); ctx.lineTo(-2, -8); ctx.lineTo(4, -8); ctx.stroke(); }
  ctx.restore();
  // tools & carryables (world space, relative to feet)
  if (v.carrying && ITEMS[v.carrying]) { drawItem(ctx, v.carrying, 0, -30, 18); }
  if (v.state === "build" || v.state === "construct") {
    const a = Math.sin(t * 16 + v.id) * 0.9;
    ctx.save(); ctx.translate(12, -16); ctx.rotate(a - 0.5); ctx.fillStyle = "#8a5a32"; ctx.fillRect(-1.5, -16, 3, 18); ctx.fillStyle = "#64748b"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(-6, -20, 12, 6, 2); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (v.state === "fish") {
    ctx.strokeStyle = "#6b4423"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(9, -16); ctx.lineTo(26 + (v.facing > 0 ? 0 : 0), -34); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(26, -34); ctx.lineTo(28 + v.facing * 3, -6); ctx.stroke();
  }
  ctx.restore();
  // emote + speech bubbles are positioned by the compositor
  void role; void drawBubble;
}
/* ---------- critters, campfire, nodes, crops, plants ---------- */
function drawCritter(ctx: Ctx, S: GameState, c: GameState["critters"][number], t: number) {
  const hop = Math.abs(Math.sin(t * 6 + c.id)) * (c.cat === "insects" ? 4 : 2.4);
  ctx.fillStyle = "rgba(20,30,20,0.2)"; ctx.beginPath(); ctx.ellipse(c.x, c.y + 3, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
  drawSpecimen(ctx, c.cat, c.def.id, c.x, c.y - hop - 3, c.cat === "insects" ? 16 : 22, t, c.def.color, c.def.color2);
  if (c.def.rarity === "Rare") { ctx.fillStyle = "rgba(255,240,170,0.35)"; ctx.beginPath(); ctx.arc(c.x, c.y - hop - 3, 10 + Math.sin(t * 4 + c.id) * 2, 0, Math.PI * 2); ctx.fill(); }
  void S;
}
function drawCampfire(ctx: Ctx, S: GameState, t: number) {
  const x = centerOfT(S.campfire.tx), y = centerOfT(S.campfire.ty) + 4;
  ctx.fillStyle = "rgba(20,20,15,0.25)"; ctx.beginPath(); ctx.ellipse(x, y + 2, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; ctx.fillStyle = i % 2 ? "#94a3b8" : "#7c8794"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 15, y + Math.sin(a) * 6, 4.2, 3, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.strokeStyle = "#6b4423"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - 10, y + 2); ctx.lineTo(x + 10, y - 4); ctx.moveTo(x - 10, y - 4); ctx.lineTo(x + 10, y + 2); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const f = Math.sin(t * (7 + i * 1.7) + i) * 0.5 + 0.5, hgt = 18 + i * 5 + f * 7;
    ctx.fillStyle = ["#f97316", "#fbbf24", "#fde68a"][i];
    ctx.beginPath(); ctx.moveTo(x - 7 + i * 2, y); ctx.quadraticCurveTo(x - 8 + i, y - hgt * 0.6, x + Math.sin(t * 9 + i) * 2, y - hgt); ctx.quadraticCurveTo(x + 8 - i, y - hgt * 0.6, x + 7 - i * 2, y); ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 3; i++) { const p = (t * 0.5 + i * 0.33) % 1; ctx.fillStyle = `rgba(255,200,120,${0.5 * (1 - p)})`; ctx.beginPath(); ctx.arc(x + Math.sin(t * 2 + i * 3) * 6, y - 24 - p * 34, 1.4 + p, 0, Math.PI * 2); ctx.fill(); }
}
function drawNode(ctx: Ctx, S: GameState, n: GameState["nodes"][number], t: number) {
  const x = centerOfT(n.tx) + (n.shake > 0 ? Math.sin(t * 40) * 2.5 : 0), y = centerOfT(n.ty) + 12;
  const col = n.kind === "stone" ? "#8d97a3" : n.kind === "copper_ore" ? "#b8734a" : n.kind === "silver_ore" ? "#cbd5e1" : n.kind === "gold_ore" ? "#e3b341" : n.kind === "gem" ? "#67e8f9" : "#9aa6b4";
  const big = 1 + (1 - n.hp / n.maxHp) * 0.0, s = (n.maxHp > 0 ? (0.65 + 0.35 * n.hp / n.maxHp) : 1) * big;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = "rgba(20,25,30,0.25)"; ctx.beginPath(); ctx.ellipse(0, 1, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = col; ctx.strokeStyle = "#3f4854"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-11, -14); ctx.lineTo(-2, -22); ctx.lineTo(9, -18); ctx.lineTo(15, -6); ctx.lineTo(11, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.beginPath(); ctx.moveTo(-10, -13); ctx.lineTo(-2, -20); ctx.lineTo(2, -16); ctx.lineTo(-6, -8); ctx.closePath(); ctx.fill();
  if (n.kind !== "stone" && n.kind !== "iron_ingot") { ctx.fillStyle = col === "#8d97a3" ? "#94a3b8" : "#fff7c2"; for (const [dx, dy] of [[-4, -6], [5, -10], [6, -4]]) { ctx.beginPath(); ctx.arc(dx, dy, 2.2, 0, Math.PI * 2); ctx.fill(); } }
  ctx.restore();
  void S;
}
function drawCrop(ctx: Ctx, S: GameState, c: GameState["crops"][number], t: number) {
  const x = centerOfT(c.tx), y = centerOfT(c.ty) + 12, def = CROPS.find((d) => d.id === c.cropId);
  const g = clamp01(c.growth), sway = Math.sin(t * 1.8 + c.tx + c.ty) * 1.5;
  const stage = def && def.growSec > 0 ? Math.max(c.stage, Math.round(g * 3)) : c.stage;
  ctx.save(); ctx.translate(x, y);
  if (stage <= 1) {
    ctx.fillStyle = "#4fae5a"; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * 4 + sway * 0.4, -4, 2.4, 5.5, i * 0.5, 0, Math.PI * 2); ctx.fill(); }
  } else {
    ctx.strokeStyle = "#3f8f4a"; ctx.lineWidth = 2; ctx.lineCap = "round";
    const hgt = stage >= 3 ? 26 : 16;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 5, 0); ctx.quadraticCurveTo(i * 7 + sway, -hgt * 0.6, i * 6 + sway, -hgt); ctx.stroke(); }
    ctx.fillStyle = "#5cbf63"; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * 6 + sway + 5, -hgt * 0.55, 6, 2.6, -0.5, 0, Math.PI * 2); ctx.fill(); }
    if (c.cropId === "wheat" || c.cropId === "golden_grain") { ctx.fillStyle = c.cropId === "wheat" ? "#e9c46a" : "#f6d55c"; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * 6 + sway, -hgt - 3, 3, 6, 0, 0, Math.PI * 2); ctx.fill(); } }
    else if (stage >= 3) { ctx.fillStyle = c.cropId === "pumpkin" ? "#e07a2f" : c.cropId === "corn" ? "#f4d03f" : c.cropId === "strawberry" ? "#e04f4f" : c.cropId === "cotton" ? "#f8fafc" : c.cropId === "tea_leaf" ? "#65a30d" : "#e9e2f3"; ctx.beginPath(); ctx.arc(sway, -hgt + 6, c.cropId === "pumpkin" ? 7 : 4.4, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,0.2)"; ctx.lineWidth = 1; ctx.stroke(); }
  }
  ctx.restore(); void S;
}
function drawWildPlant(ctx: Ctx, S: GameState, p: GameState["wildPlants"][number], t: number) {
  const x = centerOfT(p.tx), y = centerOfT(p.ty) + 12; void S;
  const sway = Math.sin(t * 1.5 + p.seed) * 1.2;
  if (!p.ripe) { ctx.fillStyle = "rgba(60,90,50,0.45)"; ctx.beginPath(); ctx.ellipse(x, y - 3, 7, 4, 0, 0, Math.PI * 2); ctx.fill(); return; }
  ctx.fillStyle = "rgba(20,30,20,0.2)"; ctx.beginPath(); ctx.ellipse(x, y + 1, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4fae5a"; ctx.beginPath(); ctx.ellipse(x - 6 + sway * 0.3, y - 4, 5, 2.6, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 6 + sway * 0.3, y - 4, 5, 2.6, 0.5, 0, Math.PI * 2); ctx.fill();
  drawItem(ctx, p.item, x + sway, y - 13 + Math.sin(t * 2.4 + p.seed) * 1.2, 18);
}
function drawWildflower(ctx: Ctx, S: GameState, f: GameState["wildflowers"][number], t: number) {
  const col = SEASON_PALETTE[S.season].flowers[f.cIdx % 4];
  const sway = Math.sin(t * 1.6 + f.x * 0.05) * 1.2;
  ctx.strokeStyle = "#4f9a52"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(f.x, f.y + 5); ctx.quadraticCurveTo(f.x + sway, f.y, f.x + sway, f.y - 6); ctx.stroke();
  ctx.fillStyle = col; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(f.x + sway + Math.cos(a) * 3.2, f.y - 7 + Math.sin(a) * 3.2, 2.3, 1.5, a, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#eab308"; ctx.beginPath(); ctx.arc(f.x + sway, f.y - 7, 1.8, 0, Math.PI * 2); ctx.fill();
}
/* =========================================================
   MAIN COMPOSITOR
   ========================================================= */
export function drawGame(ctx: Ctx, S: GameState, cam: Cam, t: number, hover: number | null, showNames = false) {
  const { w, h, zoom } = cam;
  const night = isDark(S);
  // camera in world coords: cam.x/y is the world point at the screen centre
  ctx.save();
  ctx.fillStyle = "#1c2921"; ctx.fillRect(0, 0, w, h);
  ctx.translate(w / 2, h / 2); ctx.scale(zoom, zoom); ctx.translate(-cam.x, -cam.y);
  const vx0 = cam.x - w / 2 / zoom - TILE, vx1 = cam.x + w / 2 / zoom + TILE, vy0 = cam.y - h / 2 / zoom - TILE * 1.6, vy1 = cam.y + h / 2 / zoom + TILE * 2;
  const vis = (x: number, y: number) => x >= vx0 && x <= vx1 && y >= vy0 && y <= vy1;
  // 1. ground layer (cached per season)
  const ground = buildGround(S);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(ground, 0, 0);
  // warm firelight on the ground around the campfire
  { const fx = centerOfT(S.campfire.tx), fy = centerOfT(S.campfire.ty); if (vis(fx, fy)) { const g = ctx.createRadialGradient(fx, fy, 4, fx, fy, 110 + Math.sin(t * 8) * 6); g.addColorStop(0, `rgba(255,170,70,${night ? 0.34 : 0.16})`); g.addColorStop(1, "rgba(255,170,70,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, 120, 0, Math.PI * 2); ctx.fill(); } }
  // 2. flat layers: puddles, lily pads, flowers, ripples
  for (const p of S.puddles) { if (!vis(p.x, p.y)) continue; ctx.fillStyle = "rgba(170,200,215,0.42)"; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.beginPath(); ctx.ellipse(p.x - p.rx * 0.3, p.y - 1, p.rx * 0.3, p.ry * 0.3, 0, 0, Math.PI * 2); ctx.fill(); }
  const frozen = S.season === "Winter";
  for (const lp of S.lilyPads) {
    if (!vis(lp.x, lp.y)) continue;
    if (frozen) { ctx.fillStyle = "rgba(130,160,180,0.55)"; ctx.beginPath(); ctx.ellipse(lp.x, lp.y, lp.r, lp.r * 0.7, 0, 0, Math.PI * 2); ctx.fill(); continue; }
    ctx.fillStyle = "#4fa35f"; ctx.strokeStyle = "#2f7040"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(lp.x, lp.y); ctx.arc(lp.x, lp.y, lp.r, 0.25, Math.PI * 2 - 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (lp.flower) { ctx.fillStyle = "#fbcfe8"; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + t * 0.1; ctx.beginPath(); ctx.ellipse(lp.x + Math.cos(a) * 2.6, lp.y + Math.sin(a) * 2, 2.2, 1.6, a, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(lp.x, lp.y, 1.6, 0, Math.PI * 2); ctx.fill(); }
  }
  for (const f of S.wildflowers) if (vis(f.x, f.y)) drawWildflower(ctx, S, f, t);
  for (const r of S.ripples) {
    if (!vis(r.x, r.y)) continue; const k = 1 - r.life / r.maxLife;
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - k)})`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(r.x, r.y, 4 + r.maxR * k, (4 + r.maxR * k) * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
  }
  for (const fp of S.props) {
    if (!vis(fp.x, fp.y)) continue;
    if (fp.kind === "moss_stone") { ctx.fillStyle = "#8894a0"; ctx.strokeStyle = "#475569"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(fp.x, fp.y, 10, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#5f9a55"; ctx.beginPath(); ctx.ellipse(fp.x - 3, fp.y - 3, 5, 2.4, -0.3, 0, Math.PI * 2); ctx.fill(); }
    else if (fp.kind === "log") { ctx.fillStyle = "#9a6338"; ctx.strokeStyle = "#52321b"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(fp.x - 15, fp.y - 6, 30, 10, 5); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#d4a373"; ctx.beginPath(); ctx.ellipse(fp.x + 14, fp.y - 1, 2.6, 4.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    else if (fp.kind === "reeds" && !frozen) { ctx.strokeStyle = "#6b8f3a"; ctx.lineWidth = 1.8; ctx.lineCap = "round"; for (let i = 0; i < 4; i++) { const sx = fp.x + i * 3 - 4; ctx.beginPath(); ctx.moveTo(sx, fp.y); ctx.quadraticCurveTo(sx + Math.sin(t + i) * 2, fp.y - 10, sx + Math.sin(t * 1.4 + i) * 3, fp.y - 18 - i); ctx.stroke(); } ctx.fillStyle = "#7c4a2a"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(fp.x + i * 3 - 3, fp.y - 16 - i * 2, 2, 4.5, 0, 0, Math.PI * 2); ctx.fill(); } }
  }
  // fish jumping
  for (const fj of S.fishJumps) {
    if (!vis(fj.x, fj.y)) continue; const k = fj.t / fj.dur; const yy = fj.y - Math.sin(Math.min(1, k) * Math.PI) * 22;
    ctx.save(); ctx.translate(fj.x + (k - 0.5) * 22 * fj.dir, yy); ctx.rotate(-fj.dir * (k - 0.5) * 2.2); ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    if (k > 0.15 && k < 0.85) drawFish(ctx, fj.item, fj.x + (k - 0.5) * 22 * fj.dir, yy, 16);
  }
  // 3. y-sorted world objects
  type Item = { y: number; draw: () => void };
  const items: Item[] = [];
  for (const n of S.nodes) if (vis(centerOfT(n.tx), centerOfT(n.ty))) items.push({ y: centerOfT(n.ty) + 12, draw: () => drawNode(ctx, S, n, t) });
  for (const c of S.crops) if (vis(centerOfT(c.tx), centerOfT(c.ty))) items.push({ y: centerOfT(c.ty) + 13, draw: () => drawCrop(ctx, S, c, t) });
  for (const p of S.wildPlants) if (vis(centerOfT(p.tx), centerOfT(p.ty))) items.push({ y: centerOfT(p.ty) + 13, draw: () => drawWildPlant(ctx, S, p, t) });
  for (const tr of S.trees) if (vis(centerOfT(tr.tx), centerOfT(tr.ty))) items.push({ y: centerOfT(tr.ty) + 14, draw: () => drawTree(ctx, S, tr) });
  items.push({ y: centerOfT(S.campfire.ty) + 6, draw: () => drawCampfire(ctx, S, t) });
  for (const d of S.decor) {
    const dx = centerOfT(d.tx), dy = centerOfT(d.ty) + 14;
    if (!vis(dx, dy)) continue;
    if (d.type === "pier") { ctx.save(); ctx.translate(dx, dy - 12); ctx.fillStyle = "rgba(60,40,20,0.0)"; ctx.restore(); continue; }
    items.push({ y: dy, draw: () => {
      drawDecorShape(ctx, S, d.type, dx, dy, d);
      if (d.constructing) { ctx.save(); ctx.globalAlpha = 0.75; ctx.strokeStyle = "#b58a52"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(dx - 12, dy); ctx.lineTo(dx - 12, dy - 34); ctx.moveTo(dx + 12, dy); ctx.lineTo(dx + 12, dy - 34); ctx.moveTo(dx - 12, dy - 22); ctx.lineTo(dx + 12, dy - 22); ctx.stroke(); ctx.restore(); drawProgressBar(ctx, dx, dy - 62, 50, d.done ? 1 : d.progress, "#38bdf8"); }
    } });
  }
  for (const b of S.buildings) {
    const bx = b.tx * TILE, by = b.ty * TILE, bw = b.w * TILE, bh = b.h * TILE;
    if (!vis(bx + bw / 2, by + bh / 2)) continue;
    const ang = b.type === "windmill" ? S.windmill.sailAngle : 0;
    void ang;
    items.push({ y: by + bh - 4, draw: () => {
      drawBuildingShape(ctx, S, b.type, bx, by, bw, bh, b.color, t);
      const nightLights: Record<string, boolean> = {};
      void nightLights;
    } });
  }
  for (const s of S.sites) { const sy = s.ty * TILE + s.h * TILE; if (vis(s.tx * TILE + s.w * TILE / 2, sy)) items.push({ y: sy - 2, draw: () => drawSite(ctx, S, s, t, Math.max(s.ty * TILE - 10, Math.max(24, vy0 + 14))) }); }
  for (const c of S.critters) if (vis(c.x, c.y)) items.push({ y: c.y + 4, draw: () => drawCritter(ctx, S, c, t) });
  for (const a of S.animals) {
    if (!vis(a.x, a.y)) continue;
    items.push({ y: a.y, draw: () => {
      const spr = animalSprite(a.type, a.ready);
      const hopY = Math.abs(Math.sin(t * 3 + a.hop)) * (a.type === "chicken" ? 3 : 1.2) * (a.wanderT % 2 < 1 ? 1.4 : 0.4);
      const big = a.type === "cow" ? 1.12 : a.type === "sheep" || a.type === "pig" ? 1 : 0.92;
      ctx.save(); ctx.translate(a.x, a.y - hopY);
      ctx.fillStyle = "rgba(20,30,20,0.22)"; ctx.beginPath(); ctx.ellipse(0, 2 + hopY, 12 * big, 4 * big, 0, 0, Math.PI * 2); ctx.fill();
      if (a.facing < 0) ctx.scale(-1, 1);
      ctx.drawImage(spr, -ANIMAL_SPRITE * big / 2, -ANIMAL_SPRITE * big + 6 * big, ANIMAL_SPRITE * big, ANIMAL_SPRITE * big);
      ctx.restore();
    } });
  }
  for (const v of S.villagers) {
    if (!vis(v.x, v.y)) continue;
    let dvx = v.x, dvy = v.y, sortY = v.y;
    if (v.water) { sortY = v.y + 14; }
    if (v.state === "ledge" || v.state === "fish" || v.water) {
      const ct = S.grid[Math.min(ROWS - 1, Math.max(0, tileOf(v.y)))][Math.min(COLS - 1, Math.max(0, tileOf(v.x)))];
      if (ct.overlay === "pier") { dvx = S.pierDir.x; dvy = S.pierDir.y; sortY = S.pierDir.y; }
    }
    // inside a building footprint: draw in front of it so the villager stays visible
    const home = S.buildings.find((b) => v.x >= b.tx * TILE && v.x < (b.tx + b.w) * TILE && v.y >= b.ty * TILE && v.y < (b.ty + b.h) * TILE);
    if (home) sortY = Math.max(sortY, (home.ty + home.h) * TILE);
    items.push({ y: sortY, draw: () => drawVillagerShape(ctx, v, dvx, dvy, t, v.id === S.selectedVillagerId, v.id === S.hoveredVillagerId || hover === v.id) });
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  // 4. flying items (fishing casts / fish caught / fish jump credit)
  for (const v of S.villagers) {
    if (v.state === "fish" && v.fishItem) {
      const k = clamp01(v.fishT > 0 ? (v.fishCd - v.fishT) / 4 : 0);
      void k;
    }
  }
  // 5. particles & floaters
  for (const p of S.particles) { const a = Math.max(0, p.life / p.maxLife); ctx.globalAlpha = a; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const f of S.floaters) { const a = Math.max(0, f.life / f.maxLife); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.font = "700 11px 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(30,24,16,0.7)"; ctx.strokeText(f.text, f.x, f.y - (1 - a) * 22); ctx.fillStyle = f.color === "#2f2a22" ? "#fff8e7" : f.color; ctx.fillText(f.text, f.x, f.y - (1 - a) * 22); }
  ctx.globalAlpha = 1;
  // 6. speech bubbles (social, think, learn)
  for (const m of S.social) {
    const a = Math.min(1, m.t * 5) * Math.min(1, m.ttl * 3);
    ctx.globalAlpha = a;
    ctx.font = "700 10.5px 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif";
    const tw = ctx.measureText(m.text).width, bw = tw + 14, bh = 18, bx = m.x, by = m.y - Math.min(8, m.t * 25);
    ctx.fillStyle = m.kind === "think" ? "rgba(255,248,230,0.92)" : m.kind === "learn" ? "rgba(231,247,255,0.95)" : "rgba(255,255,255,0.96)";
    ctx.strokeStyle = m.kind === "learn" ? "#3b82f6" : m.kind === "greet" ? "#e11d48" : "#8a6238"; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.roundRect(bx - bw / 2, by - bh - 4, bw, bh, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx - 4, by - 4); ctx.lineTo(bx, by + 2); ctx.lineTo(bx + 4, by - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,248,230,0.92)"; if (m.kind !== "think") { ctx.fillRect(bx - 3.4, by - 5.2, 6.8, 1.6); }
    ctx.fillStyle = "#3b2a1e"; ctx.fillText(m.text, bx, by - bh + 1.4 + 4);
    ctx.globalAlpha = 1;
  }
  for (const v of S.villagers) {
    if (!vis(v.x, v.y)) continue;
    if (v.think) drawBubble(ctx, t, "think", v.x + 12, v.y - 48, v.think.life);
    if (v.emote) { ctx.save(); ctx.translate(v.x - 12, v.y - 46); drawBubble(ctx, t, v.emote.type, 0, 0, v.emote.life / 1.4); ctx.restore(); }
    if (v.chatPartner !== null && v.state === "chat") { /* bubbles come from S.social */ }
    // name labels for the selected villager and neighbours
    if (v.id === S.selectedVillagerId || showNames || v.id === hover) {
      ctx.font = "700 10px 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif"; ctx.textAlign = "center";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(30,24,16,0.7)"; ctx.strokeText(v.name, v.x, v.y - 42); ctx.fillStyle = v.id === S.selectedVillagerId ? "#fde68a" : "#fff8e7"; ctx.fillText(v.name, v.x, v.y - 42);
    }
  }
  // 7. night tint, fireflies, weather
  if (night) {
    const f = nightStrength(S);
    ctx.fillStyle = `rgba(18,26,54,${f * 0.5})`; ctx.fillRect(vx0 - 100, vy0 - 100, vx1 - vx0 + 200, vy1 - vy0 + 200);
    // warm lantern glows carved out with 'lighter'
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const b of S.buildings) {
      if (b.type === "windmill" || b.type === "kitchen" || b.type === "cottage" || b.type === "barn" || b.type === "greenhouse") {
        const gx = b.tx * TILE + b.w * TILE / 2, gy = b.ty * TILE + b.h * TILE * 0.45;
        const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 90); g.addColorStop(0, `rgba(255,190,90,${0.3 * f})`); g.addColorStop(1, "rgba(255,190,90,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, 90, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const d of S.decor) if (d.light && !d.constructing) { const gx = centerOfT(d.tx), gy = centerOfT(d.ty) - 26; const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, 70); g.addColorStop(0, `rgba(255,214,120,${0.42 * f})`); g.addColorStop(1, "rgba(255,214,120,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, 70, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  } else if (isDusk(S)) { ctx.fillStyle = "rgba(255,140,80,0.08)"; ctx.fillRect(vx0 - 100, vy0 - 100, vx1 - vx0 + 200, vy1 - vy0 + 200); }
  if (night || isDusk(S)) {
    for (const ff of S.fireflies) { if (!vis(ff.x, ff.y)) continue; const a = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + ff.p)); ctx.fillStyle = `rgba(250,240,120,${a})`; ctx.beginPath(); ctx.arc(ff.x, ff.y, 1.8, 0, Math.PI * 2); ctx.fill(); const g = ctx.createRadialGradient(ff.x, ff.y, 0, ff.x, ff.y, 9); g.addColorStop(0, `rgba(250,240,120,${0.35 * a})`); g.addColorStop(1, "rgba(250,240,120,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ff.x, ff.y, 9, 0, Math.PI * 2); ctx.fill(); }
  }
  drawWeather(ctx, S, cam, vx0, vx1, vy0, vy1, t);
  // selection markers for sites with no builder
  for (const s of S.sites) if (s.phase === "build" && s.builderId === null && Math.sin(t * 5) > 0) { const sx = s.tx * TILE + s.w * TILE / 2, sy = s.ty * TILE - 16; ctx.fillStyle = "#fde68a"; ctx.strokeStyle = "#b45309"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(sx, sy + 8); ctx.lineTo(sx - 6, sy - 4); ctx.lineTo(sx + 6, sy - 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
/* ---------- time helpers (mirror engine's timeOfDay) ---------- */
function hourOf(S: GameState) { return S.timeMin / 60; }
export function isDusk(S: GameState) { const h = hourOf(S); return (h >= 17.5 && h < 19) || (h >= 5 && h < 6.5); }
export function isDark(S: GameState) { const h = hourOf(S); return h >= 19 || h < 5; }
function nightStrength(S: GameState) { const h = hourOf(S); if (h >= 20 || h < 4.5) return 1; if (h >= 19) return 0.55 + (h - 19) * 0.45; if (h < 5.5) return 0.55 + (5.5 - h) * 0.9; return Math.max(0, 1 - Math.abs(h - 19) * 1.2); }
function drawWeather(ctx: Ctx, S: GameState, cam: Cam, x0: number, x1: number, y0: number, y1: number, t: number) {
  const W = S.weather, { w, h, zoom } = cam;
  if (W === "Rain" || W === "Storm") {
    const n = W === "Storm" ? 150 : 80, wind = W === "Storm" ? -14 : -6;
    ctx.strokeStyle = W === "Storm" ? "rgba(190,215,255,0.42)" : "rgba(200,225,255,0.35)"; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sx = (((i * 137.5 + t * (300 + i % 7 * 20) * wind * 0.01) % w) + w) % w, sy = ((i * 91.7 + t * (420 + i % 5 * 30)) % h);
      const wx = cam.x + (sx - w / 2) / zoom, wy = cam.y + (sy - h / 2) / zoom;
      ctx.moveTo(wx, wy); ctx.lineTo(wx - wind * 0.6, wy + 14);
    }
    ctx.stroke();
    if (W === "Storm" && Math.sin(t * 0.7) > 0.985) { ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
  } else if (W === "Snow") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 90; i++) {
      const sx = (((i * 173.3 + Math.sin(t + i) * 30 + t * 18) % w) + w) % w, sy = ((i * 97.1 + t * (50 + i % 4 * 12)) % h);
      const wx = cam.x + (sx - w / 2) / zoom, wy = cam.y + (sy - h / 2) / zoom;
      ctx.beginPath(); ctx.arc(wx, wy, 1.2 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (W === "Blossom") {
    ctx.fillStyle = "rgba(249,168,212,0.85)";
    for (let i = 0; i < 40; i++) {
      const sx = (((i * 211.3 + t * (26 + i % 5 * 6)) % w) + w) % w, sy = ((i * 67.1 + t * (30 + i % 3 * 10) + Math.sin(t * 2 + i) * 12) % h);
      const wx = cam.x + (sx - w / 2) / zoom, wy = cam.y + (sy - h / 2) / zoom;
      ctx.save(); ctx.translate(wx, wy); ctx.rotate(t + i); ctx.beginPath(); ctx.ellipse(0, 0, 2.8, 1.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
}
/* ---------- small helpers for React: draw an item / specimen icon onto a canvas ---------- */
export function drawIcon(ctx: Ctx, size: number, icon: { kind: "item"; itemId: string } | { kind: "specimen"; spec: string; id: string; color?: string; color2?: string } | { kind: "crop"; cropId: string } | { kind: "role"; roleId: string; color: string; label: string } | { kind: "icon"; name: string } | { kind: "chips" }, t = 0) {
  ctx.clearRect(0, 0, size, size);
  const c = size / 2;
  if (icon.kind === "item" && (icon.itemId === "chicken" || icon.itemId === "cow" || icon.itemId === "sheep" || icon.itemId === "pig" || icon.itemId === "beehive")) {
    const spr = animalSprite(icon.itemId, false); const k = size * 1.25 / ANIMAL_SPRITE;
    ctx.drawImage(spr, c - ANIMAL_SPRITE * k / 2, c - ANIMAL_SPRITE * k * 0.6, ANIMAL_SPRITE * k, ANIMAL_SPRITE * k);
  }
  else if (icon.kind === "item") drawItem(ctx, icon.itemId, c, c, size * 0.86);
  else if (icon.kind === "specimen") drawSpecimen(ctx, icon.spec, icon.id, c, c, size * 0.8, t, icon.color, icon.color2);
  else if (icon.kind === "role") {
    ctx.fillStyle = icon.color; ctx.beginPath(); ctx.arc(c, c, size * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(size * 0.4)}px 'Fraunces', Georgia, serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(icon.label.slice(0, 1), c, c + 1);
  } else if (icon.kind === "chips") { ctx.fillStyle = "#f59e0b"; ctx.strokeStyle = "#92400e"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c, c, size * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#92400e"; ctx.font = `800 ${Math.round(size * 0.34)}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("+", c, c + 1); }
  else { ctx.fillStyle = "#f4efe6"; ctx.strokeStyle = "#8a6238"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c, c, size * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#8a6238"; ctx.font = `800 ${Math.round(size * 0.3)}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("★", c, c + 1); }
  void t;
}
/** Small portrait of a villager for cards & lists. */
export function drawAvatar(ctx: Ctx, size: number, role: { color: string; hat: string }, id: number, t = 0) {
  ctx.clearRect(0, 0, size, size);
  ctx.save(); ctx.translate(size / 2 - 2, size * 0.72); ctx.scale(size / 42, size / 42);
  const fake = { id, color: role.color, roleObj: { ...role, id: "", label: "", swims: false }, roleLabel: "", role: "", name: "", x: 0, y: 0, tx: 0, ty: 0, state: "idle", activity: "", altRole: null, altLeft: 0, task: null, hobbyIds: [], activeHobby: null, hobbyTimer: 0, hobbyTarget: null, findsCount: 0, timer: 0, carrying: null, haulDest: null, targetRef: null, hunger: 100, energy: 100, social: 100, mood: 100, like: "", want: "", friends: {}, emote: null, hop: 0, facing: 1, swims: false, water: false, bubble: 0, wet: 0, socialCd: 0, club: 0, chatPartner: null, chatT: 0, socialPrev: "idle", reflectCd: 0, ledgeT: 0, fishT: 0, fishCd: 0, sleepT: 0, buildT: 0, hammerT: 0, curIdle: null, route: [], routeI: 0, routeT: 0, fpx: 0, fpy: 0, fishItem: null, think: null, diveWait: 0, wasWater: false } as unknown as Villager;
  drawVillagerShape(ctx, fake, 0, 0, t, false, false);
  ctx.restore();
}
/** Draw a building preview for a draft card. */
export function drawBuildingIcon(ctx: Ctx, size: number, S: GameState, defId: string, t = 0) {
  ctx.clearRect(0, 0, size, size);
  if (defId === "mill_slot" || defId === "speed_blades") { ctx.save(); ctx.translate(size / 2, size / 2); drawDecorShape(ctx, S, "display_stand", 0, 8); ctx.restore(); return; }
  ctx.save(); ctx.translate(size / 2 - 20, size / 2 + 18); ctx.scale(0.9, 0.9);
  drawBuildingShape(ctx, S, defId, -20, -34, 40, 38, undefined, t);
  ctx.restore();
}