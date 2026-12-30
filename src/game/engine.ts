import { millOf } from "./data";
/*
 * Breezevale — headless game engine (part 1: state, world, villagers, tasks).
 * Part 2 (applyDraft, tick, update) lives in engine-run.ts and is merged in index.ts.
 */
import {
  ANIMALS, BLESSINGS, BUILDINGS_DRAFT, CARVINGS_DEF, CROPS, DREAM_HOBBIES, FISHING_DEF, FISH_NAMES, FLORA_DEF,
  FOSSILS_DEF, HOBBIES, INSECTS_DEF, ITEMS, KITCHEN_DISHES, LIKES_POOL, MILL_RECIPES, ROLES, SEASONS, SEASON_DAYS,
  SEASON_PALETTE, STARS_DEF, TILE, TILE_TYPE, VILLAGER_NAMES, WANTS_POOL, WEATHER_INFO, WILD_ANIMALS_DEF,
  WILD_PLANTS_DEF, hobbyLabel, type BuildingDef, type RecipeDef, type RoleDef, type Season, type SpecimenDef,
  type TileType, type Weather,
} from "./data";
export const COLS = 30;
export const ROWS = 20;
export const WORLD_W = COLS * TILE;
export const WORLD_H = ROWS * TILE;
export const GAME_VERSION = 5;
export type Overlay = "water" | "campfire" | "pier" | "plaza" | "decor" | "door" | null;
export type BlockKind = "building" | "site" | "decor" | "water" | "solid" | "pier" | "pantry" | null;
export type Vec = { x: number; y: number };
export type DestKind = "windmill" | "kitchen" | "pantry" | "site";
export interface Dest extends Vec { kind: DestKind; id?: number }
export type JobKind = "farm" | "lumber" | "mine" | "fish" | "forage" | "tend" | "cook" | "mill" | "build";
export type ActivityKind = "beach" | "plaza" | "campfire" | "bench" | "well" | "pier" | "greenhouse";
export type Tod = "dawn" | "day" | "dusk" | "night";
export interface Cell { t: TileType; overlay: Overlay; ref: number; block: BlockKind }
export interface Tree { id: number; tx: number; ty: number; kind: "pine" | "oak" | "birch"; stump: boolean; regrow: number; hp: number; shake: number; seed: number }
export interface WildPlant { id: number; tx: number; ty: number; item: string; name: string; seasons: string[]; ripe: boolean; regrow: number; regrowMax: number; seed: number }
export interface Wildflower { x: number; y: number; cIdx: number }
export interface Prop { x: number; y: number; kind: "moss_stone" | "log" | "reeds" }
export interface LilyPad { x: number; y: number; r: number; flower: boolean }
export interface Node { id: number; tx: number; ty: number; kind: string; hp: number; maxHp: number; shake: number; respawn: number }
export interface Crop { id: number; tx: number; ty: number; cropId: string; stage: number; growth: number; watered: boolean }
export interface Building { id: number; type: string; name: string; tx: number; ty: number; w: number; h: number; door: Vec; color?: string; angle: number }
export interface Site {
  id: number; type: number; tx: number; ty: number; w: number; h: number;
  phase: "deliver" | "build"; need: Record<string, number>; have: Record<string, number>;
  progress: number; buildTime: number; builderId: number | null; retryT: number;
}
export interface Decor {
  id: number; type: string; name: string; tx: number; ty: number; light: boolean; scale: number;
  constructing: boolean; progress: number; buildTime: number; builderId: number | null; done: boolean; retryT: number;
}
export interface Animal { id: number; type: string; name: string; produce: string; cd: number; timer: number; ready: boolean; x: number; y: number; tx: number; ty: number; hop: number; wanderT: number; facing: number }
export interface Critter { id: number; cat: "insects" | "wildlife"; def: SpecimenDef; x: number; y: number; vx: number; vy: number; life: number; hop: number; turnT: number; caught?: boolean }
export interface FishJump { id: number; x: number; y: number; item: string; t: number; dur: number; dir: number; got: boolean }
export interface FisherSpot { tx: number; ty: number; dir: number; pier: boolean }
export interface SocialMsg { key: number; text: string; x: number; y: number; ttl: number; t: number; dur: number; kind: "greet" | "chat" | "think" | "learn" }
export type VState =
  | "idle" | "work" | "haul" | "siteDeliver" | "build" | "construct" | "forage" | "fish"
  | "eat" | "sleep" | "sleeping" | "hobby" | "greet" | "chat" | "ledge";
export interface IdlePoint extends Vec { kind: ActivityKind; id?: number; t: number; cap: number }
export interface Villager {
  id: number; name: string; role: string; roleLabel: string; roleObj: RoleDef; color: string;
  x: number; y: number; tx: number; ty: number;
  state: VState; activity: string;
  altRole: string | null; altLeft: number;
  task: string | null;
  hobbyIds: string[]; activeHobby: string | null; hobbyTimer: number; hobbyTarget: Critter | null;
  findsCount: number; timer: number;
  carrying: string | null; haulDest: Dest | null; targetRef: WildPlant | null;
  hunger: number; energy: number; social: number; mood: number;
  like: string; want: string; friends: Record<number, number>;
  emote: { type: string; life: number } | null;
  hop: number; facing: number; swims: boolean; water: boolean; bubble: number; wet: number;
  socialCd: number; club: number; chatPartner: number | null; chatT: number; socialPrev: VState;
  reflectCd: number; ledgeT: number; fishT: number; fishCd: number; sleepT: number;
  buildT: number; hammerT: number; curIdle: IdlePoint | null;
  route: number[]; routeI: number; routeT: number;
  fpx: number; fpy: number; fishItem: string | null;
  think: { text: string; life: number } | null;
  diveWait: number; wasWater: boolean;
  buildRest?: number;
  sleepCap?: number;
  workT?: number;
  harvestExtra?: string | null;
}
export interface DraftChoice {
  cat: string; title: string; desc: string; chips: number;
  icon: { kind: "role"; roleId: string } | { kind: "item"; itemId: string } | { kind: "specimen"; spec: string; id: string } | { kind: "icon"; name: string } | { kind: "chips" };
  data:
    | { cat: "villager"; roleId: string; name: string }
    | { cat: "animal"; animalId: string }
    | { cat: "crop"; cropId: string }
    | { cat: "mill_recipe"; recipeId: string }
    | { cat: "dish"; dishId: string }
    | { cat: "fishing" }
    | { cat: "building"; defIndex: number }
    | { cat: "blessing"; blIndex: number }
    | { cat: "chips" };
}
export interface GameState {
  rng: () => number;
  version: number;
  second: number;
  chips: number;
  day: number; timeMin: number; speed: number; paused: boolean;
  season: Season; weather: Weather; weatherTimer: number; windBoostTimer: number;
  draftTimer: number; draftDuration: number; draftReady: boolean; draftOpen: boolean; draftChoices: DraftChoice[]; draftsPicked: number;
  grid: Cell[][];
  trees: Tree[]; wildPlants: WildPlant[]; wildflowers: Wildflower[]; props: Prop[]; lilyPads: LilyPad[];
  nodes: Node[]; crops: Crop[]; decor: Decor[]; buildings: Building[]; sites: Site[]; animals: Animal[];
  villagers: Villager[]; critters: Critter[]; fishJumps: FishJump[];
  puddles: { x: number; y: number; rx: number; ry: number }[];
  ripples: { x: number; y: number; r: number; maxR: number; life: number; maxLife: number }[];
  particles: { x: number; y: number; vx: number; vy: number; r: number; color: string; life: number; maxLife: number; grav: number }[];
  floaters: { x: number; y: number; text: string; color: string; life: number; maxLife: number }[];
  fireflies: { x: number; y: number; vx: number; vy: number; p: number }[];
  social: SocialMsg[];
  feed: { msg: string; t: number }[];
  timers: { label: string; x: number; y: number; frac: number; color: string }[];
  collection: Record<string, Record<string, number>>;
  unlockedCrops: string[]; unlockedMill: string[]; unlockedDishes: string[];
  resources: Record<string, number>;
  windmill: { tx: number; ty: number; slots: number; maxSlots: number; sailSpeedBonus: number; sailAngle: number; jobs: { recipeId: string; progress: number; duration: number }[]; outputs: { itemId: string }[]; auxMills: { tx: number; ty: number; color: string; angle: number }[] };
  kitchen: { tx: number; ty: number; job: { dishId: string; progress: number; duration: number } | null };
  pantryCrate: { tx: number; ty: number };
  campfire: { tx: number; ty: number };
  barn: { tx: number; ty: number; w: number; h: number };
  plaza: { tx: number; ty: number };
  fisherSpots: FisherSpot[];
  pierDir: Vec;
  critterSpawnT: number; fishJumpT: number;
  uid: number; socialUid: number;
  toastMsg: string; toastTimer: number;
  soundQ: string[];
  selectedVillagerId: number | null; hoveredVillagerId: number | null;
}
/* ---------- helpers ---------- */
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
export const tileOf = (w: number) => Math.floor(w / TILE);
export const centerOfT = (t: number) => t * TILE + TILE / 2;
export const itemName = (id: string) => ITEMS[id]?.name ?? id;
export const roleById = (id: string): RoleDef => ROLES.find((r) => r.id === id) ?? ROLES[0];
export const millRecipe = (id: string | null | undefined) => MILL_RECIPES.find((r) => r.id === id);
export const dishRecipe = (id: string | null | undefined) => KITCHEN_DISHES.find((r) => r.id === id);
export const buildingDef = (i: number): BuildingDef => BUILDINGS_DRAFT[i];
export const costText = (need: Record<string, number>) => Object.entries(need).map(([k, v]) => `${v} ${itemName(k)}`).join(" + ");
export const ROLE_JOB: Record<string, { kind: JobKind; label: string }> = {
  farmer: { kind: "farm", label: "Farmer" }, lumberjack: { kind: "lumber", label: "Lumberjack" }, miner: { kind: "mine", label: "Miner" },
  fisher: { kind: "fish", label: "Fisher" }, forager: { kind: "forage", label: "Forager" }, herbalist: { kind: "forage", label: "Forager" },
  beekeeper: { kind: "forage", label: "Forager" }, shepherd: { kind: "tend", label: "Shepherd" }, chef: { kind: "cook", label: "Chef" },
  baker: { kind: "cook", label: "Chef" }, miller: { kind: "mill", label: "Miller" }, weaver: { kind: "mill", label: "Miller" },
  builder: { kind: "build", label: "Builder" },
  gardener: { kind: "farm", label: "Farmer" }, carpenter: { kind: "build", label: "Builder" }, blacksmith: { kind: "mill", label: "Miller" }, brewer: { kind: "cook", label: "Chef" },
};
export const jobOf = (role: string): { kind: JobKind; label: string } => ROLE_JOB[role] ?? { kind: "farm", label: "Villager" };
const SWIM_ROLES = new Set(["fisher"]);
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = <T,>(rng: () => number, arr: T[]): T => arr[Math.floor(rng() * arr.length)];
const GREETS = ["Morning, {n}!", "Hello, {n}!", "How's it going, {n}?", "Nice day, isn't it?", "Hey, {n}!", "Good to see you, {n}!", "Lovely breeze today, {n}."];
const CHATS = ["Want to try my {w}?", "Let's make {w} tonight!", "I'd love some {w}.", "Have you tried {w}?", "I'm saving up for {w}.", "The {w} looks wonderful."];
const CHAT_REPLIES = ["Sounds lovely!", "Let's do it!", "Ha! Same here.", "I'd love {w}!", "Let's go see the {w}.", "Maybe after the harvest."];
const THINKS = ["Mmm, {w}...", "Could go for {w}.", "I'd love {w}.", "Maybe {w} tonight."];
export const isLantern = (like: string) => like === "Lantern Glow" || like === "Starry Skies";
export const isBeachLover = (like: string) => like === "River Breeze" || like === "Rainy Days";
export const isHomebody = (like: string) => like === "Campfire Songs" || like === "Warm Bread";
export const isFloraLover = (like: string) => like === "Wildflowers";
/* =========================================================
   STATE
   ========================================================= */
