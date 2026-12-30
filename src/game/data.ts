/* Breezevale game data: constants, catalogs and the cozy content tables. */
export const TILE = 48;
export const TILE_TYPE = {
  GRASS: 0,
  PATH: 1,
  WATER: 2,
  SAND: 3,
  BRIDGE: 4,
  PLAZA: 5,
  SOIL: 6,
  PASTURE: 7,
  QUARRY: 8,
} as const;
export type TileType = (typeof TILE_TYPE)[keyof typeof TILE_TYPE];
export const SEASONS = ["Spring", "Summer", "Autumn", "Winter"] as const;
export type Season = (typeof SEASONS)[number];
export const SEASON_DAYS = 4;
export type Weather = "Clear" | "Windy" | "Rain" | "Storm" | "Snow" | "Blossom";
export const WEATHER_INFO: Record<Weather, { windMult: number; regrow: number }> = {
  Clear: { windMult: 1.0, regrow: 1.0 },
  Windy: { windMult: 1.8, regrow: 1.1 },
  Rain: { windMult: 1.25, regrow: 2.3 },
  Storm: { windMult: 2.55, regrow: 2.5 },
  Snow: { windMult: 0.9, regrow: 0.55 },
  Blossom: { windMult: 1.2, regrow: 1.5 },
};
export const SEASON_PALETTE: Record<Season, {
  grassA: string; grassB: string; sandA: string; sandB: string;
  oak: string; birch: string; pine: string; blossom: string;
  flowers: string[]; cropMult: number; weatherBias: Weather[];
}> = {
  Spring: {
    grassA: "#8ac070",
    grassB: "#81b668",
    sandA: "#ead9a8",
    sandB: "#e1ce97",
    oak: "#5e9651",
    birch: "#9ccc65",
    pine: "#3f764d",
    blossom: "#f9a8d4",
    flowers: ["#f472b6", "#fde047", "#ffffff", "#c084fc"],
    cropMult: 1.25,
    weatherBias: ["Clear", "Clear", "Blossom", "Blossom", "Rain", "Windy"],
  },
  Summer: {
    grassA: "#7bb85d",
    grassB: "#72ad54",
    sandA: "#eddba2",
    sandB: "#e3cf94",
    oak: "#3e8442",
    birch: "#7cb342",
    pine: "#2d633c",
    blossom: "#4e964a",
    flowers: ["#facc15", "#fb923c", "#f43f5e", "#38bdf8"],
    cropMult: 1.4,
    weatherBias: ["Clear", "Clear", "Clear", "Windy", "Rain", "Storm"],
  },
  Autumn: {
    grassA: "#b3ae68",
    grassB: "#a8a25f",
    sandA: "#e0c794",
    sandB: "#d6bc87",
    oak: "#d97736",
    birch: "#e3a83b",
    pine: "#4a6b48",
    blossom: "#c84b31",
    flowers: ["#f97316", "#eab308", "#dc2626", "#fef3c7"],
    cropMult: 0.95,
    weatherBias: ["Windy", "Windy", "Clear", "Rain", "Clear", "Windy"],
  },
  Winter: {
    grassA: "#dde7ea",
    grassB: "#d2dee3",
    sandA: "#cfd8dc",
    sandB: "#c5d0d4",
    oak: "#8a99a4",
    birch: "#9aa8b2",
    pine: "#52736f",
    blossom: "#cfd8dc",
    flowers: ["#e0f2fe", "#bae6fd", "#f1f5f9", "#cbd5e1"],
    cropMult: 0.25,
    weatherBias: ["Snow", "Snow", "Clear", "Windy", "Snow", "Clear"],
  },
};
export interface RoleDef {
  id: string;
  label: string;
  color: string;
  hat: string;
  swims: boolean;
}
export const ROLES: RoleDef[] = [
  { id: "farmer", label: "Farmer", color: "#5c9344", hat: "straw", swims: false },
  { id: "lumberjack", label: "Lumberjack", color: "#9c5236", hat: "beanie", swims: false },
  { id: "miner", label: "Miner", color: "#5d6b7c", hat: "helmet", swims: false },
  { id: "miller", label: "Miller", color: "#4f82a3", hat: "bandana", swims: false },
  { id: "chef", label: "Chef", color: "#d46b4c", hat: "toque", swims: false },
  { id: "shepherd", label: "Shepherd", color: "#b87d3e", hat: "beret", swims: false },
  { id: "builder", label: "Builder", color: "#c9962b", hat: "hardhat", swims: false },
  { id: "forager", label: "Forager", color: "#6b9459", hat: "hood", swims: false },
  { id: "fisher", label: "Fisher", color: "#34839c", hat: "bucket", swims: true },
  { id: "beekeeper", label: "Beekeeper", color: "#c7a436", hat: "veil", swims: false },
  { id: "baker", label: "Baker", color: "#c27b5c", hat: "puff", swims: false },
  { id: "weaver", label: "Weaver", color: "#8f5f91", hat: "ribbon", swims: false },
  { id: "gardener", label: "Gardener", color: "#7a9e3f", hat: "straw", swims: false },
  { id: "carpenter", label: "Carpenter", color: "#a9713f", hat: "hardhat", swims: false },
  { id: "blacksmith", label: "Blacksmith", color: "#52525b", hat: "bandana", swims: false },
  { id: "brewer", label: "Brewer", color: "#9a4f3c", hat: "beret", swims: false },
  { id: "herbalist", label: "Herbalist", color: "#498272", hat: "cloak", swims: false },
];
export const HOBBIES = [
  { id: "insects", label: "Insect Collecting" },
  { id: "wildlife", label: "Wildlife Spotting" },
  { id: "flora", label: "Flower Pressing" },
  { id: "fossils", label: "Shell & Fossil Hunting" },
  { id: "carving", label: "Woodcarving" },
  { id: "sky", label: "Sky Watching" },
  { id: "music", label: "Campfire Lute" },
  { id: "flavor", label: "Flavor Tinkering" },
  { id: "gardening", label: "Gardening" },
  { id: "dancing", label: "Dancing" },
  { id: "painting", label: "Painting" },
];
export const hobbyLabel = (id: string) => HOBBIES.find((h) => h.id === id)?.label ?? id;
/** A villager without a hobby dreams of one; friends with that hobby are more likely to teach it. */
export const DREAM_HOBBIES: Record<string, string> = {
  "A Good Friend": "music",
  "Warm Stew": "flavor",
  "New Mill Recipe": "flavor",
  "Cozy Cottage": "carving",
  "Sweet Berries": "flora",
  "Fresh Cheese": "flavor",
  "Blossom Breeze": "flora",
  "Honey Loaf": "flavor",
  "Extra Blanket": "warm",
  "Spiced Cider": "music",
  "Sunny Harvest": "flora",
  "Golden Cake": "flavor",
  "Fishing Trip": "wildlife",
};
export const VILLAGER_NAMES = [
  "Milo", "Clara", "Bram", "Nora", "Toby", "Hazel", "Theo", "Linnea",
  "Owen", "Poppy", "Soren", "Wren", "Felix", "Iris", "Juno", "Alder",
  "Maple", "Rowan", "Pippa", "Cedar", "Etta", "Gideon", "Flora", "Silas",
  "Maren", "Linden", "Tess", "Caleb", "Bryn", "Juniper", "Emmett", "Sable",
];
export const LIKES_POOL = [
  "Berries", "Warm Bread", "Rainy Days", "River Breeze", "Campfire Songs",
  "Wildflowers", "Honey Tea", "Snowfall", "Apple Tart", "Soft Wool",
  "Morning Dew", "Lantern Glow", "Fresh Herbs", "Starry Skies", "Golden Carp",
];
export const WANTS_POOL = [
  "A Good Friend", "Warm Stew", "New Mill Recipe", "Cozy Cottage",
  "Sweet Berries", "Fresh Cheese", "Blossom Breeze", "Honey Loaf",
  "Extra Blanket", "Spiced Cider", "Sunny Harvest", "Golden Cake", "Fishing Trip",
];
export interface ItemDef {
  name: string;
  cat: string;
  food?: number;
  mood?: number;
  energy?: number;
}
export const ITEMS: Record<string, ItemDef> = {
  wood: { name: "Wood", cat: "raw", food: 0 },
  planks: { name: "Planks", cat: "crafted", food: 0 },
  stone: { name: "Stone", cat: "raw", food: 0 },
  cut_stone: { name: "Cut Stone", cat: "crafted", food: 0 },
  copper_ore: { name: "Copper Ore", cat: "raw", food: 0 },
  silver_ore: { name: "Silver Ore", cat: "raw", food: 0 },
  gold_ore: { name: "Gold Ore", cat: "raw", food: 0 },
  iron_ingot: { name: "Iron Ingot", cat: "crafted", food: 0 },
  gem: { name: "Gem", cat: "raw", food: 0 },
  wool: { name: "Wool", cat: "raw", food: 0 },
  yarn: { name: "Yarn", cat: "crafted", food: 0 },
  cloth: { name: "Cloth", cat: "crafted", food: 0 },
  crystal: { name: "Charm", cat: "crafted", food: 0 },
  berries: { name: "Wild Berries", cat: "food", food: 18 },
  mushroom: { name: "Mushroom", cat: "food", food: 16 },
  apple: { name: "Wild Apple", cat: "food", food: 20 },
  herbs: { name: "Wild Herbs", cat: "raw", food: 8 },
  acorn: { name: "Chestnuts", cat: "food", food: 15 },
  fig: { name: "Sunburst Fig", cat: "food", food: 22 },
  rosehip: { name: "Frost Rosehip", cat: "food", food: 17 },
  honey_root: { name: "Honey Root", cat: "food", food: 26, mood: 14 },
  fish: { name: "River Fish", cat: "raw", food: 18 },
  golden_carp: { name: "Golden Carp", cat: "food", food: 28, mood: 18 },
  trout: { name: "Brook Trout", cat: "raw", food: 20 },
  pike: { name: "Pike Perch", cat: "raw", food: 22 },
  catfish: { name: "Catfish", cat: "raw", food: 24 },
  moonlight_koi: { name: "Moonlight Koi", cat: "food", food: 30, mood: 22 },
  frost_minnow: { name: "Frost Minnow", cat: "raw", food: 12 },
  starfin: { name: "Starfin", cat: "food", food: 34, mood: 26 },
  firebell_eel: { name: "Firebell Eel", cat: "raw", food: 26 },
  wheat: { name: "Wheat", cat: "raw", food: 8 },
  turnip: { name: "Turnip", cat: "food", food: 16 },
  corn: { name: "Corn", cat: "food", food: 18 },
  pumpkin: { name: "Pumpkin", cat: "food", food: 24 },
  strawberry: { name: "Strawberry", cat: "food", food: 22 },
  tea_leaf: { name: "Tea Leaf", cat: "raw", food: 6 },
  cotton: { name: "Cotton", cat: "raw", food: 0 },
  golden_grain: { name: "Golden Grain", cat: "raw", food: 14 },
  milk: { name: "Milk", cat: "food", food: 18 },
  egg: { name: "Egg", cat: "food", food: 15 },
  honey: { name: "Honeycomb", cat: "food", food: 22 },
  flour: { name: "Flour", cat: "crafted", food: 10 },
  cornmeal: { name: "Cornmeal", cat: "crafted", food: 10 },
  butter: { name: "Butter", cat: "crafted", food: 16 },
  cheese: { name: "Cheese", cat: "food", food: 28 },
  berry_jam: { name: "Berry Jam", cat: "food", food: 26 },
  herb_oil: { name: "Herb Oil", cat: "crafted", food: 0 },
  honey_but: { name: "Honey Butter", cat: "food", food: 30 },
  vinegar: { name: "Fruit Vinegar", cat: "crafted", food: 0 },
  spice: { name: "Spice Blend", cat: "crafted", food: 0 },
  tea_pack: { name: "Herbal Tea", cat: "food", food: 16, mood: 18 },
  syrup: { name: "Maple Syrup", cat: "crafted", food: 18 },
  fish_cracker: { name: "Fish Crackers", cat: "crafted", food: 22 },
  smoked_fish: { name: "Smoked Fish", cat: "food", food: 30 },
  fish_oil: { name: "Fish Oil", cat: "crafted", food: 0 },
  roe: { name: "Koi Roe", cat: "crafted", food: 14 },
  river_salt: { name: "River Salt", cat: "crafted", food: 0 },
  river_ink: { name: "River Ink", cat: "crafted", food: 0 },
  seed_oil: { name: "Seed Oil", cat: "crafted", food: 0 },
  gold_thread: { name: "Gold Thread", cat: "crafted", food: 0 },
  bread: { name: "Bread", cat: "dish", food: 38, mood: 14, energy: 8 },
  campfire_toast: { name: "Campfire Toast", cat: "dish", food: 34, mood: 12, energy: 6 },
  berry_compote: { name: "Berry Compote", cat: "dish", food: 32, mood: 18, energy: 8 },
  honey_loaf: { name: "Honey Loaf", cat: "dish", food: 48, mood: 22, energy: 14 },
  forest_stew: { name: "Forest Stew", cat: "dish", food: 54, mood: 20, energy: 16 },
  berry_pie: { name: "Berry Pie", cat: "dish", food: 46, mood: 28, energy: 10 },
  fish_chowder: { name: "Fish Chowder", cat: "dish", food: 52, mood: 20, energy: 16 },
  omelette: { name: "Cheese Omelette", cat: "dish", food: 48, mood: 18, energy: 15 },
  apple_tart: { name: "Apple Tart", cat: "dish", food: 44, mood: 26, energy: 12 },
  risotto: { name: "Shroom Risotto", cat: "dish", food: 56, mood: 22, energy: 14 },
  cornbread: { name: "Cornbread", cat: "dish", food: 42, mood: 16, energy: 12 },
  milk_pudding: { name: "Milk Pudding", cat: "dish", food: 38, mood: 26, energy: 10 },
  herb_tea_cup: { name: "Steeped Tea", cat: "dish", food: 24, mood: 30, energy: 22 },
  fig_cake: { name: "Fig Honey Cake", cat: "dish", food: 58, mood: 32, energy: 18 },
  feast: { name: "Valley Feast", cat: "dish", food: 78, mood: 38, energy: 24 },
  spiced_cider: { name: "Spiced Cider", cat: "dish", food: 30, mood: 28, energy: 22 },
  golden_cake: { name: "Golden Cake", cat: "dish", food: 66, mood: 42, energy: 20 },
  grilled_trout: { name: "Grilled Trout", cat: "dish", food: 48, mood: 20, energy: 16 },
  koi_soup: { name: "Koi Moon Soup", cat: "dish", food: 60, mood: 36, energy: 22 },
  fish_tacos: { name: "Riverside Tacos", cat: "dish", food: 52, mood: 24, energy: 16 },
  eel_skewer: { name: "Eel Skewer", cat: "dish", food: 46, mood: 18, energy: 18 },
  minnow_cakes: { name: "Minnow Cakes", cat: "dish", food: 40, mood: 22, energy: 12 },
  pumpkin_soup: { name: "Pumpkin Soup", cat: "dish", food: 50, mood: 24, energy: 14 },
  berry_tart: { name: "Berry Cream Tart", cat: "dish", food: 50, mood: 30, energy: 12 },
  fisher_pie: { name: "Fisher's Pie", cat: "dish", food: 62, mood: 28, energy: 20 },
  valley_platter: { name: "Valley Platter", cat: "dish", food: 84, mood: 44, energy: 28 },
  starch_bread: { name: "Camp Starch Loaf", cat: "dish", food: 40, mood: 14, energy: 10 },
  honey_nut_bars: { name: "Honey-Nut Bars", cat: "dish", food: 44, mood: 26, energy: 16 },
  pickled_turnip: { name: "Pickled Turnip", cat: "dish", food: 36, mood: 20, energy: 10 },
  cheese_pastry: { name: "Cheese Pastry", cat: "dish", food: 50, mood: 24, energy: 14 },
  campfire_tasting: { name: "Campfire Tasting", cat: "dish", food: 80, mood: 40, energy: 26 },
  mayo: { name: "Mayonnaise", cat: "dish", food: 24, mood: 20, energy: 12 },
  yogurt: { name: "Yogurt", cat: "dish", food: 30, mood: 20, energy: 12 },
  pancake: { name: "Pancakes", cat: "dish", food: 50, mood: 20, energy: 12 },
  corn_soup: { name: "Corn Soup", cat: "dish", food: 46, mood: 20, energy: 12 },
  pumpkin_pie: { name: "Pumpkin Pie", cat: "dish", food: 56, mood: 20, energy: 12 },
  golden_toast: { name: "Golden Toast", cat: "dish", food: 68, mood: 40, energy: 22 },
};
export const CROPS = [
  { id: "wheat", name: "Wheat", growSec: 16, seasons: ["Spring", "Summer", "Autumn"] },
  { id: "turnip", name: "Turnip", growSec: 14, seasons: ["Spring", "Autumn", "Winter"] },
  { id: "corn", name: "Corn", growSec: 19, seasons: ["Summer"] },
  { id: "pumpkin", name: "Pumpkin", growSec: 22, seasons: ["Autumn"] },
  { id: "strawberry", name: "Strawberry", growSec: 17, seasons: ["Spring", "Summer"] },
  { id: "tea_leaf", name: "Tea Leaf", growSec: 15, seasons: ["Spring", "Summer", "Autumn"] },
  { id: "cotton", name: "Cotton", growSec: 18, seasons: ["Summer", "Autumn"] },
  { id: "golden_grain", name: "Golden Grain", growSec: 21, seasons: ["Spring", "Summer", "Autumn", "Winter"] },
];
export const WILD_PLANTS_DEF = [
  { id: "berries", name: "Wild Berries", seasons: ["Spring", "Summer", "Autumn"], regrow: 24 },
  { id: "mushroom", name: "Forest Mushroom", seasons: ["Spring", "Autumn"], regrow: 26 },
  { id: "apple", name: "Wild Apples", seasons: ["Summer", "Autumn"], regrow: 28 },
  { id: "herbs", name: "Wild Herbs", seasons: ["Spring", "Summer"], regrow: 22 },
  { id: "acorn", name: "Chestnuts", seasons: ["Autumn", "Winter"], regrow: 26 },
  { id: "fig", name: "Sunburst Fig", seasons: ["Summer"], regrow: 28 },
  { id: "strawberry", name: "Wild Strawberry", seasons: ["Spring"], regrow: 24 },
  { id: "rosehip", name: "Frost Rosehips", seasons: ["Winter"], regrow: 25 },
  { id: "honey_root", name: "Honey Root", seasons: ["Spring", "Summer", "Autumn", "Winter"], regrow: 38 },
];
export type Rarity = "Common" | "Uncommon" | "Rare";
export interface SpecimenDef {
  id: string;
  name: string;
  rarity: Rarity;
  seasons: string[];
  color: string;
  color2: string;
  shiny?: boolean;
  kind?: string;
  hab?: string;
  time?: string;
}
export const INSECTS_DEF: SpecimenDef[] = [
  { id: "swallowtail", name: "Swallowtail", rarity: "Common", seasons: ["Spring", "Summer"], time: "day", color: "#facc15", color2: "#1e293b", hab: "meadow" },
  { id: "blossom_moth", name: "Blossom Moth", rarity: "Uncommon", seasons: ["Spring"], time: "dusk", color: "#f9a8d4", color2: "#fce7f3", hab: "meadow" },
  { id: "honeybee", name: "Honeybee", rarity: "Common", seasons: ["Spring", "Summer"], time: "day", color: "#fbbf24", color2: "#292524", hab: "meadow" },
  { id: "ladybug", name: "Meadow Ladybug", rarity: "Common", seasons: ["Spring", "Summer", "Autumn"], time: "day", color: "#ef4444", color2: "#1f2937", hab: "meadow" },
  { id: "dragonfly", name: "River Dragonfly", rarity: "Uncommon", seasons: ["Summer", "Autumn"], time: "day", color: "#38bdf8", color2: "#0284c7", hab: "water" },
  { id: "firefly", name: "Golden Firefly", rarity: "Common", seasons: ["Summer", "Autumn"], time: "night", color: "#fef08a", color2: "#eab308", hab: "meadow" },
  { id: "emerald_beet", name: "Emerald Beetle", rarity: "Uncommon", seasons: ["Summer"], time: "day", color: "#10b981", color2: "#047857", hab: "forest" },
  { id: "stag_beetle", name: "Stag Beetle", rarity: "Rare", seasons: ["Summer", "Autumn"], time: "any", color: "#78350f", color2: "#451a03", hab: "forest" },
  { id: "cricket", name: "Field Cricket", rarity: "Common", seasons: ["Autumn"], time: "night", color: "#65a30d", color2: "#3f6212", hab: "meadow" },
  { id: "lantern_moth", name: "Lantern Moth", rarity: "Uncommon", seasons: ["Autumn", "Winter"], time: "night", color: "#fdba74", color2: "#c2410c", hab: "plaza" },
  { id: "frost_scarab", name: "Frost Scarab", rarity: "Rare", seasons: ["Winter"], time: "any", color: "#93c5fd", color2: "#1d4ed8", hab: "quarry" },
  { id: "monarch", name: "Golden Monarch", rarity: "Rare", seasons: ["Spring", "Summer"], time: "day", color: "#f59e0b", color2: "#fffbeb", hab: "meadow", shiny: true },
  { id: "atlas_moth", name: "Atlas Moth", rarity: "Rare", seasons: ["Autumn"], time: "night", color: "#d97706", color2: "#fef3c7", hab: "forest", shiny: true },
  { id: "crystal_mant", name: "Crystal Mantis", rarity: "Rare", seasons: ["Spring", "Summer", "Autumn", "Winter"], time: "dusk", color: "#67e8f9", color2: "#ecfeff", hab: "meadow", shiny: true },
];
export const WILD_ANIMALS_DEF: SpecimenDef[] = [
  { id: "robin", name: "Meadow Robin", rarity: "Common", seasons: ["Spring", "Summer", "Autumn"], time: "day", color: "#dc2626", color2: "#78350f", hab: "meadow" },
  { id: "rabbit", name: "Meadow Rabbit", rarity: "Common", seasons: ["Spring", "Summer", "Autumn", "Winter"], time: "any", color: "#d6c3a5", color2: "#ffffff", hab: "meadow" },
  { id: "squirrel", name: "Forest Squirrel", rarity: "Common", seasons: ["Summer", "Autumn"], time: "day", color: "#b45309", color2: "#d97706", hab: "forest" },
  { id: "frog", name: "River Frog", rarity: "Common", seasons: ["Spring", "Summer"], time: "any", color: "#4ade80", color2: "#166534", hab: "shore" },
  { id: "duck", name: "Pond Duck", rarity: "Common", seasons: ["Spring", "Summer", "Autumn"], time: "day", color: "#fef9c3", color2: "#f59e0b", hab: "water" },
  { id: "fox", name: "Autumn Fox", rarity: "Uncommon", seasons: ["Autumn", "Winter"], time: "dusk", color: "#ea580c", color2: "#fff7ed", hab: "forest" },
  { id: "deer", name: "Woodland Deer", rarity: "Rare", seasons: ["Spring", "Summer", "Autumn", "Winter"], time: "dusk", color: "#a16207", color2: "#fef3c7", hab: "forest", shiny: true },
  { id: "hedgehog", name: "Tiny Hedgehog", rarity: "Uncommon", seasons: ["Spring", "Autumn"], time: "any", color: "#713f12", color2: "#d6c3a5", hab: "meadow" },
  { id: "snow_owl", name: "Snowy Owl", rarity: "Rare", seasons: ["Winter"], time: "night", color: "#f8fafc", color2: "#94a3b8", hab: "forest", shiny: true },
];
export const FLORA_DEF: SpecimenDef[] = [
  { id: "spring_daisy", name: "Spring Daisy", rarity: "Common", seasons: ["Spring"], color: "#ffffff", color2: "#475569" },
  { id: "summer_sunbell", name: "Summer Sunbell", rarity: "Common", seasons: ["Summer"], color: "#facc15", color2: "#475569" },
  { id: "autumn_marigold", name: "Autumn Marigold", rarity: "Common", seasons: ["Autumn"], color: "#f97316", color2: "#475569" },
  { id: "winter_snowdrop", name: "Winter Snowdrop", rarity: "Common", seasons: ["Winter"], color: "#e0f2fe", color2: "#475569" },
  { id: "starflower", name: "Starflower", rarity: "Rare", seasons: ["Spring", "Summer"], color: "#c084fc", color2: "#475569", shiny: true },
  { id: "moonbloom", name: "Moonbloom", rarity: "Rare", seasons: ["Autumn", "Winter"], color: "#93c5fd", color2: "#475569", shiny: true },
];
export const FOSSILS_DEF: SpecimenDef[] = [
  { id: "river_shell", name: "River Shell", rarity: "Common", seasons: [], color: "#f5d0c5", color2: "#475569" },
  { id: "sea_glass", name: "Smooth Sea-Glass", rarity: "Uncommon", seasons: [], color: "#67e8f9", color2: "#475569" },
  { id: "ammonite", name: "Ammonite Fossil", rarity: "Rare", seasons: [], color: "#d6c3a5", color2: "#475569", shiny: true },
  { id: "amber_nugget", name: "Amber Nugget", rarity: "Uncommon", seasons: [], color: "#f59e0b", color2: "#475569" },
  { id: "quartz_shard", name: "Quartz Shard", rarity: "Common", seasons: [], color: "#f8fafc", color2: "#475569" },
  { id: "meteor_peb", name: "Meteorite Pebble", rarity: "Rare", seasons: [], color: "#818cf8", color2: "#475569", shiny: true },
];
export const CARVINGS_DEF: SpecimenDef[] = [
  { id: "carved_bird", name: "Carved Bird", rarity: "Common", seasons: [], color: "#c48f5a", color2: "#52321b" },
  { id: "mini_mill", name: "Mini Windmill", rarity: "Uncommon", seasons: [], color: "#b07d4f", color2: "#52321b" },
  { id: "fox_totem", name: "Fox Totem", rarity: "Rare", seasons: [], color: "#d97736", color2: "#52321b", shiny: true },
  { id: "acorn_cup", name: "Acorn Cup", rarity: "Common", seasons: [], color: "#8b5a34", color2: "#52321b" },
  { id: "river_boat", name: "River Boat", rarity: "Uncommon", seasons: [], color: "#a16207", color2: "#52321b" },
];
export const STARS_DEF: SpecimenDef[] = [
  { id: "twin_mills", name: "Twin Mills", rarity: "Common", seasons: [], color: "#fde047", color2: "#475569" },
  { id: "river_serp", name: "River Serpent", rarity: "Uncommon", seasons: [], color: "#93c5fd", color2: "#475569" },
  { id: "lantern_crn", name: "Lantern Crown", rarity: "Uncommon", seasons: [], color: "#fbbf24", color2: "#475569" },
  { id: "frost_hare", name: "Frost Hare", rarity: "Rare", seasons: [], color: "#e0f2fe", color2: "#475569", shiny: true },
  { id: "golden_seed", name: "Golden Seed", rarity: "Rare", seasons: [], color: "#facc15", color2: "#475569", shiny: true },
];
/* Expanded river catches: one row per season, with the chance split for each time of day. */
export interface FishRow {
  name: string;
  common: string[];
  uncommon: string[];
  rare: string[];
  rareChance: number; // chance of rare+uncommon combined
}
export const FISHING_DEF: Record<Season, { day: FishRow; night: FishRow }> = {
  Spring: {
    day: { name: "Spring River", common: ["fish", "trout"], uncommon: ["pike"], rare: ["golden_carp"], rareChance: 0.22 },
    night: { name: "Spring Night", common: ["fish"], uncommon: ["trout", "catfish"], rare: ["moonlight_koi"], rareChance: 0.26 },
  },
  Summer: {
    day: { name: "Summer River", common: ["fish", "trout"], uncommon: ["pike"], rare: ["starfin"], rareChance: 0.2 },
    night: { name: "Summer Night", common: ["fish", "catfish"], uncommon: ["trout", "pike"], rare: ["moonlight_koi"], rareChance: 0.28 },
  },
  Autumn: {
    day: { name: "Autumn River", common: ["trout", "pike"], uncommon: ["catfish"], rare: ["golden_carp"], rareChance: 0.24 },
    night: { name: "Autumn Night", common: ["catfish"], uncommon: ["trout", "fish"], rare: ["firebell_eel"], rareChance: 0.3 },
  },
  Winter: {
    day: { name: "Winter River", common: ["frost_minnow", "trout"], uncommon: ["pike"], rare: ["starfin"], rareChance: 0.2 },
    night: { name: "Winter Night", common: ["frost_minnow", "catfish"], uncommon: ["fish"], rare: ["starfin", "firebell_eel"], rareChance: 0.3 },
  },
};
export const FISH_NAMES = new Set<string>([
  "fish", "golden_carp", "trout", "pike", "catfish", "moonlight_koi", "frost_minnow", "starfin", "firebell_eel",
]);
export const ANIMALS = [
  { id: "chicken", name: "Chicken", produce: "egg", cd: 16, desc: "Lays fresh eggs" },
  { id: "cow", name: "Cow", produce: "milk", cd: 21, desc: "Gives creamy milk" },
  { id: "sheep", name: "Sheep", produce: "wool", cd: 23, desc: "Yields soft wool" },
  { id: "pig", name: "Pig", produce: "mushroom", cd: 20, desc: "Finds truffles" },
  { id: "duck", name: "Duck", produce: "egg", cd: 18, desc: "Lays river eggs" },
  { id: "goat", name: "Goat", produce: "milk", cd: 22, desc: "Gives goat milk" },
  { id: "alpaca", name: "Alpaca", produce: "wool", cd: 24, desc: "Yields fluffy wool" },
  { id: "beehive", name: "Bee Hive", produce: "honey", cd: 18, desc: "Makes honeycomb" },
];
export type Tier = 1 | 2 | 3;
export interface RecipeDef {
  id: string;
  name: string;
  out: string;
  time: number;
  req: Record<string, number>;
  starter: boolean;
  tier: Tier;
}
export const tierOf = (req: Record<string, number>): Tier => {
  const n = Object.keys(req).length + Object.values(req).reduce((s, v) => s + v, 0) / 4;
  return n <= 1.5 ? 1 : n <= 2.6 ? 2 : 3;
};
const recipe = (id: string, name: string, out: string, time: number, req: Record<string, number>, starter = false): RecipeDef => ({
  id, name, out, time, req, starter, tier: tierOf(req),
});
export const MILL_RECIPES: RecipeDef[] = [
  recipe("flour", "Flour", "flour", 9, { wheat: 1 }, true),
  recipe("planks", "Planks", "planks", 9, { wood: 1 }, true),
  recipe("cornmeal", "Cornmeal", "cornmeal", 10, { corn: 1 }),
  recipe("butter", "Butter", "butter", 11, { milk: 1 }),
  recipe("cheese", "Cheese", "cheese", 13, { milk: 1 }),
  recipe("berry_jam", "Berry Jam", "berry_jam", 11, { berries: 2 }),
  recipe("herb_oil", "Herb Oil", "herb_oil", 11, { herbs: 2 }),
  recipe("honey_but", "Honey Butter", "honey_but", 12, { honey: 1, butter: 1 }),
  recipe("cut_stone", "Cut Stone", "cut_stone", 10, { stone: 1 }),
  recipe("iron_ingot", "Iron Ingot", "iron_ingot", 13, { copper_ore: 1 }),
  recipe("yarn", "Yarn", "yarn", 11, { wool: 1 }),
  recipe("cloth", "Woven Cloth", "cloth", 13, { yarn: 1 }),
  recipe("syrup", "Maple Syrup", "syrup", 12, { wood: 1, honey: 1 }),
  recipe("vinegar", "Fruit Vinegar", "vinegar", 12, { apple: 1 }),
  recipe("spice", "Spice Blend", "spice", 10, { herbs: 1, acorn: 1 }),
  recipe("tea_pack", "Herbal Tea", "tea_pack", 10, { tea_leaf: 1 }),
  recipe("crystal", "Crystal Charm", "crystal", 15, { gem: 1, cut_stone: 1 }),
  // — added mill recipes —
  recipe("fish_cracker", "Fish Crackers", "fish_cracker", 10, { fish: 1, flour: 1 }),
  recipe("smoked_fish", "Smoked Fish", "smoked_fish", 14, { fish: 2, wood: 1 }),
  recipe("fish_oil", "Fish Oil", "fish_oil", 12, { fish: 1, herbs: 1 }),
  recipe("roe", "Koi Roe", "roe", 13, { golden_carp: 1 }),
  recipe("river_salt", "River Salt", "river_salt", 11, { herbs: 1, stone: 1 }),
  recipe("river_ink", "River Ink", "river_ink", 13, { catfish: 1, cut_stone: 1 }),
  recipe("seed_oil", "Seed Oil", "seed_oil", 12, { pumpkin: 1 }),
  recipe("gold_thread", "Gold Thread", "gold_thread", 14, { golden_grain: 1, yarn: 1 }),
  recipe("mineral_polish", "Mineral Polish", "cut_stone", 13, { silver_ore: 1, stone: 1 }),
  recipe("sweet_syrup", "Berry Syrup", "syrup", 13, { berries: 1, honey: 1 }),
  recipe("spiced_vinegar", "Spiced Vinegar", "vinegar", 13, { vinegar: 1, spice: 1 }),
  recipe("cheese_wheel", "Aged Cheese", "cheese", 15, { cheese: 1, herbs: 1 }),
  recipe("trout_smoke", "Smoked Trout", "smoked_fish", 12, { trout: 1, wood: 1 }),
  recipe("eel_oil", "Eel Oil", "fish_oil", 12, { firebell_eel: 1 }),
];
export const KITCHEN_DISHES: RecipeDef[] = [
  recipe("campfire_toast", "Campfire Toast", "campfire_toast", 8, { flour: 1 }, true),
  recipe("berry_compote", "Berry Compote", "berry_compote", 8, { berries: 1 }, true),
  recipe("honey_loaf", "Honey Loaf", "honey_loaf", 11, { flour: 1, honey: 1 }),
  recipe("forest_stew", "Forest Stew", "forest_stew", 12, { mushroom: 1, herbs: 1 }),
  recipe("berry_pie", "Berry Pie", "berry_pie", 12, { flour: 1, berries: 1 }),
  recipe("fish_chowder", "Fish Chowder", "fish_chowder", 12, { fish: 1, milk: 1 }),
  recipe("omelette", "Cheese Omelette", "omelette", 10, { egg: 1, cheese: 1 }),
  recipe("apple_tart", "Apple Tart", "apple_tart", 11, { flour: 1, apple: 1 }),
  recipe("risotto", "Shroom Risotto", "risotto", 12, { mushroom: 1, milk: 1 }),
  recipe("cornbread", "Cornbread", "cornbread", 10, { corn: 1, egg: 1 }),
  recipe("milk_pudding", "Milk Pudding", "milk_pudding", 9, { milk: 1, honey: 1 }),
  recipe("herb_tea_cup", "Steeped Tea", "herb_tea_cup", 9, { tea_leaf: 1 }),
  recipe("fig_cake", "Fig Honey Cake", "fig_cake", 13, { fig: 1, honey: 1 }),
  recipe("feast", "Valley Feast", "feast", 16, { bread: 1, cheese: 1, berries: 1 }),
  recipe("spiced_cider", "Spiced Cider", "spiced_cider", 10, { apple: 1, honey: 1 }),
  recipe("golden_cake", "Golden Cake", "golden_cake", 14, { flour: 1, egg: 1, honey: 1 }),
  // — added kitchen dishes —
  recipe("grilled_trout", "Grilled Trout", "grilled_trout", 11, { trout: 1, herbs: 1 }),
  recipe("koi_soup", "Koi Moon Soup", "koi_soup", 14, { moonlight_koi: 1, herbs: 1 }),
  recipe("fish_tacos", "Riverside Tacos", "fish_tacos", 12, { fish: 1, corn: 1 }),
  recipe("eel_skewer", "Eel Skewer", "eel_skewer", 11, { firebell_eel: 1, spice: 1 }),
  recipe("minnow_cakes", "Minnow Cakes", "minnow_cakes", 10, { frost_minnow: 1, flour: 1 }),
  recipe("pumpkin_soup", "Pumpkin Soup", "pumpkin_soup", 12, { pumpkin: 1, milk: 1 }),
  recipe("berry_tart", "Berry Cream Tart", "berry_tart", 12, { strawberry: 1, flour: 1, butter: 1 }),
  recipe("fisher_pie", "Fisher's Pie", "fisher_pie", 14, { smoked_fish: 1, flour: 1, egg: 1 }),
  recipe("valley_platter", "Valley Platter", "valley_platter", 17, { fish_chowder: 1, cornbread: 1, honey_loaf: 1 }),
  recipe("starch_bread", "Camp Starch Loaf", "starch_bread", 9, { cornmeal: 1, butter: 1 }),
  recipe("honey_nut_bars", "Honey-Nut Bars", "honey_nut_bars", 11, { acorn: 1, honey: 1, flour: 1 }),
  recipe("starfin_tea", "Starfin Tea", "herb_tea_cup", 12, { starfin: 1, tea_leaf: 1 }),
  recipe("catfish_stew", "Catfish Stew", "fish_chowder", 13, { catfish: 1, herbs: 1, milk: 1 }),
  recipe("pickled_turnip", "Pickled Turnip", "pickled_turnip", 10, { turnip: 1, vinegar: 1 }),
  recipe("cheese_pastry", "Cheese Pastry", "cheese_pastry", 12, { cheese: 1, butter: 1, flour: 1 }),
  recipe("campfire_tasting", "Campfire Tasting", "campfire_tasting", 15, { honey_but: 1, fish: 1, cornbread: 1 }),
  recipe("golden_toast", "Golden Toast", "golden_toast", 15, { golden_grain: 1, butter: 1, honey: 1 }),
  recipe("pike_skillet", "Pike Skillet", "grilled_trout", 12, { pike: 1, butter: 1 }),
  recipe("mayo", "Mayonnaise", "mayo", 11, { egg: 2 }),
  recipe("yogurt", "Yogurt", "yogurt", 11, { milk: 2 }),
  recipe("pancake", "Pancakes", "pancake", 11, { flour: 1, egg: 1, milk: 1 }),
  recipe("corn_soup", "Corn Soup", "corn_soup", 11, { corn: 1, milk: 1 }),
  recipe("pumpkin_pie", "Pumpkin Pie", "pumpkin_pie", 11, { pumpkin: 1, flour: 1, egg: 1 }),
  recipe("jam_toast", "Jam Toast", "campfire_toast", 9, { bread: 1, berry_jam: 1 }),
];
export interface BuildingDef {
  id: string;
  name: string;
  kind: "upgrade" | "mill" | "build" | "decor";
  w?: number;
  h?: number;
  light?: boolean;
  color?: string;
  desc: string;
  cost?: Record<string, number>;
}
export const BUILDINGS_DRAFT: BuildingDef[] = [
  { id: "mill_slot", name: "Extra Mill Slot", kind: "upgrade", desc: "+1 Windmill grinding slot" },
  { id: "speed_blades", name: "Gale Sail Blades", kind: "upgrade", desc: "+25% Windmill sail speed" },
  { id: "red_mill", name: "Red Windmill", kind: "mill", color: "#c45848", w: 2, h: 2, desc: "Adds an auxiliary windmill", cost: { planks: 3, cut_stone: 2 } },
  { id: "blue_mill", name: "Blue Windmill", kind: "mill", color: "#4882ab", w: 2, h: 2, desc: "Adds a coastal windmill", cost: { planks: 3, cut_stone: 2, iron_ingot: 1 } },
  { id: "cottage", name: "Cozy Cottage", kind: "build", w: 2, h: 2, desc: "Warm beds for sleepers", cost: { planks: 2, stone: 2 } },
  { id: "greenhouse", name: "Greenhouse", kind: "build", w: 2, h: 2, desc: "Keeps crops growing in Winter", cost: { planks: 2, cut_stone: 2 } },
  { id: "bug_garden", name: "Butterfly Garden", kind: "decor", light: false, desc: "Attracts more insects", cost: { wood: 1, berries: 1 } },
  { id: "birdhouse", name: "Birdhouse Post", kind: "decor", light: false, desc: "Attracts birds & critters", cost: { planks: 1 } },
  { id: "bug_lantern", name: "Bug Lantern", kind: "decor", light: true, desc: "Attracts night moths & fireflies", cost: { wood: 1, stone: 1 } },
  { id: "display_stand", name: "Display Stand", kind: "decor", light: false, desc: "Shows village finds in plaza", cost: { planks: 1, copper_ore: 1 } },
  { id: "flower_arch", name: "Flower Arch", kind: "decor", light: false, desc: "Cozy seasonal garden arch", cost: { wood: 2, cut_stone: 1 } },
  { id: "wishing_well", name: "Wishing Well", kind: "decor", light: false, desc: "Lifts mood near the plaza", cost: { stone: 3 } },
  { id: "bench", name: "Campfire Bench", kind: "decor", light: false, desc: "Warm spot to rest & play lute", cost: { planks: 2 } },
  { id: "pier", name: "Pier Dock", kind: "decor", light: false, desc: "A wooden spot to fish and dive from", cost: { planks: 3 } },
  { id: "lantern", name: "Lantern Post", kind: "decor", light: true, desc: "Warm golden night glow", cost: { wood: 1, copper_ore: 1 } },
  { id: "bridge", name: "River Bridge", kind: "decor", desc: "A new crossing over the river", cost: { planks: 3 } },
  { id: "playground", name: "Playground", kind: "build", w: 2, h: 2, desc: "Swings for the village", cost: { planks: 2, stone: 1 } },
  { id: "yellow_mill", name: "Yellow Windmill", kind: "mill", color: "#d9a92e", w: 2, h: 2, desc: "Another windmill", cost: { planks: 3, cut_stone: 2 } },
  { id: "black_mill", name: "Black Windmill", kind: "mill", color: "#3f3f46", w: 2, h: 2, desc: "Another windmill", cost: { planks: 4, iron_ingot: 2 } },
];
export const BLESSINGS = [
  { id: "b_sun", name: "Sunburst", weather: "Clear" as Weather, desc: "Warm sunlit breeze & high mood" },
  { id: "b_rain", name: "Gentle Rain", weather: "Rain" as Weather, desc: "Fast crop & wild regrowth" },
  { id: "b_gale", name: "Tail Wind", weather: "Windy" as Weather, desc: "Strong sail speed burst" },
  { id: "b_blossom", name: "Blossom Breeze", weather: "Blossom" as Weather, desc: "Lifts everyone mood & spawns bugs" },
];
export const MILLS: [string, string, string[]][] = [
  ["windmill", "Village Windmill · Basics", []],
  ["red_mill", "Red Windmill · Dairy & Preserves", ["butter", "cheese", "berry_jam", "honey_but", "syrup", "vinegar", "spice", "sweet_syrup", "spiced_vinegar", "cheese_wheel"]],
  ["blue_mill", "Blue Windmill · River Goods", ["fish_cracker", "smoked_fish", "fish_oil", "roe", "river_salt", "river_ink", "trout_smoke", "eel_oil"]],
  ["yellow_mill", "Yellow Windmill · Thread, Tea & Oil", ["yarn", "cloth", "gold_thread", "seed_oil", "herb_oil", "tea_pack"]],
  ["black_mill", "Black Windmill · Gems & Ore", ["crystal", "mineral_polish"]],
];
export const millOf = (id: string) => MILLS.find((m) => m[2].includes(id))?.[0] ?? "windmill";

