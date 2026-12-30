import { millOf } from "./data";
import { placeSite as placeBridge } from "./engine";
/*
 * Breezevale — simulation loop: draft application, per-villager tick, world update, season/weather.
 * Uses the state & helpers from engine.ts.
 */
import {
  BLESSINGS, BUILDINGS_DRAFT, CROPS, FISHING_DEF, FISH_NAMES, ITEMS, KITCHEN_DISHES, MILL_RECIPES, SEASON_DAYS,
  SEASON_PALETTE, SEASONS, TILE, TILE_TYPE, WEATHER_INFO, WILD_ANIMALS_DEF, WILD_PLANTS_DEF, hobbyLabel,
} from "./data";
import {
  addFloater, addParticles, addRipple, buildingDef, canAfford, canSwimHere, canWalk, cellEnterable, centerOfT, clamp, completeDecor, completeSite,
  COLS, createEmptyState, decide, dishRecipe, finishHobby, followRoute, generateWorld, getWindMult, idlePoints, isDuskOrNight, isNight, isRain, itemName,
  logEvent, maybeFishJump as fishJump, millRecipe, placeSite, populateWildEdibles, recordDiscovery, ROWS, roleById, routeTo, showToast, spawnAnimal, spawnVillager,
  sfx, spawnWildCritter, speedOf, startKitchenJob, startMillJob, timeOfDay, tileOf, totalDiscovered, tryLedge, updateSocial, updateWater as updateWaterFn, villagerById, WORLD_H, WORLD_W,
  type Building, type Cell, type Decor, type DraftChoice, type GameState, type Site, type Vec, type Villager,
} from "./engine";
/* ---------- generic sprite/tidy hooks filled in by the renderer ---------- */
export type DrawItem = (ctx: CanvasRenderingContext2D, itemId: string, x: number, y: number, size: number) => void;
/* =========================================================
   SITE HELPERS
   ========================================================= */
export function siteLabel(s: Site) { return buildingDef(s.type).name; }
export function siteCost(s: Site): [string, number, number][] {
  return Object.keys(s.need).map((k) => [k, s.have[k] ?? 0, s.need[k]] as [string, number, number]);
}
/* =========================================================
   APPLY A DRAFT CHOICE
   ========================================================= */
export function applyDraft(S: GameState, idx: number) {
  const c = S.draftChoices[idx];
  if (!c) return;
  const d = c.data;
  S.draftsPicked++;
  let toast = c.title;
  if (d.cat === "villager") {
    const v = spawnVillager(S, d.roleId, d.name);
    logEvent(S, `${v.name} (${v.roleLabel}) moved in.`);
  } else if (d.cat === "animal") { spawnAnimal(S, d.animalId); logEvent(S, `${c.title} joined the pasture.`); }
  else if (d.cat === "crop") { if (!S.unlockedCrops.includes(d.cropId)) S.unlockedCrops.push(d.cropId); logEvent(S, `${c.title} seeds added to the farm.`); }
  else if (d.cat === "mill_recipe") { if (!S.unlockedMill.includes(d.recipeId)) S.unlockedMill.push(d.recipeId); logEvent(S, `Windmill recipe learned: ${c.title}`); }
  else if (d.cat === "dish") { if (!S.unlockedDishes.includes(d.dishId)) S.unlockedDishes.push(d.dishId); logEvent(S, `Kitchen recipe learned: ${c.title}`); }
  else if (d.cat === "fishing") {
    // A fish guide: every catchable river fish shows up in the collection as "seen" (count 0 = not caught yet)
    for (const season of SEASONS) for (const row of [FISHING_DEF[season].day, FISHING_DEF[season].night]) for (const f of [...row.common, ...row.uncommon, ...row.rare]) {
      if (S.collection["fish"][f] === undefined) S.collection["fish"][f] = 0;
    }
    logEvent(S, `River fish guide added to the collection.`);
    toast = "River Fish Guide added";
  } else if (d.cat === "building") {
    const def = BUILDINGS_DRAFT[d.defIndex];
    if (def.id === "mill_slot") { S.windmill.slots = Math.min(S.windmill.maxSlots, S.windmill.slots + 1); logEvent(S, `Windmill upgraded: +1 slot`); }
    else if (def.id === "speed_blades") { S.windmill.sailSpeedBonus += 0.25; logEvent(S, `Windmill upgraded: faster sails`); }
    else {
      // Buildings & decor ALWAYS arrive as an unfinished site, never fully built: a builder must bring materials and work.
      const site = placeSiteInternal(S, d.defIndex);
      if (site) {
        const cost = Object.entries(site.need).map(([k, v]) => `${v} ${itemName(k)}`).join(" + ");
        logEvent(S, `Site marked for ${def.name}. A builder must bring ${cost || "their tools"}.`);
        toast = `${def.name}: site marked — waiting for a builder`;
      } else {
        logEvent(S, `No room for ${def.name} right now — try again later.`);
        toast = `No room for ${def.name}`;
      }
    }
  } else if (d.cat === "blessing") {
    const bl = BLESSINGS[d.blIndex];
    S.weather = bl.weather;
    S.weatherTimer = 80;
    if (bl.id === "b_gale") S.windBoostTimer = 22;
    if (bl.id === "b_blossom") { S.villagers.forEach((v) => (v.mood = 100)); spawnWildCritter(S); spawnWildCritter(S); }
    logEvent(S, `${bl.name} swept through the valley`);
  } else if (d.cat === "chips") {
    S.chips += 8;
    logEvent(S, `Village supplies: +8 building chips`);
  }
  showToast(S, toast);
  S.draftReady = false;
  S.draftOpen = false;
  S.draftChoices = [];
  S.draftDuration = 26;
  S.draftTimer = 26;
  S.version++;
}
function placeSiteInternal(S: GameState, defIndex: number): Site | null {
  if (BUILDINGS_DRAFT[defIndex]?.id === "bridge") return placeBridge(S, defIndex);
  return placeSite(S, defIndex);
}
/* =========================================================
   PER-VILLAGER TICK (the act step, once arrived)
   ========================================================= */