export function createEmptyState(rng: () => number = Math.random, seed = 1): GameState {
  void seed;
  const res: Record<string, number> = {};
  Object.keys(ITEMS).forEach((k) => (res[k] = 0));
  res["berries"] = 2; res["bread"] = 1; res["wood"] = 3; res["stone"] = 2;
  const startSeason = pick(rng, [...SEASONS]);
  const startWeather = pick(rng, SEASON_PALETTE[startSeason].weatherBias);
  return {
    rng, version: 1, second: 0, chips: 3, day: 1, timeMin: 7 * 60 + 30, speed: 1, paused: false,
    season: startSeason, weather: startWeather, weatherTimer: 70 + rng() * 40, windBoostTimer: 0,
    draftTimer: 26, draftDuration: 26, draftReady: false, draftOpen: false, draftChoices: [], draftsPicked: 0,
    grid: [], trees: [], wildPlants: [], wildflowers: [], props: [], lilyPads: [], nodes: [], crops: [], decor: [], buildings: [],
    sites: [], animals: [], villagers: [], critters: [], fishJumps: [], puddles: [], ripples: [], particles: [],
    floaters: [], fireflies: [], social: [], feed: [], timers: [],
    collection: { insects: {}, wildlife: {}, flora: {}, fossils: {}, carvings: {}, stars: {}, fish: {} },
    unlockedCrops: ["wheat"], unlockedMill: ["flour", "planks"], unlockedDishes: ["campfire_toast", "berry_compote"], resources: res,
    windmill: { tx: 12, ty: 5, slots: 3, maxSlots: 6, sailSpeedBonus: 1, sailAngle: 0, jobs: [], outputs: [], auxMills: [] },
    kitchen: { tx: 17, ty: 5, job: null }, pantryCrate: { tx: 12, ty: 12 }, campfire: { tx: 14, ty: 11 },
    barn: { tx: 17, ty: 13, w: 5, h: 4 }, plaza: { tx: 14, ty: 10 }, fisherSpots: [], pierDir: { x: centerOfT(14) + TILE, y: centerOfT(10) },
    critterSpawnT: 0.5, fishJumpT: 5, uid: 1, socialUid: 1, toastMsg: "", toastTimer: 0, soundQ: [],
    selectedVillagerId: null, hoveredVillagerId: null,
  };
}
export function logEvent(S: GameState, msg: string) {
  S.feed.unshift({ msg, t: S.second });
  if (S.feed.length > 40) S.feed.pop();
  S.version++;
}
export function sfx(S: GameState, name: string) { if (S.soundQ.length < 12) S.soundQ.push(name); }
export function showToast(S: GameState, msg: string) { S.toastMsg = msg; S.toastTimer = 2.8; S.version++; }
export function totalDiscovered(S: GameState) {
  let n = 0; Object.values(S.collection).forEach((c) => (n += Object.keys(c).length)); return n;
}
export function recordDiscovery(S: GameState, cat: string, def: { id: string; name: string; rarity?: string }, v?: Villager | null) {
  const bag = S.collection[cat] ?? (S.collection[cat] = {});
  const first = !bag[def.id];
  bag[def.id] = (bag[def.id] || 0) + 1;
  if (v) { v.findsCount++; v.mood = Math.min(100, v.mood + (def.rarity === "Rare" ? 18 : 10)); }
  if (first) { sfx(S, "find"); showToast(S, `Discovered: ${def.name}`); logEvent(S, `${v ? v.name : "Village"} found ${def.name}`); }
  S.version++;
}
export function addParticles(S: GameState, x: number, y: number, color: string, count = 7, speed = 58, grav = 85) {
  for (let i = 0; i < count; i++) {
    const a = S.rng() * Math.PI * 2, sp = (0.35 + S.rng() * 0.7) * speed;
    S.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 16, r: 1.6 + S.rng() * 2.4, color, life: 0.45 + S.rng() * 0.3, maxLife: 0.75, grav });
  }
  if (S.particles.length > 260) S.particles.splice(0, S.particles.length - 260);
}
export function addRipple(S: GameState, x: number, y: number, maxR = 16) {
  S.ripples.push({ x, y, r: 2, maxR, life: 0.85, maxLife: 0.85 });
  if (S.ripples.length > 80) S.ripples.shift();
}
export function addFloater(S: GameState, x: number, y: number, text: string, color = "#2f2a22") {
  S.floaters.push({ x, y, text, color, life: 1.5, maxLife: 1.5 });
  if (S.floaters.length > 40) S.floaters.shift();
}
function say(S: GameState, text: string, x: number, y: number, kind: SocialMsg["kind"] = "chat", dur = 3.6) {
  S.social.push({ key: S.socialUid++, text, x, y, ttl: dur, t: 0, dur, kind });
  if (S.social.length > 8) S.social.shift();
}
/* =========================================================
   WORLD GENERATION
   ========================================================= */
function makeGrid(): Cell[][] {
  const g: Cell[][] = [];
  for (let y = 0; y < ROWS; y++) { const row: Cell[] = []; for (let x = 0; x < COLS; x++) row.push({ t: TILE_TYPE.GRASS, overlay: null, ref: -1, block: null }); g.push(row); }
  return g;
}
const inB = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const cellAt = (S: GameState, x: number, y: number): Cell | null => (inB(x, y) ? S.grid[y][x] : null);
export function canSwimHere(S: GameState) { return !(S.season === "Winter" && S.weather !== "Rain"); }
function setOverlay(S: GameState, x: number, y: number, overlay: Overlay, block: BlockKind, ref = -1) {
  const c = cellAt(S, x, y); if (!c) return;
  c.overlay = overlay; c.block = block; c.ref = ref;
}
function blockRect(S: GameState, tx: number, ty: number, w: number, h: number, kind: BlockKind) {
  for (let y = ty; y < ty + h; y++) for (let x = tx; x < tx + w; x++) {
    const c = cellAt(S, x, y);
    if (c && c.t !== TILE_TYPE.WATER && c.block !== "pier" && c.block !== "solid" && c.block !== "pantry") { c.block = kind; c.overlay = null; }
  }
}
export function generateWorld(S: GameState) {
  const rng = S.rng;
  S.grid = makeGrid(); S.trees = []; S.wildPlants = []; S.wildflowers = []; S.props = []; S.lilyPads = []; S.nodes = []; S.crops = []; S.decor = [];
  S.buildings = []; S.sites = []; S.animals = []; S.villagers = []; S.critters = []; S.fishJumps = []; S.puddles = []; S.ripples = [];
  S.particles = []; S.floaters = []; S.social = []; S.feed = []; S.timers = []; S.fisherSpots = [];
  S.windmill.jobs = []; S.windmill.outputs = []; S.windmill.auxMills = []; S.kitchen.job = null; S.uid = 1; S.socialUid = 1;
  S.windmill.slots = 3; S.windmill.sailSpeedBonus = 1; S.windmill.sailAngle = 0; S.day = 1; S.timeMin = 7 * 60 + 30; S.chips = 3;
  S.draftsPicked = 0; S.draftReady = false; S.draftOpen = false; S.draftChoices = []; S.draftTimer = S.draftDuration; S.speed = 1; S.second = 0;
  for (const k of Object.keys(S.collection)) S.collection[k] = {};
  S.unlockedCrops = ["wheat"]; S.unlockedMill = ["flour", "planks"]; S.unlockedDishes = ["campfire_toast", "berry_compote"];
  for (const k of Object.keys(S.resources)) S.resources[k] = 0;
  S.resources["berries"] = 2; S.resources["bread"] = 1; S.resources["wood"] = 3; S.resources["stone"] = 2;
  S.season = pick(rng, [...SEASONS]);
  S.weather = pick(rng, SEASON_PALETTE[S.season].weatherBias);
  S.weatherTimer = 80 + rng() * 40;
  S.selectedVillagerId = null; S.hoveredVillagerId = null; S.toastTimer = 0;
  const G = S.grid;
  const raw = (x: number, y: number, t: TileType) => { if (inB(x, y)) { G[y][x].t = t; G[y][x].overlay = t === TILE_TYPE.WATER ? "water" : null; G[y][x].block = t === TILE_TYPE.WATER ? "water" : null; } };
  // 1. River on one side (never touches the village's centre columns)
  const leftSide = rng() < 0.5;
  const base = leftSide ? 3.5 + rng() * 0.5 : 25.5 + rng() * 0.5;
  const freq = 0.18 + rng() * 0.08, phase = rng() * Math.PI * 2;
  for (let y = 0; y < ROWS; y++) {
    const cx = base + Math.sin(y * freq + phase) * 0.9;
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - cx);
      const zone = leftSide ? x <= 6 : x >= 23;
      if (!zone) continue;
      if (d < 1.3) raw(x, y, TILE_TYPE.WATER);
      else if (d < 2.2 && (leftSide ? x <= 7 : x >= 22)) raw(x, y, TILE_TYPE.SAND);
    }
  }
  for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
    if (G[y][x].t === TILE_TYPE.SAND && (G[y][x - 1].t === TILE_TYPE.WATER || G[y][x + 1].t === TILE_TYPE.WATER) && rng() < 0.14) {
      S.props.push({ x: (x + 0.2 + rng() * 0.25) * TILE, y: (y + 0.85) * TILE, kind: "reeds" });
    }
  }
  // 2. Central plaza
  const px = 14, py = 10;
  S.plaza = { tx: px, ty: py };
  for (let y = py - 2; y <= py + 2; y++) for (let x = px - 3; x <= px + 3; x++) raw(x, y, TILE_TYPE.PLAZA);
  // 3. Quarry opposite the river
  const qx = leftSide ? 25 : 4, qy = 4;
  for (let y = qy - 1; y <= qy + 1; y++) for (let x = qx - 2; x <= qx + 2; x++) {
    if (inB(x, y) && G[y][x].t === TILE_TYPE.GRASS && Math.hypot((x - qx) * 0.8, y - qy) < 2.5) raw(x, y, TILE_TYPE.QUARRY);
  }
  for (const [nx, ny] of [[qx, qy], [qx - 1, qy], [qx + 1, qy], [qx, qy - 1], [qx, qy + 1], [qx - 1, qy + 1]] as const) {
    if (inB(nx, ny) && G[ny][nx].t === TILE_TYPE.QUARRY) {
      const r = rng();
      if (r < 0.92) S.nodes.push({ id: S.uid++, tx: nx, ty: ny, kind: r < 0.3 ? "stone" : r < 0.54 ? "stone" : r < 0.7 ? "copper_ore" : r < 0.84 ? "silver_ore" : r < 0.94 ? "gold_ore" : "gem", hp: 3, maxHp: 3, shake: 0, respawn: 0 });
    }
  }
  // 4. Core buildings
  S.windmill = { ...S.windmill, tx: px - 2, ty: py - 5, slots: 3, sailSpeedBonus: 1, jobs: [], outputs: [], auxMills: [] };
  S.kitchen = { tx: px + 2, ty: py - 5, job: null };
  S.pantryCrate = { tx: px - 2, ty: py + 2 };
  S.campfire = { tx: px, ty: py + 1 };
  S.barn = { tx: 17, ty: py + 3, w: 5, h: 4 };
  const mk = (type: string, name: string, tx: number, ty: number, w = 2, h = 2): Building => {
    const b: Building = { id: S.uid++, type, name, tx, ty, w, h, door: { x: centerOfT(tx + 1), y: (ty + h) * TILE + 12 }, angle: 0 };
    S.buildings.push(b); return b;
  };
  mk("windmill", "Grand Windmill", S.windmill.tx, S.windmill.ty);
  mk("kitchen", "Kitchen", S.kitchen.tx, S.kitchen.ty);
  mk("cottage", "Cottage", px - 7, py - 5);
  mk("cottage", "Cottage", px - 7, py + 1);
  mk("barn", "Barn", S.barn.tx, S.barn.ty, 2, 2);
  for (let y = py + 3; y < py + 6; y++) for (let x = px - 6; x < px - 2; x++) {
    if (inB(x, y) && G[y][x].t === TILE_TYPE.GRASS) {
      raw(x, y, TILE_TYPE.SOIL);
      S.crops.push({ id: S.uid++, tx: x, ty: y, cropId: "wheat", stage: (x + y) % 3 + 1, growth: 0.35, watered: true });
    }
  }
  for (let y = S.barn.ty; y < S.barn.ty + S.barn.h; y++) for (let x = S.barn.tx; x < S.barn.tx + S.barn.w; x++) if (G[y][x].t !== TILE_TYPE.WATER) raw(x, y, TILE_TYPE.PASTURE);
  for (const b of S.buildings) blockRect(S, b.tx, b.ty, b.w, b.h, "building");
  setOverlay(S, px, py + 1, "campfire", "solid");
  setOverlay(S, S.pantryCrate.tx, S.pantryCrate.ty, "plaza", "pantry");
  // 5. Paths: bridges across the river at py (through the plaza row), lanes up to the quarry and down to the farm
  const put = (x: number, y: number) => {
    const c = cellAt(S, x, y);
    if (!c || c.block) return;
    if (c.t === TILE_TYPE.WATER) { c.t = TILE_TYPE.BRIDGE; c.overlay = null; c.block = null; }
    else if (c.t === TILE_TYPE.GRASS || c.t === TILE_TYPE.SAND || c.t === TILE_TYPE.QUARRY) c.t = TILE_TYPE.PATH;
  };
  const carveH = (x0: number, x1: number, y: number, rows = 1) => { const s = Math.sign(x1 - x0); for (let x = x0; x !== x1 + s; x += s) for (let o = 0; o < rows; o++) put(x, y + o); };
  const carveV = (x: number, y0: number, y1: number, cols = 1) => { const s = Math.sign(y1 - y0); for (let y = y0; y !== y1 + s; y += s) for (let o = 0; o < cols; o++) put(x + o, y); };
  carveH(px - 4, 0, py, 1);
  carveH(px + 4, COLS - 1, py, 1);
  carveV(px + 4, py - 2, qy + 2, 1);
  carveH(px + 4, qx, qy + 2, 1);
  carveV(px - 4, py + 2, py + 7, 1);
  carveH(px - 4, px - 6, py + 7, 1);
  carveH(px - 4, px + 2, py - 4, 1);
  carveV(px - 3, py - 4, py - 2, 2);
  // 6. Forest, flowers, moss, logs
  const nearPathOrStruct = (x: number, y: number) => {
    for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) {
      const c = cellAt(S, xx, yy);
      if (!c || c.block || c.t === TILE_TYPE.PATH || c.t === TILE_TYPE.BRIDGE || c.t === TILE_TYPE.PLAZA) return true;
    }
    return false;
  };
  const tKinds: Tree["kind"][] = ["pine", "oak", "birch"];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const c = G[y][x];
    if (c.t !== TILE_TYPE.GRASS || c.block || c.overlay || nearPathOrStruct(x, y)) continue;
    const dc = Math.hypot(x - px, y - py);
    const edge = x < 3 || x > COLS - 4 || y < 3 || y > ROWS - 4;
    if (dc > 6.5 && rng() < (edge ? 0.5 : 0.09)) S.trees.push({ id: S.uid++, tx: x, ty: y, kind: pick(rng, tKinds), stump: false, regrow: 0, hp: 3, shake: 0, seed: rng() * 10 });
    else if (dc > 3.2 && rng() < 0.1) S.wildflowers.push({ x: (x + 0.25 + rng() * 0.5) * TILE, y: (y + 0.3 + rng() * 0.5) * TILE, cIdx: Math.floor(rng() * 4) });
    else if (dc > 4.5 && rng() < 0.035) S.props.push({ x: (x + 0.5) * TILE, y: (y + 0.6) * TILE, kind: rng() < 0.55 ? "moss_stone" : "log" });
  }
  // 7. Piers: a water tile next to the bank becomes a walkable plank cell (not water).
  for (let y = 3; y < ROWS - 2; y++) {
    if (rng() > 0.32) continue;
    for (let x = 1; x < COLS - 1; x++) {
      const c = G[y][x];
      if (c.t !== TILE_TYPE.SAND || c.block) continue;
      let dir = 0;
      if (G[y][x + 1]?.t === TILE_TYPE.WATER && G[y][x + 1].overlay === "water") dir = 1;
      else if (G[y][x - 1]?.t === TILE_TYPE.WATER && G[y][x - 1].overlay === "water") dir = -1;
      if (!dir) continue;
      const wx = x + dir;
      const wc = cellAt(S, wx, y)!;
      if (!wc || wc.t !== TILE_TYPE.WATER || wc.overlay !== "water") continue;
      wc.t = TILE_TYPE.PLAZA; wc.overlay = "pier"; wc.block = "pier"; wc.ref = S.fisherSpots.length;
      S.fisherSpots.push({ tx: wx, ty: y, dir: -dir, pier: true });
      break;
    }
  }
  if (!S.fisherSpots.length) {
    outer: for (let y = 2; y < ROWS - 2; y++) for (let x = 1; x < COLS - 1; x++) {
      if (G[y][x].t !== TILE_TYPE.BRIDGE) continue;
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
        const wc = cellAt(S, x + dx, y + dy);
        if (wc && wc.t === TILE_TYPE.WATER && wc.overlay === "water") {
          wc.t = TILE_TYPE.PLAZA; wc.overlay = "pier"; wc.block = "pier"; wc.ref = 0;
          S.fisherSpots.push({ tx: x + dx, ty: y + dy, dir: 0, pier: true });
          break outer;
        }
      }
    }
  }
  for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
    if (G[y][x].t === TILE_TYPE.WATER && G[y][x].overlay === "water" && rng() < 0.13) S.lilyPads.push({ x: (x + 0.2 + rng() * 0.6) * TILE, y: (y + 0.2 + rng() * 0.6) * TILE, r: 6 + rng() * 3, flower: rng() < 0.35 });
  }
  // 8. Wild edibles
  populateWildEdibles(S);
  // 9. Lanterns & fireflies
  for (const [lx, ly] of [[px - 3, py - 2], [px + 3, py + 2], [px + 4, py - 4]] as const) {
    const c = cellAt(S, lx, ly);
    if (c && !c.block && (c.t === TILE_TYPE.PLAZA || c.t === TILE_TYPE.PATH || c.t === TILE_TYPE.GRASS)) {
      S.decor.push({ id: S.uid++, type: "lantern", name: "Lantern Post", tx: lx, ty: ly, light: true, scale: 1, constructing: false, progress: 1, buildTime: 1, builderId: null, done: true, retryT: 0 });
      c.overlay = "decor"; c.block = "decor"; c.ref = S.decor[S.decor.length - 1].id;
    }
  }
  for (let i = 0; i < 26; i++) S.fireflies.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, vx: (rng() - 0.5) * 16, vy: (rng() - 0.5) * 16, p: rng() * 6 });
  // 10. Animals & critters
  spawnAnimal(S, "chicken");
  for (let i = 0; i < 9; i++) spawnWildCritter(S);
  // 11. Founder (never the builder: builders come with the draft)
  const founderPool = ROLES.filter((r) => r.id !== "builder");
  const f = spawnVillager(S, pick(rng, founderPool).id);
  logEvent(S, `${f.name} (${f.roleLabel}) settled in Breezevale (${S.season}).`);
}
export function populateWildEdibles(S: GameState) {
  const rng = S.rng;
  S.wildPlants = [];
  const used = new Set<string>(S.trees.map((t) => `${t.tx},${t.ty}`));
  for (const p of S.props) if (p.kind === "reeds") used.add(`${tileOf(p.x)},${tileOf(p.y)}`);
  const seasonalPool = WILD_PLANTS_DEF.filter((w) => (w.seasons as string[]).includes(S.season));
  const pool = seasonalPool.length ? seasonalPool : WILD_PLANTS_DEF;
  const count = 24 + Math.floor(rng() * 8);
  let tries = 0;
  while (S.wildPlants.length < count && tries++ < 800) {
    const tx = 1 + Math.floor(rng() * (COLS - 2)), ty = 1 + Math.floor(rng() * (ROWS - 2));
    const key = `${tx},${ty}`;
    if (used.has(key)) continue;
    const c = S.grid[ty][tx];
    if (c.t !== TILE_TYPE.GRASS && c.t !== TILE_TYPE.SAND) continue;
    if (c.block) continue;
    if (nearStructure(S, tx, ty, 1)) continue;
    if (Math.abs(tx - S.plaza.tx) <= 3 && Math.abs(ty - S.plaza.ty) <= 2) continue;
    used.add(key);
    const wp = pick(rng, pool);
    S.wildPlants.push({ id: S.uid++, tx, ty, item: wp.id, name: wp.name, seasons: wp.seasons, ripe: true, regrow: 0, regrowMax: wp.regrow, seed: rng() * 10 });
  }
}
function nearStructure(S: GameState, x: number, y: number, pad: number) {
  for (const b of S.buildings) if (x >= b.tx - pad && x < b.tx + b.w + pad && y >= b.ty - pad && y < b.ty + b.h + pad) return true;
  if (x >= S.barn.tx - pad && x < S.barn.tx + S.barn.w + pad && y >= S.barn.ty - pad && y < S.barn.ty + S.barn.h + pad) return true;
  for (const s of S.sites) if (x >= s.tx - pad && x < s.tx + s.w + pad && y >= s.ty - pad && y < s.ty + s.h + pad) return true;
  return false;
}
export function timeOfDay(S: GameState): Tod {
  const h = S.timeMin / 60;
  if (h >= 20.5 || h < 5.5) return "night";
  if (h >= 17.5) return "dusk";
  if (h < 7.5) return "dawn";
  return "day";
}
export const isNight = (S: GameState) => timeOfDay(S) === "night";
export const isDuskOrNight = (S: GameState) => { const t = timeOfDay(S); return t === "dusk" || t === "night"; };
export const isRain = (S: GameState) => S.weather === "Rain" || S.weather === "Storm";
export function spawnWildCritter(S: GameState) {
  const rng = S.rng;
  const cap = 11 + (S.decor.some((d) => d.type === "bug_garden" && d.done) ? 4 : 0) + (S.decor.some((d) => d.type === "birdhouse" && d.done) ? 3 : 0);
  if (S.critters.length >= cap) return;
  const isBug = rng() < 0.6;
  const cat = isBug ? "insects" : "wildlife";
  const tod = timeOfDay(S);
  const tname = tod === "night" ? "night" : tod === "day" ? "day" : "dusk";
  const basePool = isBug ? INSECTS_DEF : WILD_ANIMALS_DEF;
  const pool = basePool.filter((d) => d.seasons.includes(S.season) && (d.time === "any" || d.time === tname));
  if (!pool.length) return;
  const def = pick(rng, pool);
  for (let k = 0; k < 40; k++) {
    const tx = 1 + Math.floor(rng() * (COLS - 2)), ty = 1 + Math.floor(rng() * (ROWS - 2));
    const c = S.grid[ty][tx];
    if (c.block) continue;
    if (def.hab === "water" && c.t !== TILE_TYPE.WATER) continue;
    if (def.hab === "shore" && c.t !== TILE_TYPE.SAND) continue;
    if (def.hab === "quarry" && c.t !== TILE_TYPE.QUARRY) continue;
    if ((def.hab === "meadow" || def.hab === "forest" || def.hab === "plaza") && c.t !== TILE_TYPE.GRASS && c.t !== TILE_TYPE.PLAZA && c.t !== TILE_TYPE.PATH && c.t !== TILE_TYPE.SOIL && c.t !== TILE_TYPE.PASTURE) continue;
    let x = (tx + 0.5) * TILE, y = (ty + 0.5) * TILE;
    if (def.hab === "meadow" && isBug && rng() < 0.45) {
      const near = S.wildflowers.filter((f) => dist(f.x, f.y, x, y) < TILE * 3);
      if (near.length) { const f = pick(rng, near); x = f.x; y = f.y; }
    }
    S.critters.push({ id: S.uid++, cat, def, x, y, vx: (rng() - 0.5) * 22, vy: (rng() - 0.5) * 22, life: 35 + rng() * 30, hop: rng() * 10, turnT: 1 + rng() * 2 });
    return;
  }
}
export function spawnAnimal(S: GameState, animalId: string) {
  const def = ANIMALS.find((a) => a.id === animalId) ?? ANIMALS[0];
  const b = S.barn;
  const x = (b.tx + 0.8 + S.rng() * (b.w - 1.6)) * TILE, y = (b.ty + 1.3 + S.rng() * (b.h - 2.0)) * TILE;
  S.animals.push({ id: S.uid++, type: def.id, name: def.name, produce: def.produce, cd: def.cd, timer: def.cd * 0.35, ready: false, x, y, tx: x, ty: y, hop: S.rng() * 8, wanderT: 1 + S.rng() * 2, facing: S.rng() < 0.5 ? -1 : 1 });
}
/* =========================================================
   VILLAGERS
   ========================================================= */