/* —— Items & recipes adapted from Story of Seasons: Grand Bazaar —— */
const title = (id: string) => id.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
const parse = (text: string) => text.split(" ").map((e) => {
  const [id, ing] = e.split("=");
  return { id, req: Object.fromEntries(ing.split("+").map((p) => { const [k, n] = p.split("*"); return [k, Number(n ?? 1)]; })) as Record<string, number> };
});
// id:growSec:seasons (p=Spring u=Summer a=Autumn w=Winter)
const CODE: Record<string, Season> = { p: "Spring", u: "Summer", a: "Autumn", w: "Winter" };
for (const c of "rice:20:ua soybean:17:pu potato:16:pa tomato:18:u onion:16:pw radish:12:paw cucumber:15:u eggplant:17:ua garlic:18:aw sugarcane:20:u peppercorn:22:u lemon:22:uw grapes:22:a coffee_bean:24:u cacao_bean:24:u buckwheat:16:a".split(" ")) {
  const [id, sec, s] = c.split(":");
  CROPS.push({ id, name: title(id), growSec: Number(sec), seasons: [...s].map((x) => CODE[x]) });
  ITEMS[id] = { name: title(id), cat: "food", food: 10 };
}
// these two are windmill goods in Grand Bazaar, not kitchen dishes
for (const id of ["mayo", "yogurt"]) KITCHEN_DISHES.splice(KITCHEN_DISHES.findIndex((x) => x.id === id), 1);
const addMill = (mill: string, cat: string, food: number, text: string) => {
  for (const { id, req } of parse(text)) {
    ITEMS[id] ??= { name: title(id), cat, food };
    MILL_RECIPES.push(recipe(id, title(id), id, 11, req));
    MILLS.find((m) => m[0] === mill)![2].push(id);
  }
};
addMill("red_mill", "food", 16, "yogurt=milk mayonnaise=egg miso=soybean soy_sauce=soybean salt=stone*2 sugar=sugarcane pepper=peppercorn rice_flour=rice soy_flour=soybean breadcrumbs=bread bottled_chestnuts=acorn pickled_onion=onion+vinegar pickled_radish=radish+vinegar pickled_potato=potato+vinegar");
addMill("red_mill", "crafted", 0, "lumber=wood*5 herbal_perfume=herbs*2 black_necklace=gem+silver_ore");
addMill("blue_mill", "food", 24, "herb_cheese=milk+herbs herb_butter=milk+herbs herb_mayonnaise=mayonnaise+herbs fruit_yogurt=yogurt+herbs+strawberry pure_honey=honey pickled_pumpkin=pumpkin+vinegar pickled_corn=corn+vinegar pickled_cucumber=cucumber+vinegar pickled_eggplant=eggplant+vinegar nut_oil=acorn+seed_oil grape_oil=grapes+seed_oil mochi=cooked_rice coffee_pack=coffee_bean chocolate=cacao_bean buckwheat_flour=buckwheat");
addMill("blue_mill", "crafted", 0, "sturdy_lumber=lumber*5 sturdy_stone=cut_stone*5 purple_necklace=gem+silver_ore+copper_ore*3 yellow_brooch=gem+silver_ore+copper_ore*3");
addMill("yellow_mill", "crafted", 0, "black_tea_tin=tea_leaf*2 mint_tea_tin=tea_leaf+herbs strawberry_tea_tin=tea_leaf+strawberry lemon_tea_tin=tea_leaf+lemon");
MILLS.find((m) => m[0] === "blue_mill")![1] = "Blue Windmill · Specialty Goods";
const addDish = (food: number, text: string) => {
  for (const { id, req } of parse(text)) {
    ITEMS[id] ??= { name: title(id), cat: "dish", food, mood: 20, energy: 12 };
    KITCHEN_DISHES.push(recipe(id, title(id), id, 10, req));
  }
};
addDish(24, "apple_juice=apple strawberry_juice=strawberry tomato_juice=tomato honey_juice=pure_honey black_tea=black_tea_tin mint_tea=mint_tea_tin strawberry_tea=strawberry_tea_tin lemon_tea=lemon_tea_tin hot_coffee=coffee_pack warm_milk=milk soy_milk=soybean");
addDish(36, "pudding=milk+egg soy_milk_pudding=egg+soy_milk apple_jam=apple+lemon+sugar strawberry_jam=strawberry+lemon+sugar grape_jam=grapes+lemon+sugar boiled_egg=egg fried_egg=egg+seed_oil poached_egg=egg+soy_sauce cooked_rice=rice grilled_fish=fish sashimi=fish herb_salad=herbs tomato_salad=tomato turnip_salad=turnip onion_salad=onion tofu=soybean toasted_mochi=mochi");
addDish(48, "bread=flour+salt toast=bread buttered_roll=egg+flour+butter cookies=egg+flour herb_cookies=egg+flour+herbs honey_cake=egg+flour+pure_honey scones=milk+flour+butter omelet_rice=cooked_rice+omelette french_fries=potato+seed_oil mashed_potatoes=potato+butter hash_browns=potato+flour+seed_oil pasta=egg+flour herb_pasta=herbs+flour+seed_oil mushroom_pasta=mushroom+butter+pasta mushroom_rice=mushroom*3+rice sauteed_turnips=turnip+butter sandwich=tomato+cucumber+bread gazpacho=garlic+tomato+bread tomato_risotto=rice+tomato+onion+cheese tofu_steak=soybean+tofu popcorn=corn+seed_oil ice_cream=egg+milk+sugar milk_porridge=milk+rice+salt potato_pancakes=egg+potato+flour strawberry_mochi=mochi+strawberry");