export function onArrive(S: GameState, v: Villager) {
  const rng = S.rng;
  const task = v.task ?? "";
  // arrival for a pending social/learn approach is resolved in updateSocial
  if (task.startsWith("learn:")) {
    const tid = Number(task.split(":")[1]);
    const t = villagerById(S, tid);
    if (t && !t.chatPartner && t.state === "idle" && t.timer <= 0.3) {
      const want = [ ...t.hobbyIds ].find((h) => !v.hobbyIds.includes(h));
      if (want && v.hobbyIds.length < 2) { startLearnFromArrive(S, t, v, want); return; }
    }
    v.task = null; v.timer = 0.3; return;
  }
  if (task.startsWith("social:")) {
    const bid = Number(task.split(":")[1]);
    const b = villagerById(S, bid);
    if (b && b.chatPartner === v.id && v.chatT >= 50) { /* updateSocial will start the chat */ v.timer = 60; return; }
    v.task = null; v.timer = 0.3; return;
  }
  if (task.startsWith("forage:")) {
    // pick the ripe wild plant the villager came for, carry it to the pantry
    const wp = v.targetRef ?? S.wildPlants.find((w) => w.id === Number(task.split(":")[1]));
    v.targetRef = null;
    if (wp && wp.ripe) {
      wp.ripe = false; wp.regrow = wp.regrowMax;
      addParticles(S, centerOfT(wp.tx), centerOfT(wp.ty), "#86efac", 6, 40);
      sfx(S, "pluck");
      if (v.altRole) { v.mood = Math.min(100, v.mood + 6); v.altRole = null; }
      v.carrying = wp.item;
      const dest = { kind: "pantry" as const, x: centerOfT(S.pantryCrate.tx), y: centerOfT(S.pantryCrate.ty) + 30 };
      if (routeToPublic(S, v, [dest], false)) { v.haulDest = dest; v.state = "haul"; v.activity = `Carrying ${itemName(wp.item)}`; v.timer = 0; return; }
      v.carrying = null;
      S.resources[wp.item] = (S.resources[wp.item] ?? 0) + 1;
    }
    v.state = "idle"; v.timer = 0.5; v.task = null;
    return;
  }
  if (task.startsWith("crop:")) {
    const crop = S.crops.find((c) => c.id === Number(task.split(":")[1]));
    v.state = "work"; v.workT = 1.6 + rng() * 0.8;
    if (crop) {
      const cdef = CROPS.find((d) => d.id === crop.cropId);
      const ready = crop.stage >= 3;
      v.activity = ready ? `Harvesting ${cdef?.name ?? "crops"}` : `Tending ${cdef?.name ?? "crops"}`;
    }
    return;
  }
  if (task.startsWith("tree:")) {
    const tr = S.trees.find((x) => x.id === Number(task.split(":")[1]));
    v.state = "work"; v.workT = 1.8 + rng() * 0.8;
    if (tr) { tr.shake = 1; v.facing = tr.tx * TILE + TILE / 2 < v.x ? -1 : 1; v.activity = "Chopping wood"; }
    return;
  }
  if (task.startsWith("node:")) {
    const n = S.nodes.find((x) => x.id === Number(task.split(":")[1]));
    v.state = "work"; v.workT = 1.9 + rng() * 0.8;
    if (n) { n.shake = 1; v.facing = n.tx * TILE + TILE / 2 < v.x ? -1 : 1; v.activity = `Mining ${itemName(n.kind)}`; }
    return;
  }
  if (task === "ledge") {
    // At the water's edge: dive in and swim a lap, then come back out
    if (!v.swims || !canSwimHere(S)) { v.state = "idle"; v.timer = 0.5; return; }
    if (v.diveWait > 0) return; // wait at the bank a moment (diveWait is decremented in tick helper below)
    const c = S.grid[tileOf(v.y)][tileOf(v.x)];
    if (c.block === "water") {
      // already in the water: stay a little while swimming
      addRipple(S, v.x, v.y + 6, 16);
      v.emote = { type: "swim", life: 1.2 };
      startLap(S, v);
    } else {
      // at bank/pier: walk into the nearest reachable water
      const start = startCellsFor(S, v);
      const water = pickReachableWater(S, start);
      if (water) { v.route = water.path; v.routeI = 0; v.routeT = 0; v.tx = centerOfT(water.tx); v.ty = centerOfT(water.ty) + 8; v.diveWait = 4; v.activity = "Swimming in the river"; }
      else v.timer = 1;
    }
    return;
  }
  if (task === "eat") {
    const fId = v.carrying;
    if (fId && ITEMS[fId]) {
      v.hunger = Math.min(100, v.hunger + (ITEMS[fId].food || 20));
      v.mood = Math.min(100, v.mood + (ITEMS[fId].mood || 8));
      v.energy = Math.min(100, v.energy + (ITEMS[fId].energy || 5));
      addFloater(S, v.x, v.y - 30, `Yum, ${itemName(fId)}`, "#b45309");
      addParticles(S, v.x, v.y - 10, "#fde68a", 5, 36, 30);
      sfx(S, "eat");
    }
    v.carrying = null; v.state = "idle"; v.timer = 0.5; v.task = null; v.emote = { type: "heart", life: 1.0 };
    return;
  }
  if (task === "sleep") {
    v.state = "sleeping"; v.sleepT = 1.2 + rng() * 1.2; v.activity = "Sleeping"; v.timer = 1.5;
    v.sleepCap = S.second + 75; // never sleep longer than a night
    v.emote = { type: "zzz", life: 1.6 };
    return;
  }
  if (task === "haul" || v.state === "haul") {
    const itemId = v.carrying, dest = v.haulDest;
    v.carrying = null; v.haulDest = null;
    if (itemId && dest) {
      if (dest.kind === "windmill") { S.resources[itemId] = (S.resources[itemId] ?? 0) + 1; addFloater(S, dest.x, dest.y - 18, `+1 ${itemName(itemId)}`, "#3f6212"); addParticles(S, dest.x, dest.y - 10, "#fde68a", 5, 40); sfx(S, "drop"); }
      else if (dest.kind === "kitchen") { S.resources[itemId] = (S.resources[itemId] ?? 0) + 1; addFloater(S, dest.x, dest.y - 18, `+1 ${itemName(itemId)}`, "#b45309"); addParticles(S, dest.x, dest.y - 10, "#fde68a", 5, 40); sfx(S, "drop"); }
      else if (dest.kind === "pantry") { S.resources[itemId] = (S.resources[itemId] ?? 0) + 1; addFloater(S, dest.x, dest.y - 18, `+1 ${itemName(itemId)}`, "#3f6212"); addParticles(S, dest.x, dest.y - 10, "#fde68a", 5, 40); sfx(S, "drop"); }
    }
    if (v.altRole) { v.mood = Math.min(100, v.mood + 6); v.altRole = null; }
    if (v.harvestExtra) {
      const extra = v.harvestExtra; v.harvestExtra = null;
      const dest2 = { kind: "pantry" as const, x: centerOfT(S.pantryCrate.tx), y: centerOfT(S.pantryCrate.ty) + 30 };
      if (routeToPublic(S, v, [dest2], false)) { v.carrying = extra; v.haulDest = dest2; v.state = "haul"; v.activity = `Carrying ${itemName(extra)}`; v.timer = 0; return; }
    }
    v.state = "idle"; v.timer = 0.4; v.task = null;
    return;
  }
  if (task === "tend") {
    const ready = S.animals.find((a) => a.ready);
    if (ready) {
      ready.ready = false; ready.timer = ready.cd;
      if (v.altRole) { v.mood = Math.min(100, v.mood + 6); v.altRole = null; }
      v.carrying = ready.produce;
      v.emote = { type: "heart", life: 1.0 };
      addParticles(S, ready.x, ready.y - 10, "#fda4af", 6, 40);
      sfx(S, "chime");
      // head for a drop-off
      const dest = { kind: "pantry" as const, x: centerOfT(S.pantryCrate.tx), y: centerOfT(S.pantryCrate.ty) + 30 };
      if (routeToPublic(S, v, [dest], false)) { v.haulDest = dest; v.state = "haul"; v.activity = `Carrying ${itemName(ready.produce)}`; v.timer = 0; return; }
      v.carrying = null;
    }
    v.timer = 0.6; v.task = null;
    return;
  }
  if (task === "kitchen") {
    if (S.kitchen.job) { v.activity = "Watching the pot"; v.timer = 2.2; return; }
    const avail = KITCHEN_DISHES.filter((d) => (d.starter || S.unlockedDishes.includes(d.id)) && canAfford(S, d.req));
    if (avail.length) {
      const d = avail[Math.floor(rng() * avail.length)];
      if (startKitchenJob(S, d.id)) { v.activity = `Cooking ${d.name}`; v.timer = 2.4; v.altRole = null; v.emote = { type: "cook", life: 0.9 }; logEvent(S, `${v.name} started ${d.name}`); return; }
    }
    v.timer = 0.8; v.task = null;
    return;
  }
  if (task === "mill") {
    const avail = MILL_RECIPES.filter((r) => (r.starter || S.unlockedMill.includes(r.id)) && (millOf(r.id) === "windmill" || S.buildings.some((b) => b.type === millOf(r.id))) && canAfford(S, r.req));
    if (S.windmill.jobs.length < S.windmill.slots && avail.length) {
      const r = avail[Math.floor(rng() * avail.length)];
      if (startMillJob(S, r.id)) { v.activity = `Milling ${r.name}`; v.timer = 2.0; v.altRole = null; logEvent(S, `${v.name} milled ${r.name}`); return; }
    }
    v.timer = 0.8; v.task = null;
    return;
  }
  if (task.startsWith("fish:")) {
    // At the pier: the fishing loop happens in tick while state === "fish"
    v.timer = 0.2;
    return;
  }
  if (task.startsWith("site:")) {
    const s = S.sites.find((x) => x.id === Number(task.split(":")[1]));
    if (!s) { v.carrying = null; v.task = null; v.timer = 0.3; return; }
    if (v.state === "siteDeliver") {
      if (s.builderId === v.id) s.builderId = null;
      s.retryT = 0;
      if (v.carrying) {
        s.have[v.carrying] = (s.have[v.carrying] ?? 0) + 1;
        addFloater(S, v.x, v.y - 28, `+1 ${itemName(v.carrying)} delivered`, "#166534");
        addParticles(S, v.x, v.y - 10, "#bbf7d0", 6, 40);
        sfx(S, "drop");
        v.carrying = null;
      }
      v.state = "idle"; v.task = null; v.timer = 0.35;
      return;
    }
    // build: hammer away in ticks until the site completes
    v.state = "build"; v.buildT = 0.8; s.builderId = v.id;
    v.activity = `Building ${buildingDef(s.type).name}`;
    return;
  }
  if (task.startsWith("decor:")) {
    const d = S.decor.find((x) => x.id === Number(task.split(":")[1]));
    if (!d || !d.constructing) { v.task = null; v.timer = 0.3; return; }
    v.state = "construct"; v.buildT = 0.8; d.builderId = v.id;
    v.activity = `Building ${d.name}`;
    return;
  }
  if (task === "hobby") { v.timer = 0.2; return; }
  // idle arrival: just stand around (idle timers are managed by the tick loop)
}
function startLearnFromArrive(S: GameState, teacher: Villager, learner: Villager, share: string) {
  teacher.chatPartner = learner.id; learner.chatPartner = teacher.id; teacher.chatT = 2.8; learner.chatT = 2.8;
  teacher.state = "chat"; learner.state = "chat";
  teacher.facing = Math.atan2(learner.y - teacher.y, learner.x - teacher.x); learner.facing = Math.atan2(teacher.y - learner.y, teacher.x - learner.x);
  teacher.activity = `Showing ${learner.name} ${hobbyLabel(share)}`; learner.activity = `Learning ${hobbyLabel(share)} from ${teacher.name}`;
  S.social.push({ key: S.socialUid++, text: `Want to try ${hobbyLabel(share)}?`, x: teacher.x, y: teacher.y - 34, ttl: 3.6, t: 0, dur: 3.6, kind: "learn" });
  S.social.push({ key: S.socialUid++, text: "Teach me!", x: learner.x, y: learner.y - 34, ttl: 3.6, t: 0, dur: 3.6, kind: "learn" });
  teacher.socialCd = learner.socialCd = 10;
  teacher.socialPrev = "idle"; learner.socialPrev = "idle";
  teacher.route = []; teacher.routeI = 0; teacher.task = null; teacher.curIdle = null; teacher.activeHobby = null;
  learner.route = []; learner.routeI = 0; learner.task = null; learner.curIdle = null; learner.timer = 0;
  for (const [p, o] of [[teacher, learner], [learner, teacher]] as const) { p.social = Math.min(100, p.social + 18); p.mood = Math.min(100, p.mood + 9); p.friends[o.id] = (p.friends[o.id] || 0) + 2; }
  learner.hobbyIds.push(share);
  learner.mood = Math.min(100, learner.mood + 8);
  sfx(S, "chime");
  showToast(S, `${learner.name} learned ${hobbyLabel(share)} from ${teacher.name}`);
  logEvent(S, `${learner.name} picked up ${hobbyLabel(share)} from ${teacher.name}.`);
  addParticles(S, learner.x, learner.y - 22, "#fde68a", 10, 52, 20);
}
const pantryDropOf = (S: GameState) => ({ kind: "pantry" as const, x: centerOfT(S.pantryCrate.tx), y: centerOfT(S.pantryCrate.ty) + 30 });
/* ---------- tiny route helpers (engine's flood isn't exported, so a small BFS is enough for swim laps) ---------- */
function startCellsFor(S: GameState, v: Villager): number[] {
  const sx = tileOf(v.x), sy = tileOf(v.y);
  const out: number[] = [];
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nx = sx + dx, ny = sy + dy;
    if (cellEnterable(S, nx, ny, true)) out.push(ny * COLS + nx);
  }
  return out;
}
function pickReachableWater(S: GameState, start: number[]): { path: number[]; tx: number; ty: number } | null {
  const prev = new Int32Array(COLS * ROWS).fill(-2);
  const q: number[] = [];
  for (const s of start) { if (prev[s] === -2) { prev[s] = -1; q.push(s); } }
  for (let h = 0; h < q.length; h++) {
    const cur = q[h]; const cx = cur % COLS, cy = (cur - cx) / COLS;
    if (S.grid[cy][cx].block === "water") {
      const path: number[] = []; for (let c = cur; c !== -1; c = prev[c]) path.push(c); path.reverse();
      return { path, tx: cx, ty: cy };
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = ny * COLS + nx; if (prev[ni] !== -2) continue;
      if (!cellEnterable(S, nx, ny, true)) continue;
      prev[ni] = cur; q.push(ni);
    }
  }
  return null;
}
function startLap(S: GameState, v: Villager) {
  // swim a few tiles up/down the river and back out at the same bank tile
  const cx = tileOf(v.x), cy = tileOf(v.y);
  const path = [cy * COLS + cx];
  const dir = S.rng() < 0.5 ? -1 : 1;
  let ly = cy;
  for (let k = 1; k <= 3; k++) { const ny = cy + dir * k; if (ny < 0 || ny >= ROWS) break; if (S.grid[ny][cx].block === "water") { path.push(ny * COLS + cx); ly = ny; } else break; }
  if (path.length > 1) { for (let i = path.length - 2; i >= 0; i--) path.push(path[i]); }
  else {
    // paddle sideways within the water
    for (const dx of [1, -1]) { const nx = cx + dx; if (nx >= 0 && nx < COLS && S.grid[cy][nx].block === "water") { path.push(cy * COLS + nx, cy * COLS + cx); break; } }
  }
  void ly;
  v.route = path; v.routeI = 0; v.routeT = 0; v.tx = centerOfT(cx); v.ty = centerOfT(cy) + 8;
  v.ledgeT = 3 + S.rng() * 2;
}
/* =========================================================
   VILLAGER TICK
   ========================================================= */