export function spawnVillager(S: GameState, roleId: string, forcedName?: string): Villager {
  const rng = S.rng;
  const role = roleById(roleId);
  const used = new Set(S.villagers.map((v) => v.name));
  const names = VILLAGER_NAMES.filter((n) => !used.has(n));
  const name = forcedName && !used.has(forcedName) ? forcedName : pick(rng, names.length ? names : VILLAGER_NAMES);
  const free: Vec[] = [];
  for (let y = S.plaza.ty - 1; y <= S.plaza.ty + 2; y++) for (let x = S.plaza.tx - 2; x <= S.plaza.tx + 2; x++) {
    const c = cellAt(S, x, y); if (c && !c.block) free.push({ x: centerOfT(x), y: centerOfT(y) });
  }
  const spot = free.length ? pick(rng, free) : { x: centerOfT(S.plaza.tx), y: centerOfT(S.plaza.ty) };
  const r = rng();
  const hobbyCount = r < 0.42 ? 0 : r < 0.9 ? 1 : 2;
  const pickedHobbies = [...HOBBIES].sort(() => rng() - 0.5).slice(0, hobbyCount);
  const v: Villager = {
    id: S.uid++, name, role: role.id, roleLabel: role.label, roleObj: role, color: role.color, x: spot.x, y: spot.y, tx: spot.x, ty: spot.y,
    state: "idle", activity: "Arriving", altRole: null, altLeft: 0, task: null,
    hobbyIds: pickedHobbies.map((h) => h.id), activeHobby: null, hobbyTimer: 0, hobbyTarget: null, findsCount: 0, timer: 0.4 + rng() * 0.8,
    carrying: null, haulDest: null, targetRef: null,
    hunger: 78 + Math.floor(rng() * 16), energy: 82 + Math.floor(rng() * 14), social: 70 + Math.floor(rng() * 18), mood: 86,
    like: pick(rng, LIKES_POOL), want: pick(rng, WANTS_POOL), friends: {}, emote: null,
    hop: rng() * 10, facing: rng() < 0.5 ? -1 : 1, swims: role.swims === true || rng() < 0.4, water: false, bubble: 0, wet: 0,
    socialCd: 1 + rng() * 2, club: 0, chatPartner: null, chatT: 0, socialPrev: "idle",
    reflectCd: 2 + rng() * 2, ledgeT: 5 + rng() * 7, fishT: 0, fishCd: 0, sleepT: 0,
    buildT: 0, hammerT: 0, curIdle: null,
    route: [], routeI: 0, routeT: 0, fpx: spot.x, fpy: spot.y, fishItem: null, think: null,
    diveWait: 0, wasWater: false,
  };
  S.villagers.push(v);
  setClub(S, v, S.second);
  return v;
}
export function villagerById(S: GameState, id: number | null): Villager | undefined {
  return id === null ? undefined : S.villagers.find((v) => v.id === id);
}
const isUnlockedMill = (S: GameState, r: RecipeDef) => r.starter || S.unlockedMill.includes(r.id);
const millBuilt = (S: GameState, id: string) => millOf(id) === "windmill" || S.buildings.some((b) => b.type === millOf(id));
const isUnlockedDish = (S: GameState, r: RecipeDef) => r.starter || S.unlockedDishes.includes(r.id);
export function canAfford(S: GameState, req: Record<string, number>) {
  return Object.entries(req).every(([k, v]) => (S.resources[k] ?? 0) >= v);
}
function payReq(S: GameState, req: Record<string, number>) {
  Object.entries(req).forEach(([k, v]) => (S.resources[k] = Math.max(0, (S.resources[k] ?? 0) - v)));
}
export function getWindMult(S: GameState) {
  const wi = WEATHER_INFO[S.weather] ?? WEATHER_INFO.Clear;
  let m = wi.windMult * S.windmill.sailSpeedBonus;
  if (S.windBoostTimer > 0) m *= 1.5;
  return Math.min(3.5, m);
}
export function startMillJob(S: GameState, recipeId: string): boolean {
  if (S.windmill.jobs.length >= S.windmill.slots) return false;
  const r = millRecipe(recipeId);
  if (!r || !isUnlockedMill(S, r) || !millBuilt(S, r.id) || !canAfford(S, r.req)) return false;
  payReq(S, r.req); S.windmill.jobs.push({ recipeId: r.id, progress: 0, duration: r.time });
  sfx(S, "mill"); S.version++; return true;
}
export function startKitchenJob(S: GameState, dishId: string): boolean {
  if (S.kitchen.job) return false;
  const d = dishRecipe(dishId);
  if (!d || !isUnlockedDish(S, d) || !canAfford(S, d.req)) return false;
  payReq(S, d.req); S.kitchen.job = { dishId: d.id, progress: 0, duration: d.time };
  sfx(S, "cook"); S.version++; return true;
}
/* ---------- movement rules ---------- */
export function cellEnterable(S: GameState, tx: number, ty: number, swim: boolean): boolean {
  const c = cellAt(S, tx, ty);
  if (!c) return false;
  switch (c.block) {
    case null: case "pier": return true;
    case "water": return swim;
    default: return false;
  }
}
export function canWalk(S: GameState, x: number, y: number, swimmer: boolean): boolean {
  return cellEnterable(S, tileOf(x), tileOf(y), swimmer);
}
/** Dijkstra flood (4-neighbour) from start cells; water is enterable only when swim=true. */
export function flood(S: GameState, start: number[], swim: boolean): { cost: Float32Array; from: Int32Array } {
  const cost = new Float32Array(COLS * ROWS).fill(Infinity);
  const from = new Int32Array(COLS * ROWS).fill(-1);
  // plain typed-array binary heap: hot path for every route in the game
  const hI = new Int32Array(COLS * ROWS + 8), hC = new Float32Array(COLS * ROWS + 8);
  let hN = 0;
  const push = (i: number, c: number) => {
    let k = hN++;
    while (k > 0) { const p = (k - 1) >> 1; if (hC[p] <= c) break; hI[k] = hI[p]; hC[k] = hC[p]; k = p; }
    hI[k] = i; hC[k] = c;
  };
  const popI = () => {
    const topI = hI[0], topC = hC[0];
    const li = hI[--hN], lc = hC[hN];
    let k = 0;
    for (;;) {
      let m = k * 2 + 1;
      if (m >= hN) break;
      if (m + 1 < hN && hC[m + 1] < hC[m]) m++;
      if (hC[m] >= lc) break;
      hI[k] = hI[m]; hC[k] = hC[m]; k = m;
    }
    hI[k] = li; hC[k] = lc;
    popI.c = topC;
    return topI;
  };
  popI.c = 0;
  for (const s of start) { if (cost[s] > 0) { cost[s] = 0; push(s, 0); } }
  const DIRS = [[1, 0, 1.25], [-1, 0, 1.25], [0, 1, 1.25], [0, -1, 1.25]];
  while (hN > 0) {
    const i = popI(); const c = popI.c;
    if (c > cost[i]) continue;
    const cx = i % COLS, cy = (i - cx) / COLS;
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = ny * COLS + nx;
      const cell = S.grid[ny][nx];
      const blk = cell.block;
      if (blk !== null && blk !== "pier" && !(swim && blk === "water")) continue;
      const nc = c + (cell.t === TILE_TYPE.PATH || cell.t === TILE_TYPE.BRIDGE || cell.t === TILE_TYPE.PLAZA ? 0.8 : blk === "water" ? 1.2 : 1);
      if (nc < cost[ni]) { cost[ni] = nc; from[ni] = i; push(ni, nc); }
    }
  }
  return { cost, from };
}
export function startCells(S: GameState, v: Villager, swim: boolean): number[] {
  const sx = tileOf(clamp(v.x, 0, WORLD_W - 1)), sy = tileOf(clamp(v.y, 0, WORLD_H - 1));
  const start: number[] = [];
  const cur = S.grid[sy][sx];
  if (cellEnterable(S, sx, sy, true) && !(cur.block === "water" && !swim)) start.push(sy * COLS + sx);
  if (!start.length) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, -2], [0, 2], [2, 0], [-2, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
    const nx = sx + dx, ny = sy + dy; if (inB(nx, ny) && cellEnterable(S, nx, ny, swim)) start.push(ny * COLS + nx);
  }
  return start;
}
export function routeTo(S: GameState, v: Villager, goals: Vec[], allowWater: boolean): boolean {
  const swim = allowWater && v.swims && canSwimHere(S);
  const start = startCells(S, v, swim);
  if (!start.length) return false;
  const { cost, from } = flood(S, start, swim);
  let best = -1, bestC = Infinity;
  let bestGoal: Vec | null = null;
  for (const g of goals) {
    const gx = tileOf(clamp(g.x, 0, WORLD_W - 0.01)), gy = tileOf(clamp(g.y, 0, WORLD_H - 0.01));
    const cells: number[] = [];
    if (cellEnterable(S, gx, gy, swim)) cells.push(gy * COLS + gx);
    else for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, -2], [0, 2], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) if (inB(gx + dx, gy + dy) && cellEnterable(S, gx + dx, gy + dy, swim)) cells.push((gy + dy) * COLS + gx + dx);
    for (const c of cells) if (cost[c] < bestC) { bestC = cost[c]; best = c; bestGoal = g; }
  }
  if (best < 0 || bestGoal === null || bestC === Infinity) return false;
  const path: number[] = [];
  for (let c = best; c !== -1; c = from[c]) path.push(c);
  path.reverse();
  v.route = path; v.routeI = 0; v.routeT = 0;
  const onGoal = best % COLS === tileOf(bestGoal.x) && Math.floor(best / COLS) === tileOf(bestGoal.y);
  v.tx = onGoal ? bestGoal.x : centerOfT(best % COLS);
  v.ty = onGoal ? bestGoal.y : centerOfT(Math.floor(best / COLS));
  return true;
}
/* ---------- destinations ---------- */
export const millDrop = (S: GameState): Dest => ({ kind: "windmill", x: centerOfT(S.windmill.tx + 1), y: centerOfT(S.windmill.ty + 2) + 10 });
export const kitchenDrop = (S: GameState): Dest => ({ kind: "kitchen", x: centerOfT(S.kitchen.tx + 1), y: centerOfT(S.kitchen.ty + 2) + 10 });
export const pantryDrop = (S: GameState): Dest => ({ kind: "pantry", x: centerOfT(S.pantryCrate.tx), y: centerOfT(S.pantryCrate.ty) + 30 });
export const barnSpot = (S: GameState): Vec => {
  for (let y = S.barn.ty - 1; y >= S.barn.ty - 2; y--) for (let x = S.barn.tx; x < S.barn.tx + S.barn.w; x++) {
    const c = cellAt(S, x, y); if (c && !c.block) return { x: centerOfT(x), y: centerOfT(y) };
  }
  return { x: centerOfT(S.plaza.tx) + TILE, y: centerOfT(S.plaza.ty) + TILE };
};
export const siteWorkSpot = (s: Site): Vec => ({ x: centerOfT(s.tx + s.w), y: centerOfT(s.ty + s.h - 1) });
export const cottageDoor = (S: GameState): Vec => {
  const c = S.buildings.find((b) => b.type === "cottage");
  return c ? c.door : { x: centerOfT(S.campfire.tx) + TILE, y: centerOfT(S.campfire.ty) + TILE };
};
export function idlePoints(S: GameState): IdlePoint[] {
  const pts: IdlePoint[] = [];
  for (let y = 3; y < ROWS - 2; y += 2) for (let x = 1; x < COLS - 1; x++) {
    const c = S.grid[y][x];
    if (c.t === TILE_TYPE.SAND && !c.block && ((S.grid[y][x - 1]?.t === TILE_TYPE.WATER) || (S.grid[y][x + 1]?.t === TILE_TYPE.WATER))) pts.push({ x: centerOfT(x), y: centerOfT(y) + 6, kind: "beach", t: 13, cap: 8 });
  }
  const pp = S.plaza;
  for (const [dx, dy] of [[-2.5, -1.2], [2.5, -1.2], [-2.6, 1.2], [2.6, 1.4], [0.2, 2.4], [-1.2, 2.3], [1.4, 2.3], [-2.6, -0.2], [2.6, 0.2]] as const) {
    const x = centerOfT(pp.tx) + dx * TILE, y = centerOfT(pp.ty) + dy * TILE;
    const c = cellAt(S, tileOf(x), tileOf(y));
    if (c && !c.block) pts.push({ x, y, kind: "plaza", t: 12, cap: 6 });
  }
  pts.push({ x: centerOfT(S.campfire.tx) - 36, y: centerOfT(S.campfire.ty) + 34, kind: "campfire", t: 11, cap: 6 });
  pts.push({ x: centerOfT(S.campfire.tx) + 36, y: centerOfT(S.campfire.ty) + 32, kind: "campfire", t: 11, cap: 6 });
  pts.push({ x: centerOfT(S.campfire.tx) - 6, y: centerOfT(S.campfire.ty) + 40, kind: "campfire", t: 10, cap: 6 });
  for (const d of S.decor) {
    if (d.constructing) continue;
    const x = centerOfT(d.tx), y = centerOfT(d.ty);
    if (d.type === "bench") { pts.push({ x: x - 12, y: y - 10, kind: "bench", id: d.id, t: 14, cap: 2 }); pts.push({ x: x + 12, y: y - 10, kind: "bench", id: d.id, t: 14, cap: 2 }); }
    else if (d.type === "wishing_well") pts.push({ x: x - 24, y: y + 24, kind: "well", id: d.id, t: 13, cap: 3 });
    else if (d.type === "pier") pts.push({ x, y: y + 8, kind: "pier", id: d.id, t: 12, cap: 4 });
    else if (d.type === "greenhouse") pts.push({ x, y: y + TILE + 18, kind: "greenhouse", id: d.id, t: 12, cap: 4 });
  }
  return pts;
}
/* ---------- clubs, chosen by likes and the weather ---------- */
/** 0 plaza · 1 riverbank · 2 campfire · 3 pier · 4 greenhouse garden · 5 watch deck (night) */
export function clubFor(S: GameState, role: string, like: string): number {
  if (SWIM_ROLES.has(role)) return 3;
  const night = isNight(S);
  if (isLantern(like)) return night ? 5 : 0;
  if (!isRain(S) && isBeachLover(like)) return 1;
  if (isHomebody(like) || (isRain(S) && !night)) return 2;
  if (isFloraLover(like) && !night) return 4;
  if (isRain(S) || night) return 2;
  return 0;
}
function setClub(S: GameState, v: Villager, sec: number) {
  const base = clubFor(S, v.role, v.like);
  const jitter = Math.floor(((v.id * 13) % 11) + 0.5);
  const cycle = Math.floor((sec + jitter) / 28);
  const r = mulberry32(Math.floor(v.id * 9973) + cycle * 7919)();
  let club = base;
  if (r < 0.14) club = 0;
  else if (r > 0.88 && !isNight(S) && !SWIM_ROLES.has(v.role)) club = 2;
  v.club = cycle * 100 + club;
}
export const clubCur = (v: Villager) => v.club % 100;
const clubWave = (v: Villager) => Math.floor(v.club / 100);
/* ---------- task selection ---------- */
export function jobAvail(S: GameState, v: Villager, kind: JobKind): boolean {
  switch (kind) {
    case "farm": return S.crops.length > 0;
    case "lumber": return S.trees.some((t) => !t.stump);
    case "mine": return S.nodes.some((n) => n.respawn <= 0);
    case "fish": return S.fisherSpots.some((sp) => cellAt(S, sp.tx, sp.ty)?.block === "pier");
    case "forage": return S.wildPlants.some((w) => w.ripe);
    case "tend": return S.animals.some((a) => a.ready);
    case "cook": return !S.kitchen.job && KITCHEN_DISHES.some((d) => isUnlockedDish(S, d) && canAfford(S, d.req));
    case "mill": return S.windmill.jobs.length < S.windmill.slots && MILL_RECIPES.some((r) => isUnlockedMill(S, r) && millBuilt(S, r.id) && canAfford(S, r.req));
    case "build": return S.sites.some((s) => s.retryT <= 0 && (s.builderId === null || s.builderId === v.id)) || S.decor.some((d) => d.constructing && d.retryT <= 0 && (d.builderId === null || d.builderId === v.id));
  }
}
export function anyJobAvail(S: GameState): { kind: JobKind; label: string }[] {
  const kinds: [JobKind, string][] = [["farm", "Farmer"], ["lumber", "Lumberjack"], ["mine", "Miner"], ["fish", "Fisher"], ["forage", "Forager"], ["tend", "Shepherd"], ["cook", "Chef"], ["mill", "Miller"], ["build", "Builder"]];
  const probe = { id: -1 } as Villager;
  return kinds.filter(([k]) => jobAvail(S, probe, k)).map(([k, label]) => ({ kind: k, label }));
}
export function pickBestPantryFood(S: GameState): string | null {
  const dishes = Object.keys(ITEMS).filter((k) => ITEMS[k].cat === "dish" && (S.resources[k] ?? 0) > 0);
  if (dishes.length) { dishes.sort((a, b) => (ITEMS[b].food ?? 0) - (ITEMS[a].food ?? 0)); return dishes[0]; }
  const foods = Object.keys(ITEMS).filter((k) => ITEMS[k].cat === "food" && !FISH_NAMES.has(k) && (S.resources[k] ?? 0) > 0);
  if (foods.length) { foods.sort((a, b) => (ITEMS[b].food ?? 0) - (ITEMS[a].food ?? 0)); return foods[0]; }
  return null;
}
export function setTask(v: Villager, task: string | null, state: VState, activity: string) {
  v.task = task; v.state = state; v.activity = activity; v.timer = 0;
}
export function decide(S: GameState, v: Villager) {
  const rng = S.rng;
  v.task = null; v.curIdle = null; v.altRole = null; v.altLeft = 0;
  // 1. Hunger
  if (v.hunger < 42) {
    const food = pickBestPantryFood(S);
    if (food) {
      S.resources[food]--;
      const spot = pickEatSpot(S);
      v.carrying = food;
      if (routeTo(S, v, [spot], false)) { setTask(v, "eat", "eat", `Eating ${itemName(food)}`); return; }
      v.carrying = null; S.resources[food]++;
    }
    const ripeWild = S.wildPlants.filter((w) => w.ripe).sort((a, b) => dist(a.tx * TILE, a.ty * TILE, v.x, v.y) - dist(b.tx * TILE, b.ty * TILE, v.x, v.y));
    for (const wp of ripeWild.slice(0, 6)) {
      if (routeTo(S, v, [{ x: centerOfT(wp.tx), y: centerOfT(wp.ty) }], false)) {
        v.targetRef = wp; setTask(v, "forage:" + wp.id, "forage", `Picking ${wp.name}`); return;
      }
    }
  }
  // 2. Sleep
  if (v.energy < 26 || (isNight(S) && v.hunger >= 22 && rng() < 0.8)) {
    if (routeTo(S, v, [cottageDoor(S)], false)) { setTask(v, "sleep", "sleep", "Heading home to sleep"); v.sleepT = 0; return; }
  }
  // 3. Hobbies
  if (v.hobbyIds.length && rng() < (isNight(S) ? 0.06 : isDuskOrNight(S) ? 0.3 : 0.22)) {
    if (startHobby(S, v)) return;
  }
  // 4. Windmill output tray
  if (S.windmill.outputs.length > 0 && !v.carrying) {
    const out = S.windmill.outputs.shift()!;
    if (startHaul(S, v, out.itemId, pantryDrop(S))) return;
    S.windmill.outputs.unshift(out);
  }
  // 5. Role job (or rarely someone else's)
  let kind: JobKind = jobOf(v.role).kind;
  let label = jobOf(v.role).label;
  const valid = jobAvail(S, v, kind);
  const altChance = valid ? 0.16 : 0.55;
  const pendingSites = S.sites.some((x) => x.retryT <= 0) || S.decor.some((d) => d.constructing && d.retryT <= 0);
  const urgentBuilder = kind === "build" && pendingSites;
  if (rng() < (urgentBuilder ? 0 : altChance)) {
    const others = anyJobAvail(S).filter((j) => j.kind !== kind);
    if (others.length) {
      const o = pick(rng, others);
      kind = o.kind; label = o.label;
      if (!(kind === "build" && v.role === "builder")) { v.altRole = label; v.altLeft = 14 + rng() * 8; }
    }
  }
  if (jobAvail(S, v, kind) && dispatchJob(S, v, kind)) return;
  v.altRole = null; v.altLeft = 0;
  startIdle(S, v);
}
export function startHaul(S: GameState, v: Villager, itemId: string, dest?: Dest): boolean {
  if (!dest) {
    const millable = MILL_RECIPES.some((r) => isUnlockedMill(S, r) && r.req[itemId]);
    if (millable && S.windmill.jobs.length < S.windmill.slots && S.rng() < 0.6) dest = millDrop(S);
    else if ((ITEMS[itemId]?.cat === "food" || ITEMS[itemId]?.cat === "dish") && S.rng() < 0.4) dest = kitchenDrop(S);
    else dest = pantryDrop(S);
  }
  v.carrying = itemId;
  if (!routeTo(S, v, [dest], false)) { v.carrying = null; return false; }
  v.haulDest = dest; v.state = "haul"; v.activity = `Carrying ${itemName(itemId)}`; v.timer = 0; v.routeT = 0;
  return true;
}
export function byNear<T extends { tx: number; ty: number }>(v: Villager, arr: T[], n: number): T[] {
  return [...arr].sort((a, b) => dist(a.tx, a.ty, tileOf(v.x), tileOf(v.y)) - dist(b.tx, b.ty, tileOf(v.x), tileOf(v.y))).slice(0, n);
}
export function dispatchJob(S: GameState, v: Villager, kind: JobKind): boolean {
  const rng = S.rng;
  switch (kind) {
    case "farm": {
      const ripe = S.crops.filter((c) => c.stage >= 3);
      for (const c of byNear(v, ripe.length ? ripe : S.crops, 4)) {
        if (routeTo(S, v, [{ x: centerOfT(c.tx), y: centerOfT(c.ty) }], false)) { setTask(v, "crop:" + c.id, "work", "Heading to the farm"); return true; }
      }
      return false;
    }
    case "lumber": {
      for (const t of byNear(v, S.trees.filter((t) => !t.stump), 4)) {
        if (routeTo(S, v, [{ x: centerOfT(t.tx), y: centerOfT(t.ty) + 14 }], false)) { setTask(v, "tree:" + t.id, "work", "Heading to the forest"); return true; }
      }
      return false;
    }
    case "mine": {
      for (const n of byNear(v, S.nodes.filter((n) => n.respawn <= 0), 4)) {
        if (routeTo(S, v, [{ x: centerOfT(n.tx), y: centerOfT(n.ty) + 14 }], false)) { setTask(v, "node:" + n.id, "work", "Heading to the quarry"); return true; }
      }
      return false;
    }
    case "fish": {
      if (S.villagers.some((o) => o.id !== v.id && o.state === "fish")) return false;
      const spots = S.fisherSpots.filter((sp) => cellAt(S, sp.tx, sp.ty)?.block === "pier");
      for (const sp of byNear(v, spots, 3)) {
        const dest = { x: centerOfT(sp.tx), y: centerOfT(sp.ty) };
        if (routeTo(S, v, [dest], false)) {
          v.fpx = dest.x; v.fpy = dest.y; v.fishT = 2.5 + rng() * 2; v.fishCd = 0.8 + rng() * 1.4; v.fishItem = null;
          setTask(v, "fish:" + sp.tx + ":" + sp.ty, "fish", "Heading to the pier to fish"); return true;
        }
      }
      return false;
    }
    case "forage": {
      for (const wp of byNear(v, S.wildPlants.filter((w) => w.ripe), 5)) {
        if (routeTo(S, v, [{ x: centerOfT(wp.tx), y: centerOfT(wp.ty) }], false)) { v.targetRef = wp; setTask(v, "forage:" + wp.id, "forage", `Picking ${wp.name}`); return true; }
      }
      return false;
    }
    case "tend": {
      if (!S.animals.some((a) => a.ready)) return false;
      if (routeTo(S, v, [barnSpot(S)], false)) { setTask(v, "tend", "work", "Tending the pasture"); return true; }
      return false;
    }
    case "cook": {
      if (S.villagers.some((o) => o.id !== v.id && (o.task ?? "").startsWith("kitchen"))) return false;
      const hasJob = !!S.kitchen.job;
      if (!hasJob && !KITCHEN_DISHES.some((d) => isUnlockedDish(S, d) && canAfford(S, d.req))) return false;
      if (routeTo(S, v, [kitchenDrop(S)], false)) { setTask(v, "kitchen", "work", "Heading to the kitchen"); return true; }
      return false;
    }
    case "mill": {
      if (S.villagers.some((o) => o.id !== v.id && (o.task ?? "").startsWith("mill"))) return false;
      const hasJob = S.windmill.jobs.length > 0;
      if (!hasJob && !MILL_RECIPES.some((r) => isUnlockedMill(S, r) && millBuilt(S, r.id) && canAfford(S, r.req))) return false;
      if (routeTo(S, v, [millDrop(S)], false)) { setTask(v, "mill", "work", "Heading to the windmill"); return true; }
      return false;
    }
    case "build": {
      const free = (s: Site) => s.retryT <= 0 && (s.builderId === null || s.builderId === v.id);
      // 1. finish a site whose materials have all arrived
      for (const s of byNear(v, S.sites.filter((x) => free(x) && x.phase === "build"), 2)) {
        if (s.builderId !== null && s.builderId !== v.id) continue;
        if (routeTo(S, v, [siteWorkSpot(s)], false)) { s.builderId = v.id; setTask(v, "site:" + s.id, "build", `Building ${buildingDef(s.type).name}`); return true; }
        s.retryT = 8;
      }
      // 2. carry materials to a site that still needs them
      const delivering = S.sites.some((x) => x.phase === "deliver" && x.builderId === v.id);
      // short pause between loads so the builder can also socialize, eat and rest between trips
      const waiting = delivering || (v.buildRest ?? 0) > 0;
      if (v.buildRest === undefined) v.buildRest = 0.8 + rng() * 1.2;
      if (!waiting) for (const s of byNear(v, S.sites.filter((x) => x.retryT <= 0 && x.phase === "deliver" && x.builderId === null), 2)) {
        const missing = Object.keys(s.need).filter((k) => (s.have[k] ?? 0) < s.need[k]);
        const src = missing.find((k) => (S.resources[k] ?? 0) > 0);
        if (!src) {
          // if the pantry has nothing for this site, let another builder type get a turn instead of standing around
          if (missing.length && S.villagers.length > 3) { s.retryT = 9; continue; }
          if (missing.length) { startThink(S, v, missing[0]); return true; }
        }
        if (!src) continue;
        s.retryT = 99;
        const ok = routeTo(S, v, [{ x: centerOfT(s.tx), y: centerOfT(s.ty + s.h - 1) }], false);
        if (ok) {
          S.resources[src]--;
          v.carrying = src; v.haulDest = { kind: "site", id: s.id, x: v.tx, y: v.ty };
          v.buildRest = 1.8 + rng() * 2.2;
          setTask(v, "site:" + s.id, "siteDeliver", `Bringing ${itemName(src)} for ${buildingDef(s.type).name}`);
          return true;
        }
        s.retryT = 25;
      }
      // 3. small decorations
      const dec = S.decor.filter((d) => d.constructing && d.retryT <= 0 && (d.builderId === null || d.builderId === v.id));
      for (const d of dec.slice(0, 2)) {
        if (routeTo(S, v, [{ x: centerOfT(d.tx), y: centerOfT(d.ty) + 18 }], false)) { d.builderId = v.id; setTask(v, "decor:" + d.id, "construct", `Building ${d.name}`); return true; }
        d.retryT = 16;
      }
      return false;
    }
  }
}
/** A short "thinking" bubble when someone waits for materials the valley doesn't have yet. */
export function startThink(S: GameState, v: Villager, missing: string) {
  const rng = S.rng;
  say(S, pick(rng, THINKS).replace("{w}", itemName(missing)), v.x, v.y - 34, "think", 2.6);
  v.timer = 2.5; v.state = "idle"; v.activity = `Waiting for ${itemName(missing)}`; v.task = "idle";
}
export function pickEatSpot(S: GameState): Vec {
  for (let k = 0; k < 18; k++) {
    const x = centerOfT(S.campfire.tx) + (S.rng() - 0.5) * 3.4 * TILE, y = centerOfT(S.campfire.ty) + (S.rng() - 0.5) * 3.0 * TILE + 20;
    if (canWalk(S, x, y, false)) return { x, y };
  }
  return { x: centerOfT(S.plaza.tx), y: centerOfT(S.plaza.ty) + TILE };
}
export function startIdle(S: GameState, v: Villager) {
  v.curIdle = null;
  const club = clubCur(v);
  const pts = [...idlePoints(S), ...S.buildings.filter((b) => b.type === "playground").map((b) => ({ x: b.door.x, y: b.door.y, kind: "plaza" as const, id: b.id, t: 14, cap: 4 }))];
  const cands = pts.filter((p) => {
    if (club === 1) return p.kind === "beach";
    if (club === 2) return p.kind === "campfire" || p.kind === "bench";
    if (club === 3) return p.kind === "pier";
    if (club === 4) return p.kind === "greenhouse" || p.kind === "plaza";
    if (club === 5) return p.kind === "plaza";
    return p.kind === "plaza" || p.kind === "campfire" || p.kind === "bench" || p.kind === "well";
  });
  const pool = cands.length ? cands : pts;
  const weighted = [...pool].map((p) => ({ p, w: p.t * (v.like === "River Breeze" && p.kind === "beach" ? 1.5 : v.like === "Campfire Songs" && p.kind === "campfire" ? 1.4 : 1) * (0.7 + S.rng() * 0.6) })).sort((a, b) => b.w - a.w);
  for (const { p } of weighted.slice(0, 5)) {
    if (routeTo(S, v, [p], p.kind === "pier")) {
      v.curIdle = { ...p };
      setTask(v, "idle", "idle", p.kind === "beach" ? "Strolling by the river" : p.kind === "campfire" ? "Gathering at the fire pit" : p.kind === "pier" ? "Visiting the pier" : "Strolling the plaza");
      if (S.buildings.some((b) => b.type === "playground" && b.id === p.id)) { v.activity = "Playing at the playground"; v.mood = Math.min(100, v.mood + 6); }
      return;
    }
  }
  for (let k = 0; k < 20; k++) {
    const x = centerOfT(S.plaza.tx) + (S.rng() - 0.5) * 6 * TILE, y = centerOfT(S.plaza.ty) + (S.rng() - 0.5) * 4 * TILE;
    if (canWalk(S, x, y, false) && routeTo(S, v, [{ x, y }], false)) { setTask(v, "idle", "idle", "Strolling"); return; }
  }
  setTask(v, "idle", "idle", "Strolling"); v.timer = 1.5;
}
export function speedOf(v: Villager) {
  return 66 * (0.82 + (v.mood / 100) * 0.3) * (v.water ? 0.82 : 1) * (v.altRole && (v.state === "work" || v.state === "haul") ? 0.86 : 1);
}
/** Follow the planned route; every step is validated so a villager never walks onto water (or through walls). Returns true when arrived. */
export function followRoute(S: GameState, v: Villager, dt: number, spd: number, finalTol = 6): boolean {
  const path = v.route;
  const len = path.length;
  if (!len || v.routeI >= len) return true;
  const swim = v.swims && canSwimHere(S);
  const pass = (x: number, y: number) => {
    const c = S.grid[tileOf(y)]?.[tileOf(x)];
    if (!c) return false;
    if (c.block === "water") return swim;
    return c.block === null || c.block === "pier";
  };
  const stepW = spd * dt;
  // one axis of movement; returns true when it made progress
  const moveAxis = (tx: number, ty: number, tol: number): boolean => {
    const dx = tx - v.x, dy = ty - v.y, d = Math.hypot(dx, dy);
    if (d <= tol) return false;
    const s = Math.min(d, stepW);
    let mx = v.x + (dx / d) * s, my = v.y + (dy / d) * s;
    if (!pass(mx, my)) {
      // slide along the one axis that stays on walkable ground
      const sx = v.x + (dx / d) * s, sy = v.y;
      const ux = v.x, uy = v.y + (dy / d) * s;
      const okX = pass(clamp(sx, 6, WORLD_W - 6), clamp(sy, 6, WORLD_H - 6)), okY = pass(clamp(ux, 6, WORLD_W - 6), clamp(uy, 6, WORLD_H - 6));
      if (okX && (!okY || Math.abs(dx) >= Math.abs(dy))) { mx = sx; my = sy; }
      else if (okY) { mx = ux; my = uy; }
      else { v.routeT += dt; return false; }
    }
    v.x = clamp(mx, 6, WORLD_W - 6); v.y = clamp(my, 6, WORLD_H - 6);
    v.routeT = 0;
    v.hop += dt * 8.5;
    if (Math.abs(dx) > Math.abs(dy) * 0.5) v.facing = dx < 0 ? -1 : 1;
    return true;
  };
  let guard = 0;
  let last = false;
  while (v.routeI < len && guard++ < 4) {
    const isFinal = v.routeI === len - 1;
    const tx = isFinal ? v.tx : centerOfT(path[v.routeI] % COLS);
    const ty = isFinal ? v.ty : centerOfT(Math.floor(path[v.routeI] / COLS));
    const tol = isFinal ? finalTol : 5;
    if (Math.hypot(tx - v.x, ty - v.y) <= tol) {
      if (isFinal) { v.routeI = 0; v.route = []; return true; }
      v.routeI++;
      continue;
    }
    last = moveAxis(tx, ty, tol);
    break;
  }
  // consumed the whole route during this tick's walk (several short steps): that still counts as arrived
  if (v.routeI >= len) { v.routeI = 0; v.route = []; return true; }
  if (v.routeT > 2) { v.routeI = 0; v.route = []; return true; } // gave up on a blocked tile: settle here and re-plan on arrival
  void last;
  return false;
}
/* ---------- hobbies ---------- */
export function startHobby(S: GameState, v: Villager): boolean {
  const hId = pick(S.rng, v.hobbyIds);
  const fail = () => { v.activeHobby = null; return false; };
  const ok = (t: number, a: string) => { v.activeHobby = hId; v.state = "hobby"; v.activity = a; v.hobbyTimer = t; v.timer = 0; v.curIdle = null; return true; };
  if (hId === "insects") {
    const bug = S.critters.find((c) => c.cat === "insects" && !c.caught);
    if (!bug || !routeTo(S, v, [{ x: bug.x, y: bug.y }], false)) return fail();
    v.hobbyTarget = bug; return ok(2.4, `Chasing ${bug.def.name}`);
  }
  if (hId === "wildlife") {
    const ani = S.critters.find((c) => c.cat === "wildlife");
    if (!ani || !routeTo(S, v, [{ x: ani.x + 26, y: ani.y + 6 }], false)) return fail();
    v.hobbyTarget = ani; return ok(3.0, `Watching ${ani.def.name}`);
  }
  if (hId === "flora") {
    const near = S.wildflowers.filter((f) => canWalk(S, f.x, f.y, false)).sort(() => S.rng() - 0.5).slice(0, 6);
    for (const f of near) if (routeTo(S, v, [{ x: f.x, y: f.y }], false)) { return ok(2.8, "Pressing wildflowers"); }
    return fail();
  }
  if (hId === "fossils") {
    const sp = pick(S.rng, S.fisherSpots.length ? S.fisherSpots : [{ tx: S.plaza.tx + 2, ty: S.plaza.ty, dir: 0, pier: false }]);
    if (!routeTo(S, v, [{ x: centerOfT(sp.tx), y: centerOfT(sp.ty) }], true)) return fail();
    return ok(3.0, "Searching the bank");
  }
  if (hId === "carving") {
    const pts = idlePoints(S).filter((i) => i.kind === "campfire");
    if (routeTo(S, v, [pick(S.rng, pts)], false)) return ok(3.4, "Whittling wood");
    return fail();
  }
  if (hId === "sky") {
    if (!isDuskOrNight(S)) return fail();
    if (!routeTo(S, v, [{ x: centerOfT(S.plaza.tx) + 2.6 * TILE, y: centerOfT(S.plaza.ty) + 1.8 * TILE }], false)) return fail();
    return ok(4.0, "Watching the stars");
  }
  if (hId === "music") {
    if (!routeTo(S, v, [{ x: centerOfT(S.campfire.tx) - 30, y: centerOfT(S.campfire.ty) + 40 }], false)) return fail();
    return ok(4.0, "Playing the lute");
  }
  if (hId === "gardening" || hId === "dancing" || hId === "painting") {
    const px = centerOfT(S.plaza.tx), py = centerOfT(S.plaza.ty);
    const at = hId === "gardening" ? { x: px - 2 * TILE, y: py + TILE } : hId === "dancing" ? { x: centerOfT(S.campfire.tx) + 34, y: centerOfT(S.campfire.ty) + 34 } : { x: px + 2 * TILE, y: py - TILE };
    if (!routeTo(S, v, [at], false)) return fail();
    return ok(3.5, hId === "gardening" ? "Gardening" : hId === "dancing" ? "Dancing by the fire" : "Painting the valley");
  }
  if (hId === "flavor") {
    if (!routeTo(S, v, [kitchenDrop(S)], false)) return fail();
    return ok(2.8, "Tasting herbs");
  }
  return fail();
}
export function finishHobby(S: GameState, v: Villager) {
  const h = v.activeHobby;
  if (h === "insects" && v.hobbyTarget) {
    const c = S.critters.find((x) => x.id === v.hobbyTarget!.id);
    if (c) { recordDiscovery(S, "insects", c.def, v); addParticles(S, c.x, c.y, c.def.color, 8, 52); S.critters.splice(S.critters.indexOf(c), 1); sfx(S, "net"); }
  } else if (h === "wildlife" && v.hobbyTarget) {
    const c = S.critters.find((x) => x.id === v.hobbyTarget!.id);
    if (c) { recordDiscovery(S, "wildlife", c.def, v); say(S, `Oh, a ${c.def.name}!`, v.x, v.y - 34, "think"); }
  } else if (h === "flora") { const pool = FLORA_DEF.filter((f) => f.seasons.includes(S.season)); recordDiscovery(S, "flora", pick(S.rng, pool.length ? pool : FLORA_DEF), v); }
  else if (h === "fossils") recordDiscovery(S, "fossils", pick(S.rng, FOSSILS_DEF), v);
  else if (h === "carving") recordDiscovery(S, "carvings", pick(S.rng, CARVINGS_DEF), v);
  else if (h === "sky") recordDiscovery(S, "stars", pick(S.rng, STARS_DEF), v);
  else if (h === "music") { S.villagers.forEach((o) => { if (o.id !== v.id && dist(o.x, o.y, v.x, v.y) < 140) { o.social = Math.min(100, o.social + 12); o.mood = Math.min(100, o.mood + 8); } }); sfx(S, "lute"); }
  else v.mood = Math.min(100, v.mood + 10);
  v.activeHobby = null; v.hobbyTarget = null; v.state = "idle"; v.timer = 0.6; v.task = null;
}
/* =========================================================
   SOCIALIZING
   ========================================================= */
