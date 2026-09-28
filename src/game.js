export const SPOTS = [
  {
    id: "lake",
    name: "Lake Lumen",
    sub: "Pine country · Freshwater",
    color: 0x24675c,
    seed: 21,
    fish: ["Bluegill", "Rainbow Trout", "Largemouth Bass", "Golden Carp"],
  },
  {
    id: "river",
    name: "River Rush",
    sub: "Foothills · Moving water",
    color: 0x387e87,
    seed: 83,
    fish: ["Rainbow Trout", "Atlantic Salmon", "Perch"],
  },
  {
    id: "dock",
    name: "Saltwind Pier",
    sub: "Coastal inlet · Saltwater",
    color: 0x21566e,
    seed: 47,
    fish: ["Sea Bass", "Red Drum", "Lumen Leviathan"],
  },
  {
    id: "swamp",
    name: "Cypress Hollow",
    sub: "Wetlands · Backwater",
    color: 0x415741,
    seed: 95,
    fish: ["Catfish", "Largemouth Bass", "Golden Carp"],
  },
  {
    id: "ice",
    name: "Frostmere",
    sub: "Alpine lake · Ice fishing",
    color: 0x59868d,
    seed: 12,
    fish: ["Arctic Char", "Perch", "Starlit Salmon"],
  },
];
export const FISH = [
  ["Bluegill", 0.2, 1.2, 12, 0.7, "Common", "#a1ae66"],
  ["Rainbow Trout", 0.5, 3.5, 23, 1, "Uncommon", "#bdb7b6"],
  ["Largemouth Bass", 1, 6, 28, 1.1, "Uncommon", "#789665"],
  ["Golden Carp", 2, 9, 62, 1.35, "Rare", "#e4ae44"],
  ["Atlantic Salmon", 2, 9, 38, 1.2, "Uncommon", "#d3a496"],
  ["Perch", 0.3, 2, 15, 0.8, "Common", "#afbd67"],
  ["Sea Bass", 1, 7, 35, 1.15, "Uncommon", "#7d97a2"],
  ["Red Drum", 2, 12, 42, 1.25, "Rare", "#b98b6c"],
  ["Lumen Leviathan", 12, 28, 95, 1.55, "Legendary", "#65bab0"],
  ["Catfish", 2, 14, 25, 1.2, "Uncommon", "#8c8974"],
  ["Arctic Char", 1, 6, 40, 1.1, "Rare", "#bd9c93"],
  ["Starlit Salmon", 4, 16, 75, 1.4, "Legendary", "#8eaeca"],
].map(([name, min, max, price, strength, rarity, color]) => ({
  name,
  min,
  max,
  price,
  strength,
  rarity,
  color,
}));
export const RODS = [
  "Creekside bamboo",
  "Trail graphite",
  "Wildwater carbon",
  "Expedition titanium",
];
export const LURES = ["Worm", "Silver spinner", "Golden spoon"];
export function fresh() {
  return {
    version: 1,
    credits: 120,
    xp: 0,
    rod: 0,
    line: 0,
    lure: 0,
    health: 100,
    bag: [],
    journal: {},
    total: 0,
    best: 0,
    spot: "lake",
    volume: 0.55,
    ambienceVolume: 0.35,
    sfxVolume: 0.7,
    uiVolume: 0.35,
    weather: "clear",
    hour: 17,
    season: "Summer",
    autoReel: false,
  };
}
export function restore(raw) {
  const s = fresh();
  try {
    const d = JSON.parse(raw);
    if (d?.version === 1) {
      for (const k of ["credits", "xp", "total", "best"])
        if (Number.isFinite(d[k]) && d[k] >= 0) s[k] = d[k];
      for (const k of ["rod", "line", "lure"])
        if (
          Number.isInteger(d[k]) &&
          d[k] >= 0 &&
          d[k] <= (k === "lure" ? 2 : 3)
        )
          s[k] = d[k];
      s.health = Number.isFinite(d.health)
        ? Math.max(0, Math.min(100, d.health))
        : 100;
      s.bag = Array.isArray(d.bag)
        ? d.bag
            .filter(
              (f) =>
                FISH.some((x) => x.name === f.name) &&
                Number.isFinite(f.value) &&
                f.value >= 0 &&
                Number.isFinite(f.weight) &&
                f.weight > 0,
            )
            .slice(-150)
        : [];
      s.journal =
        d.journal && typeof d.journal === "object" && !Array.isArray(d.journal)
          ? d.journal
          : {};
      if (SPOTS.some((p) => p.id === d.spot)) s.spot = d.spot;
      for (const k of ["weather", "season"])
        if (typeof d[k] === "string") s[k] = d[k];
      if (Number.isFinite(d.hour)) s.hour = Math.max(0, Math.min(23, d.hour));
      if (Number.isFinite(d.volume))
        s.volume = Math.max(0, Math.min(1, d.volume));
      for (const k of ["ambienceVolume", "sfxVolume", "uiVolume"])
        if (Number.isFinite(d[k])) s[k] = Math.max(0, Math.min(1, d[k]));
      s.autoReel = !!d.autoReel;
    }
  } catch {}
  return s;
}
export class FishingGame {
  constructor(save = fresh(), random = Math.random) {
    this.save = save;
    this.random = random;
    this.state = "idle";
    this.time = 0;
    this.reeling = false;
    this.power = 0;
    this.distance = 0;
    this.tension = 0;
    this.progress = 0;
    this.events = [];
  }
  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }
  charge() {
    if (this.state !== "idle" || this.save.health <= 0) return false;
    this.state = "charging";
    this.power = 0.12;
    return true;
  }
  cast() {
    if (this.state !== "charging") return;
    this.state = "casting";
    this.distance = 12 + this.power * 28 + this.save.rod * 3;
    this.timer = 0.9;
    this.emit("cast");
  }
  hook() {
    if (this.state !== "bite") return false;
    const pool = FISH.filter((f) =>
      SPOTS.find((s) => s.id === this.save.spot).fish.includes(f.name),
    );
    const weighted = pool.flatMap((f) =>
      Array(
        f.rarity === "Legendary"
          ? 1 + this.save.lure
          : f.rarity === "Rare"
            ? 2 + this.save.lure
            : 7,
      ).fill(f),
    );
    const f = weighted[Math.floor(this.random() * weighted.length)];
    this.fish = {
      ...f,
      weight: +(f.min + this.random() * (f.max - f.min)).toFixed(2),
    };
    this.fish.value = Math.round(this.fish.price * this.fish.weight);
    this.state = "fight";
    this.tension = 0.27;
    this.progress = 0;
    this.fightTime = 0;
    this.slack = 0;
    this.emit("hook");
    return true;
  }
  cancel() {
    this.state = "idle";
    this.reeling = false;
    this.power = 0;
    this.emit("reset");
  }
  tick(dt) {
    dt = Math.max(0, Math.min(0.1, dt));
    this.time += dt;
    if (this.state === "charging")
      this.power = Math.min(1, this.power + dt * 0.55);
    if (this.state === "casting" && (this.timer -= dt) <= 0) {
      this.state = "waiting";
      this.timer = (2.7 + this.random() * 4) / (1 + this.save.lure * 0.25);
      this.emit("splash");
    } else if (this.state === "waiting" && (this.timer -= dt) <= 0) {
      this.state = "bite";
      this.timer = 4;
      this.emit("bite");
    } else if (this.state === "bite" && (this.timer -= dt) <= 0) {
      this.cancel();
      this.emit("miss");
    } else if (this.state === "fight") {
      this.fightTime += dt;
      this.surge = Math.sin(this.fightTime * 1.8) > 0.5;
      const reel = this.reeling || (this.save.autoReel && this.tension < 0.66);
      this.tension = Math.max(
        0,
        this.tension +
          dt *
            (reel
              ? ((0.15 + (this.surge ? 0.27 : 0)) * this.fish.strength) /
                (1 + this.save.line * 0.25)
              : -0.38),
      );
      this.progress = Math.max(
        0,
        this.progress +
          dt *
            (reel
              ? ((this.surge ? 0.015 : 0.075) * (1 + this.save.rod * 0.23)) /
                this.fish.strength
              : -0.012),
      );
      this.slack = reel ? 0 : this.slack + dt;
      this.save.health = Math.max(
        0,
        this.save.health - dt * (this.tension > 0.82 ? 2 : 0.04),
      );
      if (this.tension >= 1 || this.save.health <= 0) {
        this.save.health = Math.max(0, this.save.health - 8);
        this.cancel();
        this.emit("snap");
      } else if (this.slack > 10) {
        this.cancel();
        this.emit("escaped");
      } else if (this.progress >= 1) {
        const f = this.fish;
        this.save.total++;
        this.save.xp += Math.round(f.value / 2) + 20;
        this.save.best = Math.max(this.save.best, f.weight);
        if (this.save.bag.length >= 150)
          this.save.credits += this.save.bag.shift().value;
        this.save.bag.push({ ...f, id: Date.now() + this.random() });
        const j = this.save.journal[f.name] || { count: 0, best: 0 };
        this.save.journal[f.name] = {
          count: j.count + 1,
          best: Math.max(j.best, f.weight),
        };
        this.cancel();
        this.emit("catch", { fish: f });
      }
    }
  }
  upgrade(key) {
    if (!["rod", "line", "lure"].includes(key)) return false;
    const max = key === "lure" ? 2 : 3;
    const cost =
      (this.save[key] + 1) * (key === "rod" ? 120 : key === "line" ? 90 : 80);
    if (this.save[key] >= max || this.save.credits < cost) return false;
    this.save.credits -= cost;
    this.save[key]++;
    return true;
  }
  sell() {
    const total = this.save.bag.reduce((a, f) => a + f.value, 0);
    this.save.credits += total;
    this.save.bag = [];
    return total;
  }
  repair() {
    if (this.save.credits < 25) return false;
    this.save.credits -= 25;
    this.save.health = 100;
    return true;
  }
}
