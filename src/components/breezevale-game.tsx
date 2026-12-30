import { MILLS, millOf } from "@/game/data";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BLESSINGS, BUILDINGS_DRAFT, CARVINGS_DEF, CROPS, FISHING_DEF, FLORA_DEF, FOSSILS_DEF, HOBBIES, INSECTS_DEF, ITEMS, KITCHEN_DISHES,
  MILL_RECIPES, ROLES, SEASONS, SEASON_PALETTE, STARS_DEF, WILD_ANIMALS_DEF, WILD_PLANTS_DEF, hobbyLabel, type BuildingDef, type RecipeDef, type Season, type Weather,
} from "@/game/data";
import {
  closeDraft, costText, itemName, openDraft, startKitchenJob, startMillJob, totalDiscovered, type GameState, type Villager,
} from "@/game/engine";
import { applyDraft, newWorld, update } from "@/game/sim";
import { ANIMAL_SPRITE, animalSprite, drawAvatar, drawBuildingIcon, drawBuildingShape, drawIcon, drawItem, drawSpecimen, drawGame, type Cam } from "@/game/render";
import { isMuted, playSound, setMuted, startAmbience, unlockAudio } from "@/game/audio";
import { cn } from "@/lib/utils";
type Drawer = "windmill" | "kitchen" | "pantry" | "villagers" | "collection" | "projects" | null;
type IconSpec = Parameters<typeof drawIcon>[2];
/* ---------- small presentational pieces ---------- */
function Icon({ spec, size = 26, t = 0, className }: { spec: IconSpec; size?: number; t?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (spec.kind === "item" && (spec.itemId === "chicken" || spec.itemId === "cow" || spec.itemId === "sheep" || spec.itemId === "pig" || spec.itemId === "beehive")) {
      ctx.clearRect(0, 0, size, size);
      const spr = animalSprite(spec.itemId, false); const k = size * 1.3 / ANIMAL_SPRITE;
      ctx.drawImage(spr, size / 2 - ANIMAL_SPRITE * k / 2, size / 2 - ANIMAL_SPRITE * k * 0.6, ANIMAL_SPRITE * k, ANIMAL_SPRITE * k);
    } else drawIcon(ctx, size, spec, t);
  }, [spec, size, t]);
  return <canvas ref={ref} style={{ width: size, height: size }} className={cn("shrink-0", className)} aria-hidden />;
}
function Avatar({ role, id, size = 40 }: { role: { color: string; hat: string }; id: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return; const ctx = c.getContext("2d"); if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawAvatar(ctx, size, role, id, 0.4);
  }, [role, id, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} aria-hidden />;
}
function Bar({ label, value, tone }: { label?: string; value: number; tone: string }) {
  return (
    <div>
      {label ? <div className="mb-0.5 flex justify-between text-[10px] font-semibold"><span className="text-muted-foreground">{label}</span><span>{Math.round(value)}%</span></div> : null}
      <div className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className={cn("h-full rounded-full transition-all", tone)} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} /></div>
    </div>
  );
}
const NEED_TONES = ["bg-chart-1", "bg-chart-3", "bg-chart-4", "bg-primary"];
const NEED_LABELS = ["Hunger", "Energy", "Social", "Mood"];
const SEASON_ICON: Record<Season, string> = { Spring: "🌸", Summer: "☀️", Autumn: "🍂", Winter: "❄️" };
const WEATHER_ICON: Record<Weather, string> = { Clear: "🌤️", Windy: "💨", Rain: "🌧️", Storm: "⛈️", Snow: "🌨️", Blossom: "🌷" };
function fmtClock(S: GameState) {
  const m = Math.floor(S.timeMin % 1440), hh = String(Math.floor(m / 60)).padStart(2, "0"), mm = String(Math.floor(m % 60 / 10) * 1 || m % 60).padStart(2, "0");
  return `Day ${S.day} · ${hh}:${mm}`;
}
/* =========================================================
   MAIN COMPONENT
   ========================================================= */