function isSocialState(_S: GameState, v: Villager): boolean {
  if (v.water || v.carrying) return false;
  if (v.state === "idle" || v.state === "greet" || v.state === "chat") return true;
  if (v.state === "hobby" && (v.activeHobby === "sky" || v.activeHobby === "music" || v.activeHobby === "flavor" || v.activeHobby === "wildlife")) return true;
  if (v.state === "ledge") return true;
  return false;
}
const greetCount = (S: GameState) => S.social.filter((m) => m.kind === "greet" && m.t < 30).length;
const interrupt = (p: Villager) => { p.socialPrev = p.state === "greet" || p.state === "chat" ? "idle" : p.state; p.route = []; p.routeI = 0; p.curIdle = null; p.task = null; p.think = null; p.timer = 0; };
function startGreet(S: GameState, a: Villager, b: Villager) {
  const rng = S.rng;
  interrupt(a); interrupt(b);
  a.chatPartner = b.id; b.chatPartner = a.id; a.chatT = 1.5; b.chatT = 1.5;
  a.state = "greet"; b.state = "greet";
  a.facing = Math.atan2(b.y - a.y, b.x - a.x); b.facing = Math.atan2(a.y - b.y, a.x - b.x);
  a.activity = `Greeting ${b.name}`; b.activity = `Greeting ${a.name}`;
  const first = rng() < 0.5 ? a : b, second = first === a ? b : a;
  say(S, pick(rng, GREETS).replace("{n}", second.name), first.x, first.y - 34, "greet");
  a.socialCd = b.socialCd = 7 + rng() * 5;
  for (const [p, o] of [[a, b], [b, a]] as const) { p.social = Math.min(100, p.social + 9); p.mood = Math.min(100, p.mood + 4); p.friends[o.id] = (p.friends[o.id] || 0) + 1; }
  if (rng() < 0.4) { a.chatT = 2.7; b.chatT = 2.7; }
  sfx(S, "greet");
}
function startSocial(S: GameState, a: Villager, b: Villager) {
  const rng = S.rng;
  interrupt(a); interrupt(b);
  a.chatPartner = b.id; b.chatPartner = a.id; a.chatT = 3.0; b.chatT = 3.0;
  a.state = "chat"; b.state = "chat";
  a.facing = Math.atan2(b.y - a.y, b.x - a.x); b.facing = Math.atan2(a.y - b.y, a.x - b.x);
  a.activity = `Chatting with ${b.name}`; b.activity = `Chatting with ${a.name}`;
  const first = rng() < 0.5 ? a : b, second = first === a ? b : a;
  const thing = itemName(pick(rng, ["berries", "bread", "cheese", "fish", "honey", "apple", "pumpkin", "tea_pack"]));
  say(S, pick(rng, CHATS).replace("{w}", thing), first.x, first.y - 34, "chat");
  if (rng() < 0.8) say(S, pick(rng, CHAT_REPLIES).replace("{w}", first.want.toLowerCase()), second.x, second.y - 34, "chat");
  a.socialCd = b.socialCd = 9 + rng() * 5;
  for (const [p, o] of [[a, b], [b, a]] as const) { p.social = Math.min(100, p.social + 22); p.mood = Math.min(100, p.mood + 8); p.friends[o.id] = (p.friends[o.id] || 0) + 1; }
}
function startLearn(S: GameState, teacher: Villager, learner: Villager, share: string) {
  const rng = S.rng;
  const teach = (p: Villager) => { p.socialPrev = "idle"; p.route = []; p.routeI = 0; p.curIdle = null; p.task = null; p.activeHobby = null; p.think = null; p.timer = 0; };
  teach(teacher); teach(learner);
  teacher.chatPartner = learner.id; learner.chatPartner = teacher.id; teacher.chatT = 2.8; learner.chatT = 2.8;
  teacher.state = "chat"; learner.state = "chat";
  teacher.facing = Math.atan2(learner.y - teacher.y, learner.x - teacher.x); learner.facing = Math.atan2(teacher.y - learner.y, teacher.x - learner.x);
  teacher.activity = `Showing ${learner.name} ${hobbyLabel(share)}`; learner.activity = `Learning ${hobbyLabel(share)} from ${teacher.name}`;
  say(S, `Want to try ${hobbyLabel(share)}?`, teacher.x, teacher.y - 34, "learn");
  say(S, "Teach me!", learner.x, learner.y - 34, "learn");
  teacher.socialCd = learner.socialCd = 10 + rng() * 5;
  for (const [p, o] of [[teacher, learner], [learner, teacher]] as const) { p.social = Math.min(100, p.social + 18); p.mood = Math.min(100, p.mood + 9); p.friends[o.id] = (p.friends[o.id] || 0) + 2; }
  learner.hobbyIds.push(share);
  learner.mood = Math.min(100, learner.mood + 8);
  sfx(S, "chime");
  showToast(S, `${learner.name} learned ${hobbyLabel(share)} from ${teacher.name}`);
  logEvent(S, `${learner.name} picked up ${hobbyLabel(share)} from ${teacher.name}.`);
  addParticles(S, learner.x, learner.y - 22, "#fde68a", 10, 52, 20);
  S.version++;
}
function desiredHobby(S: GameState, v: Villager): string | null {
  if (v.hobbyIds.length >= 2) return null;
  const dream = DREAM_HOBBIES[v.want];
  const fresh = HOBBIES.map((h) => h.id).filter((h) => !v.hobbyIds.includes(h));
  if (!fresh.length) return null;
  if (dream === "warm") return fresh[Math.floor(S.rng() * fresh.length)];
  if (dream && !v.hobbyIds.includes(dream)) return dream;
  return fresh[Math.floor(S.rng() * fresh.length)];
}
export function updateSocial(S: GameState, dt: number, sec: number) {
  for (const v of S.villagers) { v.socialCd = Math.max(0, v.socialCd - dt); v.reflectCd = Math.max(0, v.reflectCd - dt); if (v.buildRest !== undefined && v.buildRest > 0) v.buildRest -= dt; }
  if (S.villagers.length < 2) return;
  for (const v of S.villagers) {
    const b = clubFor(S, v.role, v.like);
    const jitter = Math.floor(((v.id * 13) % 11) + 0.5);
    const wave = Math.floor((sec + jitter) / 28);
    if (wave !== clubWave(v) || clubCur(v) !== b) {
      const r = mulberry32(Math.floor(v.id * 9973) + wave * 7919)();
      let club = b;
      if (r < 0.14) club = 0;
      else if (r > 0.88 && !isNight(S) && !SWIM_ROLES.has(v.role)) club = 2;
      v.club = wave * 100 + club;
    }
  }
  const waveNow = (v: Villager) => clubWave(v);
  // A. Greetings: two villagers in the same club-wave passed close by
  for (let i = 0; i < S.villagers.length; i++) {
    const a = S.villagers[i];
    if (!isSocialState(S, a) || a.chatPartner !== null || a.socialCd > 0) continue;
    for (let j = i + 1; j < S.villagers.length; j++) {
      const b = S.villagers[j];
      if (b.chatPartner !== null || b.socialCd > 0 || !isSocialState(S, b)) continue;
      if (waveNow(a) !== waveNow(b)) continue;
      if (greetCount(S) >= 5) break;
      const d = dist(a.x, a.y, b.x, b.y);
      if (d < TILE * 2.1 && Math.random() < dt * 6) { startGreet(S, a, b); break; }
    }
  }
  // B. Friends in the same club strike up conversations: the lonelier one walks over
  for (const a of S.villagers) {
    if (a.chatPartner !== null || a.water || a.carrying || a.social > 78 || a.socialCd > 0) continue;
    if (a.state !== "idle" || a.timer > 0.4) continue;
    const mates = S.villagers.filter((b) => b.id !== a.id && b.chatPartner === null && waveNow(b) === waveNow(a) && clubCur(b) === clubCur(a) && isSocialState(S, b) && b.socialCd <= 0 && dist(a.x, a.y, b.x, b.y) < TILE * 10);
    if (!mates.length) continue;
    mates.sort((x, y) => dist(a.x, a.y, x.x, x.y) - dist(a.x, a.y, y.x, y.y));
    const b = mates[0];
    if (dist(a.x, a.y, b.x, b.y) < TILE * 1.9) { if (b.state === "idle" || b.state === "greet" || b.state === "chat") startSocial(S, a, b); continue; }
    if (b.state === "idle" || (b.state === "hobby" && (b.activeHobby === "sky" || b.activeHobby === "music"))) {
      const ang = Math.atan2(a.y - b.y, a.x - b.x);
      const spot = { x: b.x + Math.cos(ang) * TILE * 0.95, y: b.y + Math.sin(ang) * TILE * 0.95 };
      if (canWalk(S, spot.x, spot.y, false) && routeTo(S, a, [spot], false)) {
        a.task = "social:" + b.id; a.state = "idle"; a.curIdle = null; a.activity = `Heading to see ${b.name}`; a.timer = 0; a.socialCd = 3;
        a.chatPartner = b.id; b.chatPartner = a.id; a.chatT = 99; b.chatT = 99; a.socialPrev = "idle"; b.socialPrev = b.state; b.route = []; b.routeI = 0;
        break;
      }
    }
  }
  // Watermark (chatT >= 50): approaching friends start chatting when close enough
  for (const a of S.villagers) {
    if (a.chatPartner === null || a.chatT < 50) continue;
    const b = villagerById(S, a.chatPartner);
    if (!b || b.chatPartner !== a.id) { a.chatPartner = null; a.chatT = 0; if (a.state === "idle") a.task = null; continue; }
    if (dist(a.x, a.y, b.x, b.y) < TILE * 1.9 || (a.route.length === 0 && b.chatT >= 50 && a.timer <= 0 && a.socialPrev === "idle")) {
      a.chatPartner = null; b.chatPartner = null; a.chatT = 0; b.chatT = 0;
      a.state = "idle"; b.state = b.socialPrev === "hobby" && b.activeHobby ? "hobby" : "idle"; a.task = null; b.task = null;
      if (dist(a.x, a.y, b.x, b.y) < TILE * 3.4) startSocial(S, a, b);
    }
  }
  // C. Learning: somebody with a spare hobby teaches a newcomer; friends & shared likes count more
  for (const l of S.villagers) {
    // a steady itch to pick up something new: 5% per second per hobby-less villager (about every 20 s)
    if (l.chatPartner !== null || l.reflectCd > 0 || l.socialCd > 1.2 || l.hobbyIds.length >= 2 || l.water || l.carrying) continue;
    if (l.state !== "idle" || l.timer > 0.3) continue;
    if (Math.random() > dt * 5) continue;
    // try the wished-for hobby first, then any other hobby someone around could teach
    const wish = desiredHobby(S, l);
    const wants = wish ? [wish, ...HOBBIES.map((h) => h.id).filter((h) => h !== wish && !l.hobbyIds.includes(h))] : HOBBIES.map((h) => h.id).filter((h) => !l.hobbyIds.includes(h));
    const pickWant = (w: string) => S.villagers
      .filter((t) => t.id !== l.id && t.chatPartner === null && t.socialCd <= 0 && t.hobbyIds.includes(w) && !t.water && (t.state === "idle" || t.state === "hobby"))
      .map((t) => ({ t, bonus: (l.friends[t.id] || 0) * 2 + (t.hobbyIds.some((h) => l.hobbyIds.includes(h)) ? 1 : 0) + (DREAM_HOBBIES[l.want] === w ? 1.5 : 0) + (t.like === l.like ? 0.6 : 0) - dist(l.x, l.y, t.x, t.y) / 500 + (w === wish ? 1 : 0) }))
      .filter((x) => x.bonus > 0.3)
      .sort((x, y) => y.bonus - x.bonus);
    let want = "", teachers: ReturnType<typeof pickWant> = [];
    for (const w of wants.slice(0, 3)) { teachers = pickWant(w); if (teachers.length) { want = w; break; } }
    if (!teachers.length) continue;
    teachers.sort((x, y) => y.bonus - x.bonus);
    const t = teachers[0].t;
    l.reflectCd = 9 + S.rng() * 8;
    l.socialCd = Math.max(l.socialCd, 6); // a quiet moment for the lesson instead of club chat
    t.socialCd = Math.max(t.socialCd, 4);
    if (dist(l.x, l.y, t.x, t.y) < TILE * 1.9) { l.state = "idle"; if (t.state !== "idle") { t.state = "idle"; t.task = null; t.activeHobby = null; t.route = []; t.curIdle = null; t.timer = 0; } startLearn(S, t, l, want); continue; }
    const ang = Math.atan2(l.y - t.y, l.x - t.x);
    const spot = { x: t.x + Math.cos(ang) * TILE * 0.95, y: t.y + Math.sin(ang) * TILE * 0.95 };
    if (canWalk(S, spot.x, spot.y, false) && routeTo(S, l, [spot], false)) {
      l.task = "learn:" + t.id; l.curIdle = null; l.timer = 0; l.activity = `Heading over to ${t.name}`;
    } else l.reflectCd = 3;
  }
}
/* =========================================================
   SWIMMING / LEDGE
   ========================================================= */