function tickVillager(S: GameState, v: Villager, dt: number) {
  const rng = S.rng;
  const working = v.state === "work" || v.state === "haul" || v.state === "build" || v.state === "construct" || v.state === "siteDeliver";
  const asleep = v.state === "sleeping";
  if (!asleep) v.hunger = Math.max(0, v.hunger - dt * (working ? 0.62 : 0.36));
  v.energy = Math.max(0, v.energy - dt * (asleep ? 0 : working || v.state === "ledge" || v.state === "fish" ? 0.5 : 0.24));
  v.social = Math.max(0, v.social - dt * (S.villagers.length > 1 ? 0.42 : 0.16));
  const targetMood = Math.round(v.hunger * 0.34 + v.energy * 0.3 + v.social * 0.36 + (S.weather === "Blossom" ? 10 : 0) + Math.min(10, S.decor.filter((d) => d.done).length * 1.5));
  v.mood += (clamp(targetMood, 8, 100) - v.mood) * Math.min(1, dt * 0.25);
  if (v.emote) { v.emote.life -= dt; if (v.emote.life <= 0) v.emote = null; }
  if (v.think) { v.think.life -= dt; if (v.think.life <= 0) v.think = null; }
  if (v.wet > 0) v.wet = Math.max(0, v.wet - dt);
  if (v.altLeft > 0 && v.state === "idle") { v.altLeft -= dt; if (v.altLeft <= 0) { v.altRole = null; if (!v.chatPartner) { v.route = []; v.task = null; v.timer = Math.min(v.timer, 0.2); } } }
  if (v.diveWait > 0) v.diveWait -= dt;
  if (v.buildRest !== undefined && v.buildRest > 0) v.buildRest -= dt;
  const onWaterNow = S.grid[tileOf(v.y)]?.[tileOf(v.x)]?.block === "water";
  if (onWaterNow && !v.swims) {
    // Safety net: nobody who can't swim may ever stand on water. Put them back on the nearest bank tile.
    const c = nearestLand(S, v.x, v.y);
    v.x = c.x; v.y = c.y; v.route = []; v.routeI = 0; v.water = false;
  }
  // —— chat: greeting or conversation in progress
  if (v.chatPartner !== null && (v.state === "greet" || v.state === "chat") && v.chatT < 50) {
    v.chatT -= dt;
    if (v.chatT <= 0) endChat(S, v);
    return;
  }
  // —— walking along a route
  if (v.route.length) {
    const arrived = follow(S, v, dt, speedOfV(v));
    updateWater(S, v, dt, !arrived);
    if (!arrived) return;
    // a follow-up leg (e.g. the second harvest basket) may already be planned: keep walking it
    if (v.routeI < v.route.length) return;
    v.routeI = 0;
    onArrive(S, v);
    // onArrive may have started a new state; loop continues next frame
    if (v.state === "sleeping" || v.state === "build" || v.state === "construct" || v.state === "fish" || v.state === "hobby" || v.state === "chat" || v.state === "greet") return;
    if (v.route.length) return;
  } else {
    updateWater(S, v, dt, false);
  }
  // —— sleeping
  if (asleep) {
    v.energy = Math.min(100, v.energy + dt * 14);
    // tired people rest through the night (and still eat when they wake up peckish)
    const snacks = ["bread", "campfire_toast", "berries", "berry_compote", "apple", "honey_loaf"].reduce((n, k) => n + (S.resources[k] ?? 0), 0);
    if (v.hunger < 38 && snacks > 0) { v.state = "idle"; v.timer = 0.1; v.activity = "Waking up hungry"; return; }
    v.sleepT -= dt;
    if (v.sleepT <= 0) {
      v.emote = { type: "zzz", life: 1.5 };
      if ((v.energy >= 86 && !(isNight(S) && v.energy < 97)) || (v.sleepCap !== undefined && S.second > v.sleepCap)) {
        v.state = "idle"; v.timer = 0.4; v.activity = "Waking up"; v.task = null;
      } else v.sleepT = 1.6;
    }
    return;
  }
  // —— hobby in progress
  if (v.state === "hobby") {
    v.hobbyTimer -= dt;
    if (v.activeHobby === "music" && Math.random() < dt * 1.4) { v.emote = { type: "music", life: 1.1 }; if (Math.random() < 0.35) sfx(S, "lute"); }
    if (v.activeHobby === "sky") { v.emote = { type: "star", life: 1.2 }; }
    if (v.activeHobby === "carving" && Math.random() < dt * 2) { v.emote = { type: "carve", life: 0.8 }; sfx(S, "whittle"); }
    if (v.activeHobby === "flavor" && Math.random() < dt * 1.4) v.emote = { type: "bubbles", life: 0.8 };
    if (v.activeHobby === "insects" && v.hobbyTarget) {
      const c = S.critters.find((x) => x.id === v.hobbyTarget!.id);
      if (c) { c.caught = true; c.x += (v.x - c.x) * dt * 0.5; c.y += (v.y - c.y) * dt * 0.5; }
      if (Math.random() < dt * 3) v.emote = { type: "net", life: 0.5 };
    }
    if (v.hobbyTimer <= 0) finishHobbyFromHere(S, v);
    return;
  }
  // —— fishing at the pier
  if (v.state === "fish") {
    v.fishT -= dt;
    if (v.fishT <= 0) { v.state = "idle"; v.timer = 0.4; v.task = null; v.fishItem = null; v.activity = "Done fishing"; return; }
    v.fishCd -= dt;
    if (v.fishCd <= 0) {
      v.fishCd = 2.6 + rng() * 2.2;
      v.emote = { type: "cast", life: 0.8 };
      addRipple(S, v.fpx + (rng() < 0.5 ? -TILE : TILE), v.fpy + 4, 12);
      sfx(S, "cast");
      maybeFishJump(S, v);
    }
    return;
  }
  // —— gathering work: a few seconds of chopping / mining / harvesting, then carry the yield home
  if (v.state === "work") {
    v.workT = (v.workT ?? 1) - dt;
    v.hammerT = 0.25;
    if (v.workT > 0) return;
    const id = Number((v.task ?? "").split(":")[1]);
    if ((v.task ?? "").startsWith("tree:")) {
      const tr = S.trees.find((x) => x.id === id);
      if (tr && !tr.stump) {
        tr.hp -= 1;
        addParticles(S, centerOfT(tr.tx), centerOfT(tr.ty) - 10, tr.kind === "pine" ? "#3f764d" : SEASON_PALETTE[S.season].oak, 6, 44, 80);
        sfx(S, "chop");
        if (tr.hp <= 0) { tr.stump = true; tr.regrow = 38; tr.hp = 3; v.emote = { type: "effort", life: 0.8 }; }
        if (v.altRole) { v.mood = Math.min(100, v.mood + 5); v.altRole = null; }
        if (routeToPublic(S, v, [pantryDropOf(S)], false)) { v.carrying = "wood"; v.haulDest = pantryDropOf(S); v.state = "haul"; v.activity = "Carrying Wood"; v.timer = 0; v.task = null; return; }
      }
      v.state = "idle"; v.timer = 0.4; v.task = null; return;
    }
    if ((v.task ?? "").startsWith("node:")) {
      const n = S.nodes.find((x) => x.id === id);
      if (n && n.respawn <= 0) {
        n.hp -= 1;
        addParticles(S, centerOfT(n.tx), centerOfT(n.ty), "#cbd5e1", 6, 46, 90);
        sfx(S, "chop");
        if (n.hp <= 0) { n.respawn = 42; n.hp = n.maxHp; }
        if (v.altRole) { v.mood = Math.min(100, v.mood + 5); v.altRole = null; }
        if (routeToPublic(S, v, [pantryDropOf(S)], false)) { v.carrying = n.kind; v.haulDest = pantryDropOf(S); v.state = "haul"; v.activity = `Carrying ${itemName(n.kind)}`; v.timer = 0; v.task = null; return; }
      }
      v.state = "idle"; v.timer = 0.4; v.task = null; return;
    }
    if ((v.task ?? "").startsWith("crop:")) {
      const crop = S.crops.find((c) => c.id === id);
      if (crop) {
        const cdef = CROPS.find((d) => d.id === crop.cropId);
        const seasonOk = cdef ? cdef.seasons.includes(S.season) : true;
        if (crop.stage >= 3) {
          const destP = { kind: "pantry" as const, x: centerOfT(S.pantryCrate.tx), y: centerOfT(S.pantryCrate.ty) + 30 };
          if (!routeToPublic(S, v, [destP], false)) { v.state = "idle"; v.timer = 0.4; v.task = null; return; }
          v.carrying = crop.cropId; v.haulDest = destP;
          v.state = "haul"; v.timer = 0; v.activity = `Carrying ${cdef?.name ?? "crops"}`; v.task = null;
          v.harvestExtra = crop.cropId; // a second basket follows the first delivery
          crop.stage = 1; crop.growth = 0; crop.watered = true;
          addParticles(S, centerOfT(crop.tx), centerOfT(crop.ty), "#fde68a", 6, 44, 80);
          sfx(S, "pluck");
          if (v.altRole) { v.mood = Math.min(100, v.mood + 5); v.altRole = null; }
          return;
        }
        if (seasonOk && crop.watered) { crop.growth += 0.12; sfx(S, "water"); addParticles(S, centerOfT(crop.tx), centerOfT(crop.ty) + 6, "#93c5fd", 4, 30, 90); }
      }
      v.state = "idle"; v.timer = 0.4; v.task = null; return;
    }
    v.state = "idle"; v.timer = 0.3; v.task = null; return;
  }
  // —— building / constructing: hammer in ticks
  if (v.state === "build" || v.state === "construct") {
    const id = Number((v.task ?? "").split(":")[1]);
    if (v.state === "build") {
      const s = S.sites.find((x) => x.id === id);
      if (!s) { v.state = "idle"; v.task = null; v.timer = 0.4; return; }
      if (s.phase === "deliver") { v.state = "idle"; v.task = null; v.timer = 0.3; return; }
      v.buildT -= dt;
      v.facing = -1;
      if (v.buildT <= 0) {
        v.buildT = 0.72; v.hammerT = 0.3; v.emote = { type: "hammer", life: 0.4 };
        s.progress += 0.72 / s.buildTime;
        addParticles(S, centerOfT(s.tx + s.w - 0.5), centerOfT(s.ty + s.h - 0.6), "#e7d3a8", 3, 34, 90);
        sfx(S, "hammer");
        if (s.progress >= 1) { s.progress = 1; completeSiteFromHere(S, s); v.state = "idle"; v.task = null; v.timer = 0.5; v.emote = { type: "heart", life: 1.2 }; }
      }
      return;
    }
    const d = S.decor.find((x) => x.id === id);
    if (!d || !d.constructing) { v.state = "idle"; v.task = null; v.timer = 0.4; return; }
    v.buildT -= dt; v.facing = -1;
    if (v.buildT <= 0) {
      v.buildT = 0.72; v.hammerT = 0.3; v.emote = { type: "hammer", life: 0.4 };
      d.progress += 0.72 / d.buildTime;
      addParticles(S, centerOfT(d.tx), centerOfT(d.ty), "#e7d3a8", 3, 34, 90);
      sfx(S, "hammer");
      if (d.progress >= 1) { completeDecorFromHere(S, d); v.state = "idle"; v.task = null; v.timer = 0.5; v.emote = { type: "heart", life: 1.2 }; }
    }
    return;
  }
  if (v.hammerT > 0) v.hammerT -= dt;
  // —— swimming lap: when the lap route ends, climb out and idle
  if (v.state === "ledge" && v.ledgeT > 0 && !v.route.length) {
    v.ledgeT -= dt;
    if (v.ledgeT <= 0) {
      if (v.water) { startLap(S, v); v.ledgeT = 2.5 + rng() * 2; v.activity = "Splashing in the river"; addParticles(S, v.x, v.y + 4, "rgba(235,246,255,0.95)", 4, 44, 120); sfx(S, "splash"); }
      else { v.state = "idle"; v.task = null; v.timer = 0.5; v.ledgeT = 6 + rng() * 6; }
    }
    return;
  }
  // —— span of waiting at the current spot
  if (v.timer > 0) {
    v.timer -= dt;
    if (v.timer > 0) return;
    // a leftover action state (forage, fish, hobby...) without a timer: settle into idle before choosing again
    if (v.state !== "idle" && v.state !== "sleeping" && v.chatPartner === null) { v.state = "idle"; v.task = null; v.targetRef = null; v.timer = 0.15; return; }
    // finished waiting: decide the next thing
    v.task = null;
    if (v.chatPartner !== null) return;
    decideNext(S, v);
    return;
  }
  // arrived & no timer: hover until timer set, or act
  if (v.state === "idle" && v.timer <= 0) {
    if (v.chatPartner === null) { v.timer = 1.2 + rng() * 2.2; if (v.task === null) v.activity = "Idle"; }
  }
}
function endChat(S: GameState, v: Villager) {
  const b = villagerById(S, v.chatPartner);
  if (b && b.chatPartner === v.id) { b.chatPartner = null; b.chatT = 0; b.state = b.socialPrev === "hobby" && b.activeHobby ? "hobby" : "idle"; b.timer = b.state === "hobby" ? 0.4 : 0.5; b.task = null; }
  v.chatPartner = null; v.chatT = 0;
  v.state = v.socialPrev === "hobby" && v.activeHobby ? "hobby" : "idle";
  v.timer = v.state === "hobby" ? 0.4 : 0.5; v.task = null;
  void S;
}
/* ---------- helpers that call into engine internals through re-exported functions ---------- */
function decideNext(S: GameState, v: Villager) { decide(S, v); }
function finishHobbyFromHere(S: GameState, v: Villager) { finishHobby(S, v); }
function follow(S: GameState, v: Villager, dt: number, spd: number) { return followRoute(S, v, dt, spd, 6); }
function routeToPublic(S: GameState, v: Villager, goals: Vec[], allowWater: boolean) { return routeTo(S, v, goals, allowWater); }
function speedOfV(v: Villager) { return speedOf(v); }
function maybeFishJump(S: GameState, v: Villager) { fishJump(S, v); }
function completeSiteFromHere(S: GameState, s: Site) { completeSite(S, s); }
function completeDecorFromHere(S: GameState, d: Decor) { completeDecor(S, d); }
function updateWater(S: GameState, v: Villager, dt: number, moving: boolean) { updateWaterFn(S, v, dt, moving); }
function nearestLand(S: GameState, x: number, y: number): Vec {
  const cx = tileOf(x), cy = tileOf(y);
  for (let r = 1; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const nx = cx + dx, ny = cy + dy;
    if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
    if (cellEnterable(S, nx, ny, false)) return { x: centerOfT(nx), y: centerOfT(ny) };
  }
  return { x: centerOfT(S.plaza.tx), y: centerOfT(S.plaza.ty) };
}
/* =========================================================
   WORLD UPDATE
   ========================================================= */