export default function BreezevaleGame() {
  const S = useMemo<GameState>(() => newWorld(Math.random), []);
  const [, setTick] = useState(0);
  const bump = useCallback(() => setTick((x) => (x + 1) % 1_000_000), []);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<Cam>({ x: 720, y: 480, zoom: 1, w: 1280, h: 800 });
  const hoverRef = useRef<number | null>(null);
  // UI state
  const [started, setStarted] = useState(false);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [feedOpen, setFeedOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [muted, setMutedState] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [collTab, setCollTab] = useState("insects");
  const [villTab, setVillTab] = useState<"people" | "roles" | "animals">("people");
  /* ---------- resize + camera ---------- */
  const fitCamera = useCallback(() => {
    const el = wrapRef.current; if (!el) return;
    const w = el.clientWidth, h = el.clientHeight;
    const zoom = Math.max(0.55, Math.min(w / 1150, h / 760, 1.6));
    camRef.current = { ...camRef.current, x: 720, y: 500, zoom, w, h };
  }, []);
  useEffect(() => {
    fitCamera();
    window.addEventListener("resize", fitCamera);
    return () => window.removeEventListener("resize", fitCamera);
  }, [fitCamera]);
  /* ---------- main loop ---------- */
  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    let raf = 0, last = performance.now(), uiAcc = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const el = wrapRef.current;
      if (el) {
        const dpr = Math.min(2, window.devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight;
        if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); camRef.current.w = w; camRef.current.h = h; }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const cam = camRef.current;
        // clamp camera to world (with a little margin so edges aren't empty)
        cam.x = Math.max(0, Math.min(1440, cam.x)); cam.y = Math.max(0, Math.min(960, cam.y));
        S.paused = !started || menuOpen || S.draftOpen;
        if (started) update(S, dt); else update(S, 0);
        // drain sound queue
        while (S.soundQ.length) playSound(S.soundQ.shift() as string);
        drawGame(ctx, S, cam, now / 1000, hoverRef.current, false);
      }
      uiAcc += dt;
      if (uiAcc > 0.12) { uiAcc = 0; setTick((x) => (x + 1) % 1_000_000); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [S, started, menuOpen]);
  /* ---------- pointer: pan, zoom, hover, click-select ---------- */
  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    let dragging = false, moved = 0, lx = 0, ly = 0;
    const toWorld = (px: number, py: number) => {
      const cam = camRef.current, r = c.getBoundingClientRect();
      return { x: cam.x + (px - r.left - cam.w / 2) / cam.zoom, y: cam.y + (py - r.top - cam.h / 2) / cam.zoom };
    };
    const down = (e: PointerEvent) => { dragging = true; moved = 0; lx = e.clientX; ly = e.clientY; c.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (dragging) { const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; moved += Math.abs(dx) + Math.abs(dy); camRef.current.x -= dx / camRef.current.zoom; camRef.current.y -= dy / camRef.current.zoom; }
      const w = toWorld(e.clientX, e.clientY);
      let best: Villager | null = null, bd = 26;
      for (const v of S.villagers) { const d = Math.hypot(v.x - w.x, (v.water ? v.ty * 48 + 24 : v.y - 14) - w.y); if (d < bd) { bd = d; best = v; } }
      hoverRef.current = best ? best.id : null; S.hoveredVillagerId = hoverRef.current;
      c.style.cursor = dragging ? "grabbing" : best ? "pointer" : "grab";
    };
    const up = (e: PointerEvent) => {
      if (dragging && moved < 6) {
        const w = toWorld(e.clientX, e.clientY);
        let best: Villager | null = null, bd = 28;
        for (const v of S.villagers) { const d = Math.hypot(v.x - w.x, (v.water ? v.ty * 48 + 24 : v.y - 14) - w.y); if (d < bd) { bd = d; best = v; } }
        S.selectedVillagerId = best ? best.id : null; bump();
      }
      dragging = false;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); const cam = camRef.current, r = c.getBoundingClientRect();
      const mx = e.clientX - r.left - cam.w / 2, my = e.clientY - r.top - cam.h / 2;
      const wx = cam.x + mx / cam.zoom, wy = cam.y + my / cam.zoom;
      cam.zoom = Math.max(0.55, Math.min(2.4, cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9)));
      cam.x = wx - mx / cam.zoom; cam.y = wy - my / cam.zoom;
    };
    c.addEventListener("pointerdown", down); c.addEventListener("pointermove", move); c.addEventListener("pointerup", up); c.addEventListener("wheel", wheel, { passive: false });
    return () => { c.removeEventListener("pointerdown", down); c.removeEventListener("pointermove", move); c.removeEventListener("pointerup", up); c.removeEventListener("wheel", wheel); };
  }, [S, bump]);
  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (S.draftOpen) { closeDraft(S); bump(); } else { setDrawer(null); setMenuOpen(false); } }
      if (e.code === "Space" && started && !S.draftOpen) { S.paused = !S.paused; bump(); e.preventDefault(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [S, bump, started]);
  /* ---------- theme ---------- */
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  /* ---------- actions ---------- */
  const enterVillage = () => { unlockAudio(); startAmbience(); setMutedState(isMuted()); setStarted(true); S.paused = false; bump(); };
  const toggleMute = () => { const m = !muted; setMuted(m); setMutedState(m); if (!m) { unlockAudio(); startAmbience(); } };
  const pickDraft = (i: number) => { applyDraft(S, i); unlockAudio(); bump(); };
  const skipDraft = () => { closeDraft(S); S.draftTimer = S.draftDuration; S.draftReady = false; bump(); };
  const newWorldClick = () => {
    const ns = newWorld(Math.random);
    Object.assign(S, ns); S.paused = false; setMenuOpen(false); setDrawer(null); camRef.current = { ...camRef.current, x: 720, y: 500 }; bump();
  };
  const setSeason = (s: Season) => { S.season = s; S.weather = SEASON_PALETTE[s].weatherBias[0]; S.weatherTimer = 90; bump(); };
  const setTime = (tod: "day" | "dusk" | "night") => { S.timeMin = tod === "day" ? 9 * 60 : tod === "dusk" ? 17.6 * 60 : 21 * 60; bump(); };
  const setWeather = (w: Weather) => { S.weather = w; S.weatherTimer = 80; bump(); };
  const centerValley = () => { fitCamera(); setMenuOpen(false); };
  const speedCycle = () => { S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 3 : 1; bump(); };
  const villCount = S.villagers.length;
  const readyDraft = S.draftReady;
  const draftSecs = Math.max(0, Math.ceil(S.draftTimer));
  const selected = S.villagers.find((v) => v.id === S.selectedVillagerId) ?? null;
  const colCount = totalDiscovered(S);
  const draftRoleId = (c: GameState["draftChoices"][number]) => (c.data.cat === "villager" ? c.data.roleId : "");
  const pendingProjects = S.sites.length + S.decor.filter((d) => d.constructing).length;
  const millOutputs = S.windmill.outputs.length;
  /* =========================================================
     RENDER
     ========================================================= */
  return (
    <div ref={wrapRef} className="relative h-[100dvh] w-screen overflow-hidden bg-background text-foreground select-none">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" style={{ cursor: "grab" }} />
      {/* ---------------- top HUD ---------------- */}
      <div className="pointer-events-none absolute inset-x-2 top-2 z-20 flex items-start justify-between gap-2 sm:top-3 sm:inset-x-3">
        <div className="pill pointer-events-auto flex items-center gap-2 px-3 py-1.5 text-xs font-semibold">
          <span className="whitespace-nowrap tracking-tight">{fmtClock(S)}</span>
          <span className="h-3.5 w-px bg-border" />
          <span className="flex items-center gap-1 whitespace-nowrap"><span aria-hidden>{SEASON_ICON[S.season]}</span><span className="hidden sm:inline">{S.season}</span></span>
          <span className="hidden h-3.5 w-px bg-border sm:block" />
          <span className="flex items-center gap-1 whitespace-nowrap"><span aria-hidden>{WEATHER_ICON[S.weather]}</span><span className="hidden md:inline">{S.weather}</span></span>
          <span className="hidden h-3.5 w-px bg-border sm:block" />
          <span className="whitespace-nowrap text-[11px] font-bold text-primary">{S.windBoostTimer > 0 ? `${(S.windBoostTimer).toFixed(0)}s tailwind` : `${windMult(S)}x wind`}</span>
        </div>
        <button
          onClick={() => { unlockAudio(); openDraft(S); bump(); }}
          className={cn("pill pointer-events-auto relative min-w-[128px] overflow-hidden px-4 py-1.5 text-xs font-bold transition-transform active:scale-95", readyDraft && "draft-ready")}
          aria-label={readyDraft ? "Open draft choices" : "Next draft timer"}
        >
          <span className="absolute inset-y-0 left-0 bg-primary/25 transition-all" style={{ width: readyDraft ? "100%" : `${Math.max(0, Math.min(100, (1 - S.draftTimer / S.draftDuration) * 100))}%` }} />
          <span className="relative z-10 whitespace-nowrap tracking-wide">{readyDraft ? "3 Choices Ready" : `Draft 0:${String(draftSecs).padStart(2, "0")}`}</span>
        </button>
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button onClick={() => { setDrawer(drawer === "villagers" ? null : "villagers"); setVillTab("people"); }} className="pill flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold" title="Villagers"><span aria-hidden>🧑‍🌾</span><span>{villCount}</span></button>
          <button onClick={speedCycle} className="pill min-w-[40px] px-2.5 py-1.5 text-xs font-bold" title="Game speed">{S.speed}x</button>
          <button onClick={toggleMute} className="pill flex h-8 w-8 items-center justify-center text-sm" title={muted ? "Sound off" : "Sound on"} aria-label="Toggle sound">{muted ? "🔇" : "🔊"}</button>
          <button onClick={() => { setMenuOpen(true); bump(); }} className="pill flex h-8 w-8 items-center justify-center text-sm" title="Menu" aria-label="Open menu">☰</button>
        </div>
      </div>
      {/* ---------------- toast ---------------- */}
      <div className={cn("pill pointer-events-none absolute left-1/2 top-14 z-30 max-w-[92vw] -translate-x-1/2 truncate px-4 py-1.5 text-xs font-semibold transition-all duration-300 sm:top-16", S.toastTimer > 0 && started ? "opacity-100" : "-translate-y-2 opacity-0")}>{S.toastMsg}</div>
      {/* ---------------- bottom-left dock ---------------- */}
      <div className="absolute bottom-3 left-3 z-20 flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-1.5">
        {([
          ["windmill", "Windmill", "🌬️", millOutputs > 0],
          ["kitchen", "Kitchen", "🍲", !!S.kitchen.job],
          ["pantry", "Inventory", "🎒", false],
          ["projects", "Projects", "🚧", pendingProjects > 0],
          ["villagers", "Villagers", "🧑‍🌾", false],
          ["collection", "Collection", "📖", false],
        ] as [Drawer, string, string, boolean][]).map(([id, label, ico, dot]) => (
          <button key={id} onClick={() => { unlockAudio(); openDraftSafe(); setDrawer(drawer === id ? null : id); bump(); }} className={cn("pill relative flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-transform active:scale-95", drawer === id && "ring-2 ring-ring")}>
            <span aria-hidden>{ico}</span>
            <span className="hidden sm:inline">{label}</span>
            {dot ? <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-chart-1" /> : null}
            {id === "collection" ? <span className="text-[10px] font-bold opacity-70">{colCount}</span> : null}
            {id === "projects" && pendingProjects > 0 ? <span className="text-[10px] font-bold opacity-70">{pendingProjects}</span> : null}
          </button>
        ))}
        <button onClick={() => { setFeedOpen((v) => !v); setDrawer(null); }} className="pill flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold" title="Village journal"><span aria-hidden>📜</span><span className="hidden md:inline">Journal</span></button>
      </div>
      {/* ---------------- journal feed ---------------- */}
      {feedOpen ? (
        <div className="panel absolute bottom-14 left-3 z-20 w-[300px] max-w-[calc(100vw-24px)] space-y-1.5 p-2.5 text-[11px]">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Village Journal</span>
            <button onClick={() => setFeedOpen(false)} className="chip flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold" aria-label="Close journal">×</button>
          </div>
          <div className="nice-scroll max-h-[40dvh] space-y-1 overflow-y-auto pr-1">
            {S.feed.length === 0 ? <div className="px-1 text-muted-foreground">The valley is quiet. Draft a villager to get things going.</div> : null}
            {S.feed.slice(0, 24).map((f, i) => <div key={i} className="chip rounded-lg px-2 py-1 leading-snug">{f.msg}</div>)}
          </div>
        </div>
      ) : null}
      {/* ---------------- drawer ---------------- */}
      {drawer ? (
        <div className="panel absolute bottom-14 left-3 z-20 flex max-h-[68dvh] w-[380px] max-w-[calc(100vw-24px)] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <div className="font-display text-base font-bold">{{ windmill: "Windmill", kitchen: "Kitchen", pantry: "Inventory", villagers: "Villagers", collection: "Collection", projects: "Village Projects" }[drawer]}</div>
            <button onClick={() => setDrawer(null)} className="chip flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold" aria-label="Close panel">×</button>
          </div>
          <div className="nice-scroll space-y-2 overflow-y-auto p-3 text-xs">
            {drawer === "windmill" ? <WindmillPanel S={S} bump={bump} /> : null}
            {drawer === "kitchen" ? <KitchenPanel S={S} bump={bump} /> : null}
            {drawer === "pantry" ? <PantryPanel S={S} bump={bump} /> : null}
            {drawer === "projects" ? <ProjectsPanel S={S} /> : null}
            {drawer === "villagers" ? (
              <>
                <div className="flex gap-1">
                  {([["people", "People"], ["roles", "Roles"], ["animals", "Animals"]] as const).map(([k, l]) => (
                    <button key={k} onClick={() => setVillTab(k)} className={cn("rounded-full px-3 py-1 text-[11px] font-semibold", villTab === k ? "bg-primary text-primary-foreground" : "chip")}>{l}</button>
                  ))}
                </div>
                {villTab === "people" ? (
                  <div className="space-y-1.5">
                    {S.villagers.length === 0 ? <div className="text-muted-foreground">No villagers yet — wait for the next draft.</div> : null}
                    {S.villagers.map((v) => (
                      <button key={v.id} onClick={() => { S.selectedVillagerId = v.id; camRef.current.x = v.x; camRef.current.y = v.y; bump(); }} className="chip flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:ring-1 hover:ring-ring">
                        <Avatar role={v.roleObj} id={v.id} size={34} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2"><span className="truncate font-bold">{v.name}</span><span className="shrink-0 text-[10px] text-muted-foreground">{v.roleLabel}{v.swims ? " · swims" : ""}</span></div>
                          <div className="truncate text-[10px] text-muted-foreground">{v.activity}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : null}
                {villTab === "roles" ? (
                  <div className="space-y-1">
                    <p className="text-[11px] text-muted-foreground">Every role can appear in the draft. Builders raise sites; fishers swim and fish; everyone else tends their craft.</p>
                    {ROLES.map((r) => {
                      const n = S.villagers.filter((v) => v.role === r.id).length;
                      return (
                        <div key={r.id} className="chip flex items-center justify-between rounded-xl px-2 py-1.5">
                          <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: r.color }} /><span className="font-bold">{r.label}</span>{r.swims ? <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-bold text-primary">swimmer</span> : null}</span>
                          <span className="text-[10px] text-muted-foreground">{n ? `${n} in village` : "can be drafted"}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {villTab === "animals" ? (
                  <div className="grid grid-cols-2 gap-2">
                    {(["chicken", "cow", "sheep", "pig", "beehive"] as const).map((a) => {
                      const n = S.animals.filter((x) => x.type === a).length; const ready = S.animals.some((x) => x.type === a && x.ready);
                      return (
                        <div key={a} className="chip flex items-center gap-2 rounded-xl px-2 py-2">
                          <Icon spec={{ kind: "item", itemId: a }} size={40} />
                          <div><div className="font-bold capitalize">{a === "beehive" ? "Bee Hive" : a}</div><div className="text-[10px] text-muted-foreground">{n ? `${n} · ${ready ? "ready!" : "growing"}` : "draft to add"}</div></div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </>
            ) : null}
            {drawer === "collection" ? <CollectionPanel S={S} tab={collTab} setTab={setCollTab} /> : null}
          </div>
        </div>
      ) : null}
      {/* ---------------- villager card ---------------- */}
      {selected ? (
        <div className="panel absolute bottom-3 right-3 z-20 w-[300px] max-w-[calc(100vw-24px)] space-y-2 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="chip flex h-11 w-11 items-center justify-center overflow-hidden rounded-full"><Avatar role={selected.roleObj} id={selected.id} size={40} /></div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{selected.name}</div>
                <div className="text-[11px] font-semibold text-muted-foreground">{selected.roleLabel}{selected.swims ? " · strong swimmer" : ""}</div>
              </div>
            </div>
            <button onClick={() => { S.selectedVillagerId = null; bump(); }} className="chip flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold" aria-label="Close villager card">×</button>
          </div>
          <div className="chip flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[10px]">
            <span className="font-semibold text-muted-foreground">Activity</span>
            <span className="truncate font-bold">{selected.activity}</span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px]">
            {[selected.hunger, selected.energy, selected.social, selected.mood].map((val, i) => <Bar key={i} label={NEED_LABELS[i]} value={val} tone={NEED_TONES[i]} />)}
          </div>
          {selected.carrying ? (
            <div className="chip flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold">
              <span className="text-muted-foreground">Carrying:</span><Icon spec={{ kind: "item", itemId: selected.carrying }} size={18} /><span>{itemName(selected.carrying)}</span>
            </div>
          ) : null}
          <div className="space-y-1 border-t border-border pt-2 text-[10px]">
            <div className="flex items-center justify-between gap-2"><span className="font-semibold text-muted-foreground">Like</span><span className="truncate font-bold">{selected.like}</span></div>
            <div className="flex items-center justify-between gap-2"><span className="font-semibold text-muted-foreground">Want</span><span className="truncate font-bold">{selected.want}</span></div>
            {Object.keys(selected.friends).length ? (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {Object.entries(selected.friends).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => { const f = S.villagers.find((x) => x.id === Number(id)); return f ? <span key={id} className="chip rounded-full px-2 py-0.5 font-semibold">{f.name} · {n}</span> : null; })}
              </div>
            ) : null}
          </div>
          {selected.hobbyIds.length ? (
            <div className="space-y-1 border-t border-border pt-2 text-[10px]">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Hobbies</span>
                <span className="text-[9px] font-bold text-primary">{selected.findsCount} finds</span>
              </div>
              <div className="flex flex-wrap gap-1">{selected.hobbyIds.map((h) => <span key={h} className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">{hobbyLabel(h)}</span>)}</div>
            </div>
          ) : null}
        </div>
      ) : null}
      {/* ---------------- menu modal ---------------- */}
      {menuOpen ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-foreground/45 p-4 backdrop-blur-sm">
          <div className="panel nice-scroll max-h-[92dvh] w-full max-w-[380px] space-y-3 overflow-y-auto p-5 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Breezevale</h2>
              <button onClick={() => setMenuOpen(false)} className="chip h-7 w-7 rounded-full font-bold" aria-label="Close menu">×</button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[["Villagers", S.villagers.length], ["Discovered", colCount], ["Projects", pendingProjects]].map(([l, v]) => (
                <div key={l} className="chip rounded-xl px-2 py-2"><div className="font-display text-lg font-bold">{v}</div><div className="text-[10px] text-muted-foreground">{l}</div></div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setMenuOpen(false)} className="rounded-xl bg-primary py-2 font-semibold text-primary-foreground">Resume</button>
              <button onClick={() => setTheme(theme === "light" ? "dark" : "light")} className="chip rounded-xl py-2 font-semibold">Theme: {theme === "light" ? "Light" : "Dark"}</button>
              <button onClick={newWorldClick} className="chip rounded-xl py-2 font-semibold">New World</button>
              <button onClick={centerValley} className="chip rounded-xl py-2 font-semibold">Center Valley</button>
            </div>
            <div className="border-t border-border pt-2">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Season &amp; Time</div>
              <div className="mb-1.5 grid grid-cols-4 gap-1">
                {SEASONS.map((s) => <button key={s} onClick={() => setSeason(s)} className={cn("rounded-lg py-1 text-[11px] font-semibold", S.season === s ? "bg-primary text-primary-foreground" : "chip")}>{s}</button>)}
              </div>
              <div className="mb-1.5 grid grid-cols-3 gap-1.5">
                {(["day", "dusk", "night"] as const).map((t) => <button key={t} onClick={() => setTime(t)} className="chip rounded-lg py-1 font-semibold capitalize">{t}</button>)}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(WEATHER_ICON) as Weather[]).map((w) => <button key={w} onClick={() => setWeather(w)} className={cn("rounded-lg py-1 font-medium", S.weather === w ? "bg-primary text-primary-foreground" : "chip")}>{w}</button>)}
              </div>
            </div>
            <div className="border-t border-border pt-2">
              <button onClick={() => setLegendOpen((v) => !v)} className="chip w-full rounded-lg py-1.5 font-semibold">World Guide</button>
            </div>
            {legendOpen ? (
              <div className="space-y-1 border-t border-border pt-2 text-[10px] text-muted-foreground">
                <div><b className="text-foreground">Water:</b> only strong swimmers (fishers) wade and swim in the river; everyone else keeps to banks, bridges and the pier. The river freezes in Winter.</div>
                <div><b className="text-foreground">Buildings:</b> a drafted building starts as a marked site. A builder must deliver its materials and hammer it up.</div>
                <div><b className="text-foreground">Villagers:</b> they chat at gathering spots, greet each other in passing, sometimes pitch in on another role, and teach hobbies to friends.</div>
                <div><b className="text-foreground">Draft:</b> every 26 s three gifts appear — villagers of any role, animals, crops, recipes, building sites and weather.</div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
      {/* ---------------- draft modal ---------------- */}
      {S.draftOpen ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-foreground/55 p-3 backdrop-blur-sm sm:p-4">
          <div className="panel nice-scroll max-h-[94dvh] w-full max-w-[860px] overflow-y-auto p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold sm:text-2xl">3 Choices Ready</h2>
                <p className="text-xs text-muted-foreground">Pick one gift to grow Breezevale</p>
              </div>
              <button onClick={skipDraft} className="chip rounded-full px-3 py-1.5 text-xs font-semibold">Skip</button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {S.draftChoices.map((c, i) => (
                <button key={i} onClick={() => pickDraft(i)} className="draft-card flex flex-col items-center gap-2 p-4 text-center">
                  <div className="chip flex h-20 w-20 items-center justify-center rounded-2xl">
                    {c.data.cat === "building" ? <DraftBuildingIcon S={S} defIdx={c.data.defIndex} /> : c.data.cat === "villager" ? (
                      <span className="flex h-14 w-14 items-center justify-center rounded-full text-xl font-extrabold text-primary-foreground" style={{ backgroundColor: ROLES.find((r) => r.id === draftRoleId(c))?.color ?? "#3d7a4f" }}>{c.title.split(" · ").pop()?.slice(0, 1)}</span>
                    ) : c.icon.kind === "specimen" ? <Icon spec={{ kind: "specimen", spec: c.icon.spec, id: c.icon.id }} size={58} /> : <Icon spec={c.icon.kind === "item" ? { kind: "item", itemId: c.icon.itemId } : { kind: "icon", name: c.icon.kind === "icon" ? c.icon.name : "star" }} size={58} />}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-primary">{c.cat}</div>
                  <div className="font-display text-lg leading-tight font-bold">{c.title}</div>
                  <div className="text-[11px] leading-snug text-muted-foreground">{c.desc}</div>
                  {c.data.cat === "villager" ? <div className="mt-auto rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold text-primary">{roleLabel(draftRoleId(c))}{roleSwims(draftRoleId(c)) ? " · swims" : ""}</div> : null}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
      {/* ---------------- title overlay ---------------- */}
      {!started ? (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-foreground/25 p-6 backdrop-blur-[2px]">
          <div className="panel flex w-full max-w-[380px] flex-col items-center gap-4 px-8 py-8 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary/15 text-4xl" aria-hidden>🌾</div>
            <div>
              <h1 className="font-display text-5xl font-bold tracking-tight">Breezevale</h1>
              <div className="mt-1 text-xs font-medium text-muted-foreground">A cozy village sim · {S.season} · {S.weather}</div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">Draft villagers, mill recipes and building sites every 26 seconds. Builders raise what you pick, neighbours chat and share hobbies, and fishers are the only ones who venture into the river.</p>
            <button onClick={enterVillage} className="w-full rounded-full bg-primary py-2.5 text-sm font-bold text-primary-foreground shadow-lg transition-transform hover:scale-[1.02] active:scale-95">Enter Village</button>
            <div className="text-[10px] text-muted-foreground">Drag to pan · scroll to zoom · click a villager to follow them</div>
          </div>
        </div>
      ) : null}
    </div>
  );
  function openDraftSafe() { if (S.draftReady && !S.draftOpen) { openDraft(S); } }
}
/* =========================================================
   PANELS
   ========================================================= */
function windMult(S: GameState) {
  const base: Record<Weather, number> = { Clear: 1, Windy: 1.8, Rain: 1.25, Storm: 2.55, Snow: 0.9, Blossom: 1.2 };
  return (base[S.weather] * S.windmill.sailSpeedBonus * (S.windBoostTimer > 0 ? 1.6 : 1)).toFixed(1);
}
function roleLabel(id: string) { return ROLES.find((r) => r.id === id)?.label ?? id; }
function roleSwims(id: string) { return ROLES.find((r) => r.id === id)?.swims === true; }
function DraftBuildingIcon({ S, defIdx }: { S: GameState; defIdx: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const def = BUILDINGS_DRAFT[defIdx];
  useEffect(() => {
    const c = ref.current; if (!c) return; const ctx = c.getContext("2d"); if (!ctx) return;
    c.width = 120; c.height = 120; ctx.setTransform(2, 0, 0, 2, 0, 0);
    drawBuildingIcon(ctx, 60, S, def.id, 0.6);
  }, [S, def.id]);
  return <canvas ref={ref} style={{ width: 60, height: 60 }} aria-hidden />;
}
function RecipeRow({ r, S, onStart, busy, busyText, outKey }: { r: RecipeDef; S: GameState; onStart: () => void; busy: boolean; busyText: string; outKey: "mill" | "kitchen" }) {
  const locked = !(r.starter || (outKey === "mill" ? S.unlockedMill : S.unlockedDishes).includes(r.id));
  const afford = Object.entries(r.req).every(([k, n]) => (S.resources[k] ?? 0) >= n);
  return (
    <div className={cn("chip flex items-center gap-2 rounded-xl px-2 py-1.5", locked && "opacity-60")}>
      <Icon spec={{ kind: "item", itemId: r.out }} size={30} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2"><span className="truncate font-bold">{r.name}</span><span className="shrink-0 text-[10px] text-muted-foreground">{Math.round(r.time)}s · tier {r.tier}</span></div>
        <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px]">
          {Object.entries(r.req).map(([k, n]) => <span key={k} className={cn("font-semibold", (S.resources[k] ?? 0) >= n ? "text-primary" : "text-destructive")}>{n} {itemName(k)}</span>)}
        </div>
      </div>
      {locked ? <span className="shrink-0 rounded-full bg-secondary px-2 py-1 text-[10px] font-bold">Draft to unlock</span>
        : busy ? <span className="shrink-0 text-[10px] font-semibold text-primary">{busyText}</span>
          : <button onClick={onStart} disabled={!afford} className={cn("shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold", afford ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")}>{afford ? "Make" : "Missing"}</button>}
    </div>
  );
}
function WindmillPanel({ S, bump }: { S: GameState; bump: () => void }) {
  const jobs = S.windmill.jobs, slots = S.windmill.slots;
  return (
    <>
      <div className="chip rounded-xl px-3 py-2">
        <div className="flex items-center justify-between font-bold"><span>Sails: {slots - jobs.length}/{slots} slots free</span><span className="text-primary">{(Number(windMult(S)) * 1).toFixed(1)}x wind</span></div>
        <div className="mt-1.5 space-y-1">
          {jobs.length === 0 ? <div className="text-[10px] text-muted-foreground">Nothing milling. Millers also start jobs on their own.</div> : null}
          {jobs.map((j, i) => { const r = MILL_RECIPES.find((x) => x.id === j.recipeId); return (
            <div key={i}><div className="mb-0.5 flex justify-between text-[10px] font-semibold"><span>{r?.name}</span><span>{Math.round((j.progress / j.duration) * 100)}%</span></div><Bar value={(j.progress / j.duration) * 100} tone="bg-chart-1" /></div>
          ); })}
        </div>
      </div>
      {S.windmill.outputs.length ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Ready on the crates</span>
          {S.windmill.outputs.slice(-10).map((o, i) => <span key={i} className="chip flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"><Icon spec={{ kind: "item", itemId: o.itemId }} size={16} />{itemName(o.itemId)}</span>)}
        </div>
      ) : null}
      {MILLS.map(([type, label]) => {
        const list = MILL_RECIPES.filter((r) => millOf(r.id) === type && (r.starter || S.unlockedMill.includes(r.id)));
        if (!list.length) return null;
        const built = type === "windmill" || S.buildings.some((b) => b.type === type);
        return (
          <div key={type} className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase text-muted-foreground">{label}{built ? "" : " · build it first"}</div>
            {built ? list.map((r) => (
              <RecipeRow key={r.id} r={r} S={S} outKey="mill" busy={jobs.length >= slots} busyText="Slots full" onStart={() => { if (startMillJob(S, r.id)) { playSound("mill"); bump(); } }} />
            )) : <div className="text-[10px] text-muted-foreground">{list.map((r) => r.name).join(", ")}</div>}
          </div>
        );
      })}
      <div className="rounded-xl bg-primary/10 px-3 py-2 text-[10px] font-semibold text-primary">{S.unlockedMill.length + 2} known recipes · draft cards to learn more</div>
    </>
  );
}
function KitchenPanel({ S, bump }: { S: GameState; bump: () => void }) {
  const job = S.kitchen.job;
  return (
    <>
      <div className="chip rounded-xl px-3 py-2">
        <div className="flex items-center justify-between font-bold"><span>{job ? KITCHEN_DISHES.find((d) => d.id === job.dishId)?.name ?? "Cooking" : "The pot is cold"}</span><span className="text-primary">{job ? `${Math.round((job.progress / job.duration) * 100)}%` : "idle"}</span></div>
        {job ? <div className="mt-1.5"><Bar value={(job.progress / job.duration) * 100} tone="bg-chart-1" /></div> : <div className="mt-1 text-[10px] text-muted-foreground">Chefs and bakers cook on their own; you can also start any known dish.</div>}
      </div>
      {KITCHEN_DISHES.filter((r) => r.starter || S.unlockedDishes.includes(r.id)).map((r) => (
        <RecipeRow key={r.id} r={r} S={S} outKey="kitchen" busy={!!job} busyText="Pot in use" onStart={() => { if (startKitchenJob(S, r.id)) { playSound("cook"); bump(); } }} />
      ))}
      <div className="rounded-xl bg-primary/10 px-3 py-2 text-[10px] font-semibold text-primary">{S.unlockedDishes.length + 2} known dishes · draft cards to learn more</div>
    </>
  );
}
function PantryPanel({ S, bump }: { S: GameState; bump: () => void }) {
  const target = S.villagers.find((v) => v.id === S.selectedVillagerId) ?? [...S.villagers].sort((a, b) => a.hunger - b.hunger)[0];
  const use = (id: string) => {
    const it = ITEMS[id]; if (!target || !(S.resources[id] > 0)) return;
    S.resources[id]--;
    target.hunger = Math.min(100, target.hunger + (it.food ?? 0));
    target.mood = Math.min(100, target.mood + (it.mood ?? 4));
    target.energy = Math.min(100, target.energy + (it.energy ?? 0));
    playSound("eat"); bump();
  };
  const usedIn = (id: string) => [...MILL_RECIPES.filter((r) => r.starter || S.unlockedMill.includes(r.id)), ...KITCHEN_DISHES.filter((r) => r.starter || S.unlockedDishes.includes(r.id))].filter((r) => r.req[id]).map((r) => r.name).join(", ");
  const groups: [string, string][] = [["food", "Fresh & Foraged"], ["raw", "Raw Materials"], ["crafted", "Crafted Goods"], ["dish", "Dishes & Treats"]];
  return (
    <>
      <p className="text-[11px] text-muted-foreground">Your village bag. "Use" feeds the selected villager, or the hungriest one. Builders take materials from here.</p>
      {groups.map(([cat, label]) => {
        const items = Object.entries(S.resources).filter(([id, n]) => n > 0 && (ITEMS[id]?.cat === cat));
        if (!items.length) return null;
        return (
          <div key={cat}>
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {items.sort((a, b) => b[1] - a[1]).map(([id, n]) => (
                <div key={id} className="chip flex flex-col items-center rounded-xl px-1 py-1.5 text-center">
                  <Icon spec={{ kind: "item", itemId: id }} size={28} />
                  <div className="mt-0.5 w-full truncate text-[10px] font-semibold" title={itemName(id)}>{itemName(id)}</div>
                  <div className="text-[10px] font-bold text-primary">×{n}</div>
                  {ITEMS[id]?.food ? <button onClick={() => use(id)} className="mt-1 rounded-full bg-primary px-2 text-[10px] font-bold text-primary-foreground">Use</button>
                    : <div className="w-full truncate text-[9px] text-muted-foreground" title={usedIn(id)}>{usedIn(id)}</div>}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
function ProjectsPanel({ S }: { S: GameState }) {
  const pending = S.decor.filter((d) => d.constructing);
  const builders = S.villagers.filter((v) => v.role === "builder").map((v) => v.name);
  const vname = (id: number | null) => S.villagers.find((v) => v.id === id)?.name;
  return (
    <>
      <div className="chip rounded-xl px-3 py-2 text-[11px]">
        {builders.length ? <span><b>Builders:</b> {builders.join(", ")}</span> : <span><b className="text-destructive">No builder yet.</b> The next draft will offer one when a site is waiting.</span>}
      </div>
      {S.sites.length + pending.length === 0 ? <div className="text-muted-foreground">No sites under way. Draft a building or decoration to mark one out — a builder then brings materials and raises it.</div> : null}
      {S.sites.map((s) => {
        const def = BUILDINGS_DRAFT[s.type];
        const items = Object.entries(s.need).map(([k, n]) => ({ k, need: n, have: Math.min(n, s.have[k] ?? 0) }));
        return (
          <div key={s.id} className="chip space-y-1 rounded-xl px-3 py-2">
            <div className="flex items-center justify-between font-bold"><span>{def.name}</span><span className="text-[10px] text-primary">{s.phase === "deliver" ? "Delivering materials" : `Building ${Math.round(s.progress * 100)}%`}</span></div>
            {s.phase === "deliver" ? items.map((it) => (
              <div key={it.k} className="flex items-center gap-2 text-[10px]"><Icon spec={{ kind: "item", itemId: it.k }} size={16} /><span className="w-24 shrink-0 truncate font-semibold">{itemName(it.k)}</span><div className="flex-1"><Bar value={(it.have / it.need) * 100} tone={it.have >= it.need ? "bg-primary" : "bg-chart-1"} /></div><span className="font-bold">{it.have}/{it.need}</span></div>
            )) : <Bar value={s.progress * 100} tone="bg-chart-3" />}
            <div className="text-[10px] text-muted-foreground">{s.builderId ? `${vname(s.builderId) ?? "A builder"} is on it${s.phase === "deliver" ? " with materials" : ""}.` : s.phase === "deliver" ? "Waiting for a builder to fetch materials from the pantry." : "Waiting for a builder to arrive at the site."}</div>
          </div>
        );
      })}
      {pending.map((d) => (
        <div key={d.id} className="chip space-y-1 rounded-xl px-3 py-2">
          <div className="flex items-center justify-between font-bold"><span>{d.name}</span><span className="text-[10px] text-primary">Building {Math.round(d.progress * 100)}%</span></div>
          <Bar value={d.progress * 100} tone="bg-chart-3" />
          <div className="text-[10px] text-muted-foreground">{d.builderId ? `${vname(d.builderId) ?? "A builder"} is building it.` : "Waiting for a builder."}</div>
        </div>
      ))}
    </>
  );
}
const COLL_TABS: [string, string][] = [["insects", "Insects"], ["wildlife", "Wildlife"], ["fish", "Fish"], ["flora", "Flora"], ["fossils", "Shells & Fossils"], ["carvings", "Carvings"], ["stars", "Constellations"]];
function specList(tab: string): { id: string; name: string; rarity?: string; color?: string; color2?: string; seasons?: string[] }[] {
  switch (tab) {
    case "insects": return INSECTS_DEF;
    case "wildlife": return WILD_ANIMALS_DEF;
    case "flora": return FLORA_DEF;
    case "fossils": return FOSSILS_DEF;
    case "carvings": return CARVINGS_DEF;
    case "stars": return STARS_DEF;
    default: return [];
  }
}
function CollectionPanel({ S, tab, setTab }: { S: GameState; tab: string; setTab: (t: string) => void }) {
  const bag = S.collection[tab] ?? {};
  const isFish = tab === "fish";
  type CollDef = { id: string; name: string; rarity?: string; color?: string; color2?: string; seasons?: string[] };
  const fishIds = Array.from(new Set(Object.values(FISHING_DEF).flatMap((x) => [x.day, x.night]).flatMap((r) => [...r.common, ...r.uncommon, ...r.rare])));
  const defs: CollDef[] = isFish ? fishIds.map((id) => ({ id, name: itemName(id) })) : specList(tab);
  const found = defs.filter((d) => (bag[d.id] ?? 0) > 0 || (isFish && bag[d.id] === 0)).length;
  return (
    <>
      <div className="flex flex-wrap gap-1">
        {COLL_TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cn("rounded-full px-2.5 py-1 text-[10px] font-semibold", tab === k ? "bg-primary text-primary-foreground" : "chip")}>{l}</button>)}
      </div>
      <div className="text-[10px] font-semibold text-muted-foreground">{tab === "fish" ? `${defs.filter((d) => (bag[d.id] ?? 0) > 0).length} caught · ${found} known` : `${found}/${defs.length} discovered`}</div>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
        {defs.map((d) => {
          const n = bag[d.id] ?? 0, seen = n > 0 || (isFish && bag[d.id] === 0);
          return (
            <div key={d.id} className={cn("chip flex flex-col items-center rounded-xl px-1 py-1.5 text-center", !seen && "opacity-45 grayscale")} title={d.rarity ? `${d.rarity}${d.seasons?.length ? " · " + d.seasons.join(", ") : ""}` : undefined}>
              <Icon spec={{ kind: "specimen", spec: tab, id: d.id, color: d.color, color2: d.color2 ?? "#475569" }} size={30} />
              <div className="mt-0.5 w-full truncate text-[10px] font-semibold">{d.name}</div>
              <div className="text-[10px] font-bold text-primary">{n > 0 ? `×${n}` : seen ? "seen" : "?"}</div>
            </div>
          );
        })}
      </div>
      <div className="rounded-xl bg-primary/10 px-3 py-2 text-[10px] text-primary"><b>Total discovered:</b> {totalDiscovered(S)}</div>
    </>
  );
}