export function tryLedge(S: GameState, v: Villager) {
  if (!v.swims || !canSwimHere(S) || isNight(S) || S.weather === "Storm") return;
  if (v.energy < 45 || v.hunger < 25) return;
  if (S.villagers.filter((o) => o.state === "ledge").length >= 3) return;
  const start = startCells(S, v, true);
  if (!start.length) return;
  const { cost } = flood(S, start, true);
  const choices: { x: number; y: number }[] = [];
  for (const s of S.fisherSpots) if (cellAt(S, s.tx, s.ty)?.block === "pier" && cost[s.ty * COLS + s.tx] < Infinity) choices.push({ x: centerOfT(s.tx), y: centerOfT(s.ty) });
  for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
    const c = S.grid[y][x];
    if (c.t !== TILE_TYPE.WATER || c.overlay !== "water") continue;
    if (cost[y * COLS + x] === Infinity || cost[y * COLS + x] > 16) continue;
    if (S.fisherSpots.some((s) => Math.max(Math.abs(s.tx - x), Math.abs(s.ty - y)) < 2)) continue;
    if (S.rng() < 0.1) choices.push({ x: centerOfT(x), y: centerOfT(y) + 8 });
  }
  for (const p of idlePoints(S)) if (p.kind === "beach") choices.push({ x: p.x, y: p.y + 10 });
  if (!choices.length) return;
  const dest = pick(S.rng, choices);
  if (routeTo(S, v, [dest], true)) {
    v.ledgeT = 5 + S.rng() * 4; v.state = "ledge"; v.task = "ledge"; v.curIdle = null; v.timer = 0;
    v.altRole = null; v.altLeft = 0; v.buildRest = 8 + S.rng() * 6; // a swimmer's dip counts as their break from work
    v.activity = isHomebody(v.like) ? "Dipping toes in the river" : "Going for a swim";
    v.diveWait = 1 + S.rng() * 1.5;
  }
}
export function updateWater(S: GameState, v: Villager, dt: number, moving: boolean) {
  const c = cellAt(S, tileOf(v.x), tileOf(v.y));
  const onWater = !!c && c.block === "water";
  v.water = v.swims && onWater;
  if (v.water && !v.wasWater) { addRipple(S, v.x, v.y + 6, 15); addParticles(S, v.x, v.y + 4, "rgba(235,246,255,0.95)", 5, 40, 120); sfx(S, "plunge"); }
  if (!v.water && v.wasWater) { addRipple(S, v.x, v.y + 6, 12); v.wet = 4; sfx(S, "splash"); }
  v.wasWater = v.water;
  if (!v.water) { v.bubble = Math.max(0, v.bubble - dt * 2); return; }
  v.bubble = Math.min(1, v.bubble + dt * 3);
  v.wet = 4;
  if (moving && S.rng() < dt * 4.5) addRipple(S, v.x + (S.rng() - 0.5) * 12, v.y + 10, 11);
  if (moving && S.rng() < dt * 7) addParticles(S, v.x + (S.rng() - 0.5) * 10, v.y + 6, "rgba(235,246,255,0.92)", 1, 26, 140);
}
/** A fish leaps out of the water; the catch is decided here and granted when it lands. */
export function maybeFishJump(S: GameState, v: Villager) {
  const cands: number[] = [];
  const px = tileOf(v.fpx), py = tileOf(v.fpy);
  for (let y = py - 2; y <= py + 2; y++) for (let x = px - 2; x <= px + 2; x++) {
    const c = cellAt(S, x, y);
    if (c && c.t === TILE_TYPE.WATER && c.overlay === "water") cands.push(y * COLS + x);
  }
  if (!cands.length) return;
  const ci = pick(S.rng, cands);
  const wx = centerOfT(ci % COLS), wy = centerOfT(Math.floor(ci / COLS));
  const tod = timeOfDay(S);
  const row = tod === "night" || tod === "dusk" ? FISHING_DEF[S.season].night : FISHING_DEF[S.season].day;
  const r = S.rng();
  let item: string;
  if (r < row.rareChance * 0.45) item = pick(S.rng, row.rare);
  else if (r < row.rareChance + 0.25) item = pick(S.rng, row.uncommon);
  else item = pick(S.rng, row.common);
  const got = S.rng() < 0.72;
  S.fishJumps.push({ id: S.uid++, x: wx, y: wy + 10, item, t: 0, dur: 0.8, dir: S.rng() < 0.5 ? -1 : 1, got });
  v.fishItem = got ? item : null;
}
/* =========================================================
   BUILDING SITES & DECOR CONSTRUCTION
   ========================================================= */