export function update(S: GameState, rawDt: number) {
  if (S.paused) { for (let i = 0; i < S.social.length; i++) { S.social[i].ttl -= rawDt; } S.social = S.social.filter((m) => m.ttl > 0); return; }
  const dt = Math.min(0.05, rawDt) * S.speed;
  const rng = S.rng;
  S.version++;
  S.second += dt;
  // time of day
  const prevTime = S.timeMin;
  S.timeMin += dt * 6;
  if (S.timeMin >= 1440) {
    S.timeMin -= 1440; S.day++;
    if (S.rng() < 0.6) {
      const events: [string, () => void][] = [
        ["A travelling merchant left planks", () => { S.resources.planks = (S.resources.planks ?? 0) + 3; }],
        ["Village festival! Spirits are high", () => S.villagers.forEach((v) => { v.mood = Math.min(100, v.mood + 20); })],
        ["A shooting star left a gem", () => { S.resources.gem = (S.resources.gem ?? 0) + 1; }],
        ["Bumper harvest!", () => { S.resources.wheat = (S.resources.wheat ?? 0) + 4; }],
        ["The river brought a big catch", () => { S.resources.fish = (S.resources.fish ?? 0) + 3; }],
      ];
      const [msg, run] = events[Math.floor(S.rng() * events.length)]; run(); logEvent(S, msg); showToast(S, msg);
    }
    // builders start a new cottage when beds run short (2 per cottage)
    const ci = BUILDINGS_DRAFT.findIndex((b) => b.id === "cottage");
    if (S.villagers.some((v) => v.role === "builder") && S.villagers.length > 2 * S.buildings.filter((b) => b.type === "cottage").length && !S.sites.some((s) => s.type === ci)) placeSiteInternal(S, ci);
    if ((S.day - 1) % SEASON_DAYS === 0) advanceSeason(S);
  }
  // weather clock
  if (S.weatherTimer > 0) {
    S.weatherTimer -= dt;
    if (S.weatherTimer <= 0) {
      S.weatherTimer = 70 + rng() * 45;
      const bias = SEASON_PALETTE[S.season].weatherBias;
      let w = bias[Math.floor(rng() * bias.length)];
      if (w === S.weather) w = bias[Math.floor(rng() * bias.length)];
      if (w !== S.weather) { S.weather = w; if (w === "Rain" || w === "Storm") puddles(S); if (w === "Storm") sfx(S, "thunder"); logEvent(S, `The weather turns ${w.toLowerCase()}.`); }
    }
  }
  if (S.windBoostTimer > 0) S.windBoostTimer -= dt;
  if (S.toastTimer > 0) S.toastTimer -= dt;
  // draft timer
  if (!S.draftReady) {
    S.draftTimer -= dt;
    if (S.draftTimer <= 0) { S.draftReady = true; S.draftTimer = 0; sfx(S, "draft"); }
  }
  // windmill sails
  S.windmill.sailAngle = (S.windmill.sailAngle + dt * 0.9 * getWindMult(S)) % (Math.PI * 2);
  for (const m of S.windmill.auxMills) m.angle = (m.angle + dt * 0.8 * getWindMult(S)) % (Math.PI * 2);
  // mill jobs
  for (let i = S.windmill.jobs.length - 1; i >= 0; i--) {
    const j = S.windmill.jobs[i];
    j.progress += dt * getWindMult(S);
    if (j.progress >= j.duration) {
      const r = millRecipe(j.recipeId);
      S.windmill.jobs.splice(i, 1);
      if (r) { S.windmill.outputs.push({ itemId: r.out }); S.windmill.outputs = S.windmill.outputs.slice(-8); logEvent(S, `Windmill finished ${r.name}`); sfx(S, "bell"); }
    }
  }
  // kitchen job
  if (S.kitchen.job) {
    S.kitchen.job.progress += dt;
    if (S.kitchen.job.progress >= S.kitchen.job.duration) {
      const d = dishRecipe(S.kitchen.job.dishId);
      S.kitchen.job = null;
      if (d) { S.resources[d.out] = (S.resources[d.out] ?? 0) + 1; logEvent(S, `Kitchen finished ${d.name}`); sfx(S, "bell"); addFloater(S, centerOfT(S.kitchen.tx + 1), centerOfT(S.kitchen.ty + 2) - 10, `+1 ${itemName(d.out)}`, "#b45309"); }
    }
  }
  // crops & wild plants & trees & nodes
  const cropMult = SEASON_PALETTE[S.season].cropMult * (WEATHER_INFO[S.weather]?.regrow ?? 1);
  const greenhouse = S.decor.some((d) => d.type === "greenhouse" && d.done);
  for (const c of S.crops) {
    const def = CROPS.find((x) => x.id === c.cropId);
    if (!def) continue;
    const canGrow = (def.seasons.includes(S.season) || greenhouse) && c.watered;
    if (canGrow && c.stage < 3) {
      c.growth += (dt * cropMult) / def.growSec;
      if (c.growth >= 1) { c.growth = 0; c.stage++; if (c.stage === 3) addParticles(S, centerOfT(c.tx), centerOfT(c.ty), "#fde68a", 4, 30, 40); }
    }
    if (!c.watered && (S.weather === "Rain" || S.weather === "Storm")) c.watered = true;
  }
  for (const w of S.wildPlants) {
    if (!w.ripe) { w.regrow += dt * (WEATHER_INFO[S.weather]?.regrow ?? 1) * 1.6; if (w.regrow >= w.regrowMax) { w.ripe = true; w.regrow = 0; } }
  }
  for (const t of S.trees) {
    if (t.shake > 0) t.shake = Math.max(0, t.shake - dt * 3);
    if (t.stump) { t.regrow -= dt; if (t.regrow <= 0) { t.stump = false; t.hp = 3; } }
  }
  for (const n of S.nodes) { if (n.shake > 0) n.shake = Math.max(0, n.shake - dt * 3); if (n.respawn > 0) n.respawn -= dt; }
  // sites: retry timers + progress
  for (const s of S.sites) {
    if (s.retryT > 0) s.retryT -= dt;
    if (s.phase === "deliver" && s.builderId !== null) {
      const b = villagerById(S, s.builderId);
      if (!b || b.task !== "site:" + s.id) { s.builderId = null; s.retryT = Math.min(s.retryT, 1.5); }
    }
    if (s.phase === "deliver" && s.retryT <= 0) {
      const id = s.type;
      const all = Object.keys(s.need).every((k) => (s.have[k] ?? 0) >= s.need[k]);
      if (all) {
        s.phase = "build"; s.progress = 0; s.builderId = null; s.retryT = 0;
        logEvent(S, `Materials for ${buildingDef(id).name} are in — the builder can start!`);
        addParticles(S, centerOfT(s.tx + s.w / 2), centerOfT(s.ty + s.h / 2), "#bbf7d0", 10, 46);
        sfx(S, "chime");
      }
    }
    if (s.phase === "build" && s.builderId !== null) {
      const b = villagerById(S, s.builderId);
      if (!b || (b.task !== "site:" + s.id && b.state !== "build")) s.builderId = null;
    }
  }
  for (const d of S.decor) {
    if (!d.constructing) continue;
    if (d.retryT > 0) d.retryT -= dt;
    if (d.builderId !== null) {
      const b = villagerById(S, d.builderId);
      if (!b || (b.task !== "decor:" + d.id && b.state !== "construct")) d.builderId = null;
    }
  }
  // animals wander in the pasture
  for (const a of S.animals) {
    if (!a.ready) { a.timer -= dt; if (a.timer <= 0) { a.ready = true; a.timer = 0; } }
    a.wanderT -= dt;
    const d0 = Math.hypot(a.tx - a.x, a.ty - a.y);
    if (d0 > 4) {
      const sp = a.ready ? 14 : 20;
      const ang = Math.atan2(a.ty - a.y, a.tx - a.x);
      a.x += Math.cos(ang) * sp * dt; a.y += Math.sin(ang) * sp * dt; a.hop += dt * 7;
      if (Math.abs(Math.cos(ang)) > 0.2) a.facing = Math.cos(ang) < 0 ? -1 : 1;
    } else { a.wanderT -= dt; if (a.wanderT <= 0) { a.wanderT = 2.5 + rng() * 3.5; a.tx = (S.barn.tx + 0.7 + rng() * (S.barn.w - 1.4)) * TILE; a.ty = (S.barn.ty + 1.2 + rng() * (S.barn.h - 1.7)) * TILE; } }
    // pasture is never water; keep them inside the barn rect
    a.x = clamp(a.x, (S.barn.tx + 0.35) * TILE, (S.barn.tx + S.barn.w - 0.35) * TILE);
    a.y = clamp(a.y, (S.barn.ty + 0.8) * TILE, (S.barn.ty + S.barn.h - 0.3) * TILE);
  }
  // critters
  S.critterSpawnT -= dt;
  if (S.critterSpawnT <= 0) { S.critterSpawnT = 2.5 + rng() * 3; spawnWildCritter(S); }
  for (let i = S.critters.length - 1; i >= 0; i--) {
    const c = S.critters[i];
    c.life -= dt;
    if (c.life <= 0) { S.critters.splice(i, 1); continue; }
    c.turnT -= dt;
    if (c.turnT <= 0) { c.turnT = 1.5 + rng() * 2.5; const a = -Math.atan2(c.vy, c.vx) + (rng() - 0.5) * 2.2; const sp = c.cat === "insects" ? 26 : 18; c.vx = Math.cos(a) * sp; c.vy = Math.sin(a) * sp; }
    const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
    const ok = (def: typeof c.def, tx: number, ty: number) => {
      const cell = S.grid[ty]?.[tx]; if (!cell) return false;
      if (def.hab === "water") return cell.t === TILE_TYPE.WATER;
      if (def.hab === "shore") return cell.t === TILE_TYPE.SAND;
      if (def.hab === "quarry") return cell.t === TILE_TYPE.QUARRY;
      return cell.block !== "water" && !(cell.block === "building");
    };
    if (ok(c.def, tileOf(nx), tileOf(c.y))) c.x = nx; else c.vx = -c.vx;
    if (ok(c.def, tileOf(c.x), tileOf(ny))) c.y = ny; else c.vy = -c.vy;
    c.hop += dt * (c.cat === "insects" ? 14 : 7);
  }
  // fish jumping & fishing catches
  S.fishJumpT -= dt;
  if (S.fishJumpT <= 0) { S.fishJumpT = 1.6 + rng() * 2.6; spawnFishJump(S); }
  for (let i = S.fishJumps.length - 1; i >= 0; i--) {
    const f = S.fishJumps[i];
    f.t += dt;
    if (f.t >= f.dur) {
      S.fishJumps.splice(i, 1);
      if (f.got) {
        // credit the fisher if one is nearby
        const fisher = S.villagers.find((v) => v.state === "fish" && v.fishItem === f.item);
        S.resources[f.item] = (S.resources[f.item] ?? 0) + 1;
        addFloater(S, f.x, f.y - 30, `+1 ${itemName(f.item)}`, "#0369a1");
        recordDiscovery(S, "fish", { id: f.item, name: itemName(f.item), rarity: "Common" }, fisher ?? null);
        logEvent(S, `${fisher ? fisher.name : "A villager"} caught a ${itemName(f.item)}!`);
        addParticles(S, f.x, f.y, "rgba(235,246,255,0.95)", 8, 50, 130);
        sfx(S, "catch");
        if (fisher) { fisher.fishItem = null; fisher.mood = Math.min(100, fisher.mood + 10); fisher.emote = { type: "heart", life: 1.1 }; }
      } else {
        addRipple(S, f.x, f.y, 10);
      }
    }
  }
  // villagers
  for (const v of S.villagers) tickVillager(S, v, dt);
  // social + swim plans
  socialStep(S, dt);
  updateSocialCalls(S, dt);
  ledgeStep(S, v_random(S), dt);
  // social bubbles, ripples, particles
  for (let i = S.social.length - 1; i >= 0; i--) { const m = S.social[i]; m.t += dt; m.ttl -= dt; if (m.ttl <= 0 || m.t > m.dur) S.social.splice(i, 1); }
  for (let i = S.ripples.length - 1; i >= 0; i--) { const r = S.ripples[i]; r.life -= dt; r.r = Math.min(r.maxR, r.r + dt * r.maxR * 2.2); if (r.life <= 0) S.ripples.splice(i, 1); }
  for (let i = S.particles.length - 1; i >= 0; i--) { const p = S.particles[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; if (p.life <= 0) S.particles.splice(i, 1); }
  for (let i = S.floaters.length - 1; i >= 0; i--) { const f = S.floaters[i]; f.life -= dt; f.y -= dt * 18; if (f.life <= 0) S.floaters.splice(i, 1); }
  // timers for UI (kitchen/mill progress bars) are rebuilt each frame
  S.timers.length = 0;
  for (const d of S.decor) if (d.constructing) { /* drawn directly */ }
  // fireflies drift
  for (const f of S.fireflies) {
    f.p += dt;
    f.x += (f.vx + Math.sin(f.p * 0.8) * 14) * dt; f.y += (f.vy + Math.cos(f.p * 0.6) * 10) * dt;
    if (f.x < 0) f.x += WORLD_W; if (f.x > WORLD_W) f.x -= WORLD_W; if (f.y < 0) f.y += WORLD_H; if (f.y > WORLD_H) f.y -= WORLD_H;
  }
  // puddles dry slowly
  for (let i = S.puddles.length - 1; i >= 0; i--) { if (S.weather !== "Rain" && S.weather !== "Storm" && rng() < dt * 0.25) S.puddles.splice(i, 1); }
  void prevTime;
}
function v_random(S: GameState): Villager | null {
  return S.villagers.length ? S.villagers[Math.floor(S.rng() * S.villagers.length)] : null;
}
function spawnFishJump(S: GameState) {
  // a splash in some river cell near the village
  const cands: number[] = [];
  for (let y = 3; y < ROWS - 2; y++) for (let x = 1; x < COLS - 1; x++) {
    const c = S.grid[y][x];
    if (c.t === TILE_TYPE.WATER && c.overlay === "water") cands.push(y * COLS + x);
  }
  if (!cands.length) return;
  const ci = cands[Math.floor(S.rng() * cands.length)];
  S.fishJumps.push({ id: S.uid++, x: centerOfT(ci % COLS), y: centerOfT(Math.floor(ci / COLS)) + 10, item: "fish", t: 0, dur: 0.8, dir: S.rng() < 0.5 ? -1 : 1, got: false });
}
function puddles(S: GameState) {
  S.puddles = [];
  for (let k = 0; k < 16; k++) {
    const tx = 10 + Math.floor(S.rng() * 10), ty = 6 + Math.floor(S.rng() * 10);
    if (S.grid[ty]?.[tx] && S.grid[ty][tx].t !== TILE_TYPE.WATER && !S.grid[ty][tx].block) S.puddles.push({ x: (tx + 0.5) * TILE + (S.rng() - 0.5) * 20, y: (ty + 0.6) * TILE + (S.rng() - 0.5) * 14, rx: 12 + S.rng() * 8, ry: 5 + S.rng() * 3 });
  }
}
/* ---------- social & swim scheduling (light wrappers around engine internals) ---------- */
function socialStep(S: GameState, dt: number) { updateSocial(S, dt, S.second); }
function updateSocialCalls(S: GameState, dt: number) { void S; void dt; }
function ledgeStep(S: GameState, _v: Villager | null, dt: number) {
  void dt;
  // every ~20s a swimmer decides to take a dip
  (S as unknown as { _ledgeT?: number })._ledgeT = ((S as unknown as { _ledgeT?: number })._ledgeT ?? 4) - dt;
  if (((S as unknown as { _ledgeT?: number })._ledgeT ?? 0) > 0) return;
  (S as unknown as { _ledgeT?: number })._ledgeT = 12 + S.rng() * 8;
  const swimmers = S.villagers.filter((v) => v.swims && v.state === "idle" && !v.route.length && v.chatPartner === null && v.timer <= 2.5 && !v.water);
  if (swimmers.length) tryLedge(S, swimmers[Math.floor(S.rng() * swimmers.length)]);
}
/* =========================================================
   SEASONS
   ========================================================= */
function advanceSeason(S: GameState) {
  const next = SEASONS[(SEASONS.indexOf(S.season) + 1) % 4];
  S.season = next;
  S.weather = SEASON_PALETTE[next].weatherBias[Math.floor(S.rng() * SEASON_PALETTE[next].weatherBias.length)];
  S.weatherTimer = 80;
  populateWildEdibles(S);
  S.critters = [];
  for (let i = 0; i < 9; i++) spawnWildCritter(S);
  // winter freezes the river: nobody swims
  for (const v of S.villagers) { if (v.water && !canSwimHere(S)) { const c = nearestLand(S, v.x, v.y); v.x = c.x; v.y = c.y; v.water = false; v.route = []; v.routeI = 0; v.state = "idle"; v.task = null; v.timer = 0.5; } }
  logEvent(S, `${next} has arrived in Breezevale.`);
  showToast(S, `${next} has arrived`);
  sfx(S, "season");
}
export function newWorld(rng: () => number = Math.random) {
  const S = createEmptyState(rng);
  generateWorld(S);
  return S;
}
export function recipeList(kind: "mill" | "kitchen", S: GameState) {
  const list = kind === "mill" ? MILL_RECIPES : KITCHEN_DISHES;
  return list.map((r) => ({ ...r, unlocked: r.starter || (kind === "mill" ? S.unlockedMill : S.unlockedDishes).includes(r.id), affordable: canAfford(S, r.req) }));
}
export { isDuskOrNight, isNight, isRain, idlePoints, timeOfDay, totalDiscovered, roleById, FISH_NAMES, WILD_PLANTS_DEF, WILD_ANIMALS_DEF, BUILDINGS_DRAFT, WEATHER_INFO };
export type { GameState, Villager, Site, Decor, DraftChoice, Building, Cell };