export function siteMissing(s: Site) {
  return Object.keys(s.need).filter((k) => (s.have[k] ?? 0) < s.need[k]);
}
const MATERIAL_ORDER = ["planks", "wood", "stone", "cut_stone", "iron_ingot", "yarn", "cloth", "golden_grain", "strawberry", "berries"];
function findSiteSpot(S: GameState, w: number, h: number): { tx: number; ty: number } | null {
  const rng = S.rng;
  const cands: { tx: number; ty: number; score: number }[] = [];
  for (let ty = 2; ty <= ROWS - h - 2; ty++) {
    for (let tx = 2; tx <= COLS - w - 2; tx++) {
      let ok = true;
      for (let y = ty; y < ty + h && ok; y++) for (let x = tx; x < tx + w; x++) {
        const c = S.grid[y][x];
        if (c.t !== TILE_TYPE.GRASS || c.block || c.overlay) { ok = false; break; }
      }
      if (!ok) continue;
      if (S.buildings.some((b) => tx < b.tx + b.w + 1 && tx + w + 1 > b.tx && ty < b.ty + b.h + 1 && ty + h + 1 > b.ty)) continue;
      if (tx < S.barn.tx + S.barn.w + 1 && tx + w + 1 > S.barn.tx && ty < S.barn.ty + S.barn.h + 1 && ty + h + 1 > S.barn.ty) continue;
      if (S.sites.some((s) => tx < s.tx + s.w + 1 && tx + w + 1 > s.tx && ty < s.ty + s.h + 1 && ty + h + 1 > s.ty)) continue;
      if (S.wildPlants.some((p) => p.tx >= tx && p.tx < tx + w && p.ty >= ty && p.ty < ty + h)) continue;
      if (S.crops.some((p) => p.tx >= tx && p.tx < tx + w && p.ty >= ty && p.ty < ty + h)) continue;
      if (S.trees.some((p) => p.tx >= tx && p.tx < tx + w && p.ty >= ty && p.ty < ty + h)) continue;
      if (S.nodes.some((p) => p.tx >= tx && p.tx < tx + w && p.ty >= ty && p.ty < ty + h)) continue;
      // require an open tile on the right for the builder to stand (door side)
      const side = S.grid[ty + h - 1][tx + w];
      if (!side || side.block) continue;
      const d = Math.hypot(tx + w / 2 - S.plaza.tx, ty + h / 2 - S.plaza.ty);
      if (d < 3.3 || d > 9) continue;
      cands.push({ tx, ty, score: d + rng() * 2 });
    }
  }
  if (!cands.length) return null;
  cands.sort((a, b) => a.score - b.score);
  return { tx: cands[0].tx, ty: cands[0].ty };
}
// land tile with water next to it and a far bank beyond
function bridgeSpot(S: GameState) {
  const ys = S.grid.map((_, y) => y).sort((a, b) => Math.abs(a - S.plaza.ty) - Math.abs(b - S.plaza.ty));
  for (const [dx, dy] of [[1, 0], [0, 1]]) for (const y of ys) for (let x = 0; x < S.grid[y].length; x++) {
    const c = S.grid[y][x]; if (c.block || c.t === TILE_TYPE.WATER) continue;
    let n = 1; while (S.grid[y + dy * n]?.[x + dx * n]?.t === TILE_TYPE.WATER) n++;
    const end = S.grid[y + dy * n]?.[x + dx * n];
    if (n > 1 && end && !end.block) return { tx: x, ty: y };
  }
  return null;
}
export function placeSite(S: GameState, defIndex: number): Site | null {
  const def = buildingDef(defIndex);
  const w = def.w ?? 1, h = def.h ?? 1;
  const spot = def.id === "bridge" ? bridgeSpot(S) : findSiteSpot(S, w, h);
  if (!spot) return null;
  for (let y = spot.ty; y < spot.ty + h; y++) for (let x = spot.tx; x < spot.tx + w; x++) {
    const c = S.grid[y][x]; if (c.t !== TILE_TYPE.WATER) { c.block = "site"; c.overlay = null; c.t = TILE_TYPE.GRASS; }
  }
  const need: Record<string, number> = { ...(def.cost ?? {}) };
  const site: Site = { id: S.uid++, type: defIndex, tx: spot.tx, ty: spot.ty, w, h, phase: "deliver", need, have: {}, progress: 0, buildTime: 4 + w * h * 1.6 + Object.keys(need).length * 1.8, builderId: null, retryT: 0 };
  S.sites.push(site);
  return site;
}
export function completeSite(S: GameState, site: Site) {
  const def = buildingDef(site.type);
  for (let y = site.ty; y < site.ty + site.h; y++) for (let x = site.tx; x < site.tx + site.w; x++) {
    const c = S.grid[y][x]; if (c.block === "site") { c.block = null; c.overlay = null; }
  }
  S.sites.splice(S.sites.indexOf(site), 1);
  const cx = centerOfT(site.tx + (site.w - 1) / 2), cy = centerOfT(site.ty + (site.h - 1) / 2);
  if (def.id === "bridge") {
    for (const [dx, dy] of [[1, 0], [0, 1]]) for (let n = 1; ; n++) {
      const c = S.grid[site.ty + dy * n]?.[site.tx + dx * n];
      if (!c || c.t !== TILE_TYPE.WATER) break;
      c.t = TILE_TYPE.BRIDGE; c.block = null;
    }
  } else if (def.kind === "build" || def.kind === "mill") {
    const b: Building = { id: S.uid++, type: def.id, name: def.name, tx: site.tx, ty: site.ty, w: site.w, h: site.h, door: { x: centerOfT(site.tx) + (site.w > 1 ? TILE / 2 : 0), y: (site.ty + site.h) * TILE + 12 }, color: def.color, angle: 0 };
    S.buildings.push(b);
    blockRect(S, b.tx, b.ty, b.w, b.h, "building");
    if (def.kind === "mill") { S.windmill.auxMills.push({ tx: site.tx, ty: site.ty, color: def.color ?? "#c45848", angle: 0 }); S.windmill.sailSpeedBonus += 0.2; }
  } else {
    const d: Decor = { id: S.uid++, type: def.id, name: def.name, tx: site.tx, ty: site.ty, light: !!def.light, scale: 1, constructing: false, progress: 1, buildTime: 1, builderId: null, done: true, retryT: 0 };
    S.decor.push(d);
    const c = S.grid[site.ty][site.tx];
    if (c && (c.t === TILE_TYPE.GRASS || c.t === TILE_TYPE.SOIL || c.t === TILE_TYPE.PLAZA || c.t === TILE_TYPE.PATH)) { c.block = "decor"; c.overlay = "decor"; c.ref = d.id; }
  }
  addParticles(S, cx, cy, "#fde68a", 18, 76, 40);
  addParticles(S, cx, cy, "#ffffff", 8, 50, 40);
  sfx(S, "built");
  showToast(S, `${def.name} is complete!`);
  logEvent(S, `${def.name} was built in the village!`);
  S.version++;
}
export function completeDecor(S: GameState, d: Decor) {
  d.constructing = false; d.progress = 1; d.done = true; d.builderId = null; d.scale = 1;
  addParticles(S, centerOfT(d.tx), centerOfT(d.ty), "#fde68a", 14, 66, 40);
  sfx(S, "built"); showToast(S, `${d.name} is finished!`); logEvent(S, `${d.name} was finished.`);
  S.version++;
}
/* =========================================================
   DRAFT (GACHA)
   ========================================================= */
/** Every role (builder included) can always appear; roles already common in the valley are a bit less likely. */
const ROLE_WEIGHTS: Record<string, number> = {
  farmer: 1.0, lumberjack: 1.0, miner: 1.25, miller: 1.0, chef: 1.0, shepherd: 1.0, builder: 1.6, forager: 1.05,
  fisher: 1.05, beekeeper: 1.05, baker: 1.0, weaver: 1.0, herbalist: 1.05,
};
function weighted<T>(rng: () => number, items: T[], w: (t: T) => number): T {
  let total = 0; for (const i of items) total += Math.max(0.01, w(i));
  let r = rng() * total;
  for (const i of items) { r -= Math.max(0.01, w(i)); if (r <= 0) return i; }
  return items[items.length - 1];
}
export function rollDraftChoices(S: GameState): DraftChoice[] {
  const rng = S.rng;
  const counts: Record<string, number> = {};
  for (const v of S.villagers) counts[v.role] = (counts[v.role] || 0) + 1;
  const hasBuilder = S.villagers.some((v) => v.role === "builder");
  const pendingBuild = S.sites.length > 0 || S.decor.some((d) => d.constructing);
  const forcedBuilder = pendingBuild && !hasBuilder;
  const cats = ["villager", "villager", "animal", "crop", "mill_recipe", "dish", "fishing", "building", "blessing", "chips"];
  const picked: string[] = [];
  if (forcedBuilder) picked.push("villager");
  let guard = 0;
  while (picked.length < 3 && guard++ < 200) {
    const c = pick(rng, cats);
    // 'building' stays a rare pick so sites don't pile up faster than builders can finish them
    const heavy = (c === "building" || c === "villager") && picked.includes(c);
    const rarer = c === "building" && rng() < 0.55;
    if ((heavy || rarer) && c !== "villager") continue;
    if (c === "villager" && picked.filter((p) => p === "villager").length >= 2) continue;
    picked.push(c);
  }
  while (picked.length < 3) { const c = pick(rng, ["building", "mill_recipe", "dish", "blessing"].filter((x) => !picked.includes(x))); picked.push(c); }
  const usedNames = new Set(S.villagers.map((v) => v.name));
  const freshNames = VILLAGER_NAMES.filter((n) => !usedNames.has(n));
  const namePool = [...(freshNames.length ? freshNames : VILLAGER_NAMES)];
  let builderGiven = false;
  let villagerCards = 0;
  return picked.map((cat): DraftChoice => {
    if (cat === "villager") {
      villagerCards++;
      let r: RoleDef;
      if (forcedBuilder && !builderGiven) { r = roleById("builder"); builderGiven = true; }
      else r = weighted(rng, ROLES, (role) => (ROLE_WEIGHTS[role.id] ?? 1) / (1 + 0.5 * (counts[role.id] || 0)));
      // If a pending build has no builder yet, make sure one of the cards offers one
      if (villagerCards === picked.filter((p) => p === "villager").length && pendingBuild && !hasBuilder && !builderGiven) { r = roleById("builder"); builderGiven = true; }
      const ni = Math.floor(rng() * namePool.length);
      const name = namePool.splice(ni, 1)[0] ?? pick(rng, VILLAGER_NAMES);
      const desc = r.id === "builder" ? "Arrives to build new village projects." : r.swims ? "A strong swimmer who fishes from the pier." : "Arrives to live in Breezevale.";
      return { cat: "New Villager", title: `${name} · ${r.label}`, desc, icon: { kind: "role", roleId: r.id }, data: { cat: "villager", roleId: r.id, name }, chips: 3 };
    }
    if (cat === "animal") {
      const locked = ANIMALS.filter((a) => !S.animals.some((x) => x.type === a.id));
      const a = pick(rng, locked.length ? locked : ANIMALS);
      return { cat: "Farm Animal", title: a.name, desc: a.desc, icon: { kind: "item", itemId: a.produce }, data: { cat: "animal", animalId: a.id }, chips: 3 };
    }
    if (cat === "crop") {
      const locked = CROPS.filter((x) => !S.unlockedCrops.includes(x.id));
      const c = pick(rng, locked.length ? locked : CROPS);
      return { cat: "Crop Seed", title: c.name, desc: `Thrives in ${c.seasons.join(", ")}.`, icon: { kind: "item", itemId: c.id }, data: { cat: "crop", cropId: c.id }, chips: 3 };
    }
    if (cat === "mill_recipe") {
      const locked = MILL_RECIPES.filter((x) => !S.unlockedMill.includes(x.id) && !x.starter);
      const r = pick(rng, locked.length ? locked : MILL_RECIPES);
      return { cat: "Mill Recipe", title: r.name, desc: costText(r.req), icon: { kind: "item", itemId: r.out }, data: { cat: "mill_recipe", recipeId: r.id }, chips: 3 };
    }
    if (cat === "dish") {
      const locked = KITCHEN_DISHES.filter((x) => !S.unlockedDishes.includes(x.id) && !x.starter);
      const d = pick(rng, locked.length ? locked : KITCHEN_DISHES);
      return { cat: "Kitchen Dish", title: d.name, desc: costText(d.req), icon: { kind: "item", itemId: d.out }, data: { cat: "dish", dishId: d.id }, chips: 3 };
    }
    if (cat === "fishing") {
      return { cat: "River Catch", title: "River Fish Guide", desc: "Learn where each season's fish bite, day & night.", icon: { kind: "specimen", spec: "fish", id: pick(rng, ["trout", "golden_carp", "moonlight_koi", "starfin"]) }, data: { cat: "fishing" }, chips: 3 };
    }
    if (cat === "building") {
      const idx = Math.floor(rng() * BUILDINGS_DRAFT.length);
      const b = BUILDINGS_DRAFT[idx];
      const cost = costText(b.cost ?? {});
      return { cat: "Building Site", title: b.name, desc: `${b.desc}. Needs ${cost || "nothing"}; a builder must build it.`, icon: { kind: "icon", name: b.kind === "mill" || b.kind === "upgrade" ? "mill" : "crate" }, data: { cat: "building", defIndex: idx }, chips: 3 };
    }
    if (cat === "blessing") {
      const blIndex = Math.floor(rng() * BLESSINGS.length);
      const bl = BLESSINGS[blIndex];
      const nm = bl.weather === "Rain" ? "rain" : bl.weather === "Windy" ? "wind" : bl.weather === "Blossom" ? "blossom" : "sun";
      return { cat: "Weather Gift", title: bl.name, desc: bl.desc, icon: { kind: "icon", name: nm }, data: { cat: "blessing", blIndex }, chips: 3 };
    }
    return { cat: "Supplies", title: "Village Chips", desc: "A pile of building chips for projects that need materials.", icon: { kind: "chips" }, data: { cat: "chips" }, chips: 0 };
  });
}
export function openDraft(S: GameState) {
  if (!S.draftReady) return;
  if (!S.draftChoices.length) S.draftChoices = rollDraftChoices(S);
  sfx(S, "open"); S.draftOpen = true; S.version++;
}
export function closeDraft(S: GameState) { S.draftOpen = false; S.version++; }