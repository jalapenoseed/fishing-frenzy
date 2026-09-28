import { FishingGame, restore, SPOTS, FISH, RODS, LURES } from "./game.js";
import { LakeAudio } from "./audio.js";
const $ = (id) => document.getElementById(id),
  KEY = "fishing-frenzy-wildwater-v1";
let raw;
try {
  raw = localStorage.getItem(KEY);
} catch {}
const save = restore(raw),
  game = new FishingGame(save),
  audio = new LakeAudio();
let world,
  started = false,
  toastUntil = 0,
  gyro = false;
let ready = false,
  renderFailed = false,
  muted = false;
function loadingError(message) {
  window.dispatchEvent(new Event("ff-failed"));
  audio.ctx?.suspend().catch(() => {});
  ready = false;
  started = false;
  renderFailed = true;
  $("welcome").hidden = false;
  $("load-status").textContent = message;
  $("retry-load").hidden = false;
  $("begin").disabled = true;
  $("begin").textContent = "Unable to start";
  document.documentElement.dataset.ready = "false";
}
async function initialize() {
  try {
    $("load-status").textContent = "Loading the 3D engine…";
    const { World } = await import("./world.js");
    await new Promise(requestAnimationFrame);
    $("load-status").textContent = "Preparing the shoreline…";
    await new Promise(requestAnimationFrame);
    world = new World($("world"));
    world.build(SPOTS.find((s) => s.id === save.spot));
    await new Promise(requestAnimationFrame);
    world.update(0, 0, game, save);
    ready = true;
    document.documentElement.dataset.ready = "true";
    $("load-status").textContent = world.low
      ? "Ready · Lightweight phone graphics"
      : "Ready · Reflective water graphics";
    $("begin").disabled = false;
    $("begin").textContent = "Find your quiet ↗";
    $("retry-load").hidden = true;
    window.dispatchEvent(new Event("ff-ready"));
  } catch (e) {
    loadingError(
      "The 3D scene could not start. Try lightweight mode, or reopen in Safari/Chrome.",
    );
    console.warn("Fishing Frenzy initialization:", e.message);
  }
}
$("world").addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  audio.ctx?.suspend();
  persist();
  loadingError(
    "Graphics were interrupted. Your progress is saved. Tap retry to reconnect.",
  );
});
document.addEventListener("click", (e) => {
  if (e.target.closest("button") && ready) {
    audio.start();
    audio.play("ui");
  }
});
$("mute").onclick = () => {
  muted = !muted;
  audio.setVolume(muted ? 0 : save.volume);
  $("mute").textContent = muted ? "♫ ×" : "♫";
  $("mute").setAttribute("aria-label", muted ? "Unmute audio" : "Mute audio");
};
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    toast("Save storage is full. Your current session is still playable.");
  }
}
function toast(s) {
  $("toast").textContent = s;
  toastUntil = performance.now() + 4200;
}
function open(title, html) {
  if (game.state === "charging") game.cancel();
  game.reeling = false;
  $("panel-title").textContent = title;
  $("panel-body").innerHTML = html;
  $("panel").showModal();
}
$("close-panel").onclick = () => $("panel").close();
$("panel").addEventListener("click", (e) => {
  if (e.target === $("panel")) $("panel").close();
});
$("begin").onclick = () => {
  if (!ready) return;
  started = true;
  $("welcome").hidden = true;
  audio.setVolume(save.volume);
  audio.setMix(save);
  audio.start();
  toast(
    "Hold CAST, release, then tap at the bite. Drag the lake to look around.",
  );
};
function down() {
  if (!started || $("panel").open) return;
  audio.start();
  if (game.state === "idle") {
    if (save.health <= 0) {
      toast("Your rod needs repair. Open Outfitter.");
      return;
    }
    game.charge();
  } else if (game.state === "bite") game.hook();
  else if (game.state === "fight") game.reeling = true;
}
function up() {
  if (game.state === "charging") game.cast();
  game.reeling = false;
}
$("action").onpointerdown = (e) => {
  e.preventDefault();
  $("action").setPointerCapture(e.pointerId);
  down();
};
$("action").onpointerup = up;
$("action").onlostpointercapture = up;
$("action").onpointercancel = () => {
  if (game.state === "charging") game.cancel();
  game.reeling = false;
};
$("cancel").onclick = () => game.cancel();
addEventListener("keydown", (e) => {
  if (
    e.code === "Space" &&
    !e.repeat &&
    !(e.target instanceof HTMLInputElement) &&
    !(e.target instanceof HTMLSelectElement)
  ) {
    e.preventDefault();
    down();
  }
  if (e.key === "Escape") game.reeling = false;
});
addEventListener("keyup", (e) => {
  if (e.code === "Space") up();
});
addEventListener("blur", () => {
  game.reeling = false;
  if (game.state === "charging") game.cancel();
});
document.addEventListener("visibilitychange", () => {
  game.reeling = false;
  if (document.hidden) {
    audio.ctx?.suspend();
    persist();
  } else if (started) audio.ctx?.resume().catch(() => {});
});
function travel() {
  open(
    "Find your water",
    `<div class="cards">${SPOTS.map((s, i) => `<div class="card"><span class="eyebrow">0${i + 1} / ${s.id === save.spot ? "YOU ARE HERE" : "EXPLORE"}</span><h3>${s.name}</h3><p>${s.sub}<br>${s.fish.join(" · ")}</p><button data-spot="${s.id}">Fish these waters ↗</button></div>`).join("")}</div>`,
  );
  document.querySelectorAll("[data-spot]").forEach(
    (b) =>
      (b.onclick = () => {
        game.cancel();
        save.spot = b.dataset.spot;
        world.build(SPOTS.find((s) => s.id === save.spot));
        persist();
        $("panel").close();
        toast("New water. New stories.");
      }),
  );
}
$("travel").onclick = travel;
function bag() {
  open(
    "Your creel",
    save.bag.length
      ? `<p>${save.bag.length} fish · ${save.bag.reduce((a, f) => a + f.value, 0)} C at market</p>${save.bag.map((f) => `<div class="list-row"><span>${f.name}<small>${f.rarity} · ${f.weight.toFixed(2)} kg</small></span><b>${f.value} C</b></div>`).join("")}<br><button id="sell">Sell catch</button>`
      : '<div class="empty">Every good story starts with a cast.</div><p>Your catches will appear here.</p>',
  );
  if ($("sell"))
    $("sell").onclick = () => {
      const n = game.sell();
      audio.play("sell");
      persist();
      bag();
      toast(`Catch sold for ${n} C.`);
    };
}
$("bag").onclick = bag;
function shop() {
  open(
    "The Wildwater Outfitter",
    `<p>${Math.round(save.credits)} C to spend · Rod condition ${Math.round(save.health)}%</p><div class="cards">${[
      "rod",
      "line",
      "lure",
    ]
      .map((k) => {
        const max = k === "lure" ? 2 : 3,
          cost = (save[k] + 1) * (k === "rod" ? 120 : k === "line" ? 90 : 80);
        return `<div class="card"><span class="eyebrow">${k.toUpperCase()} · TIER ${save[k] + 1}</span><h3>${k === "rod" ? RODS[save.rod] : k === "lure" ? LURES[save.lure] : `${4 + save.line * 4} lb braided line`}</h3><p>${k === "rod" ? "Faster retrieves and longer casts." : k === "line" ? "More control under heavy tension." : "More frequent bites and better rare-fish odds."}</p><button data-buy="${k}" ${save[k] >= max || save.credits < cost ? "disabled" : ""}>${save[k] >= max ? "Fully upgraded" : `Upgrade · ${cost} C`}</button></div>`;
      })
      .join(
        "",
      )}<div class="card"><span class="eyebrow">SERVICE BENCH</span><h3>A fresh start</h3><p>Repair your rod to full condition.</p><button id="repair" ${save.credits < 25 || save.health === 100 ? "disabled" : ""}>Repair · 25 C</button><button id="rescue" ${save.health > 0 || save.credits >= 25 ? "hidden" : ""}>Borrow a basic rod · Free</button></div></div>`,
  );
  document.querySelectorAll("[data-buy]").forEach(
    (b) =>
      (b.onclick = () => {
        if (game.upgrade(b.dataset.buy)) audio.play("upgrade");
        persist();
        shop();
      }),
  );
  $("repair").onclick = () => {
    if (game.repair()) audio.play("upgrade");
    persist();
    shop();
  };
  $("rescue").onclick = () => {
    save.health = 50;
    persist();
    shop();
  };
}
$("shop").onclick = shop;
function journal() {
  open(
    "The field journal",
    `<p>${Object.keys(save.journal).length} / ${FISH.length} species discovered · ${save.total} lifetime catches</p><div class="cards">${FISH.map(
      (f) => {
        const j = save.journal[f.name];
        return `<div class="card"><span class="eyebrow">${f.rarity.toUpperCase()}</span><h3 style="color:${j ? f.color : "#718477"}">${j ? f.name : "Undiscovered"}</h3><p>${
          j
            ? `${j.count} landed · Best ${j.best.toFixed(2)} kg`
            : SPOTS.filter((s) => s.fish.includes(f.name))
                .map((s) => s.name)
                .join(" / ")
        }</p></div>`;
      },
    ).join("")}</div>`,
  );
}
$("journal").onclick = journal;
function settings() {
  open(
    "Make yourself at home",
    `<div class="list-row"><span>Graphics<small>${world?.low ? "Lightweight mode" : "Reflective water"} · switching reloads safely</small></span><select id="quality"><option value="low" ${world?.low ? "selected" : ""}>Lightweight</option><option value="high" ${!world?.low ? "selected" : ""}>High</option></select></div><div class="list-row"><span>Time of day</span><input id="hour" aria-label="Time of day" type="range" min="0" max="23" value="${save.hour}"></div><div class="list-row"><span>Weather</span><select id="weather">${["clear", "mist", "rain", "storm"].map((w) => `<option ${save.weather === w ? "selected" : ""}>${w}</option>`).join("")}</select></div><div class="list-row"><span>Season</span><select id="season">${["Spring", "Summer", "Autumn", "Winter"].map((w) => `<option ${save.season === w ? "selected" : ""}>${w}</option>`).join("")}</select></div><div class="list-row"><span>Master volume</span><input id="volume" aria-label="Audio volume" type="range" min="0" max="1" step=".05" value="${save.volume}"></div>${[
      ["ambienceVolume", "Water, wind & birds"],
      ["sfxVolume", "Fishing effects"],
      ["uiVolume", "Menu sounds"],
    ]
      .map(
        ([key, label]) =>
          `<div class="list-row sound-sliders"><span>${label}</span><input id="${key}" aria-label="${label}" type="range" min="0" max="1" step=".05" value="${save[key]}"></div>`,
      )
      .join(
        "",
      )}<p class="audio-note">${audio.failed ? "Audio unavailable in this browser. Gameplay remains available." : "Sounds start after a tap. No audio downloads required."}</p><button id="sound-test">Test fishing sounds</button><div class="list-row"><span>Assisted reeling<small>Automatically manages tension once hooked.</small></span><input id="assist" aria-label="Assisted reeling" type="checkbox" ${save.autoReel ? "checked" : ""}></div><div class="list-row"><span>Motion aiming<small>Requires HTTPS and device permission.</small></span><button id="gyro">${gyro ? "Disable" : "Enable"}</button></div><div class="list-row"><span>Photo horizon<small>Use your own landscape photograph.</small></span><label><input id="photo" type="file" accept="image/*" style="max-width:170px"></label></div><br><button id="journal-settings">Open field journal</button><p style="font-size:11px;color:#aebfae">Hold Space or the cast button, then release. When the bobber dips, tap to hook. Hold to reel and release during a run. Drag the lake to look around. Progress saves on this device.</p>`,
  );
  $("quality").onchange = (e) => {
    persist();
    location.href = "?quality=" + e.target.value;
  };
  $("sound-test").onclick = async () => {
    await audio.start();
    audio.play("cast");
    audio.splash(0.5);
  };
  for (const k of ["ambienceVolume", "sfxVolume", "uiVolume"])
    $(k).oninput = (e) => {
      save[k] = +e.target.value;
      audio.setMix(save);
      persist();
    };
  for (const k of ["hour", "volume"])
    $(k).oninput = (e) => {
      save[k] = +e.target.value;
      if (k === "volume") audio.setVolume(muted ? 0 : save.volume);
      persist();
    };
  for (const k of ["weather", "season"])
    $(k).onchange = (e) => {
      save[k] = e.target.value;
      persist();
    };
  $("assist").onchange = (e) => {
    save.autoReel = e.target.checked;
    persist();
  };
  $("gyro").onclick = async () => {
    try {
      if (gyro) {
        gyro = false;
        settings();
        return;
      }
      if (!window.DeviceOrientationEvent)
        throw Error("Motion aiming is unavailable on this device.");
      if (
        DeviceOrientationEvent.requestPermission &&
        (await DeviceOrientationEvent.requestPermission()) !== "granted"
      )
        throw Error("Motion permission was declined.");
      gyro = true;
      settings();
    } catch (e) {
      toast(e.message);
    }
  };
  $("photo").onchange = async (e) => {
    if (!e.target.files[0]) return;
    try {
      await world.setPhoto(e.target.files[0]);
      $("panel").close();
      toast("Your photo is now part of the horizon.");
    } catch (e) {
      toast(e.message);
    }
  };
  $("journal-settings").onclick = journal;
}
$("settings").onclick = settings;
addEventListener("deviceorientation", (e) => {
  if (gyro && Number.isFinite(e.gamma))
    world.yaw = Math.max(-0.65, Math.min(0.65, e.gamma / 70));
});
function ui() {
  const s = game.state,
    spot = SPOTS.find((p) => p.id === save.spot);
  $("place").textContent = spot.name;
  $("conditions").textContent =
    `${save.hour}:00 · ${save.season} · ${save.weather === "clear" ? "Still water" : save.weather}`;
  $("credits").textContent = Math.round(save.credits) + " C";
  $("level").textContent =
    `LV. ${1 + Math.floor(save.xp / 250)} · ${save.total < 10 ? "WEEKEND ANGLER" : "WILDWATER REGULAR"}`;
  $("bag-count").textContent = save.bag.length;
  $("rig-name").textContent = RODS[save.rod];
  $("rig-desc").textContent =
    `${LURES[save.lure]} · ${4 + save.line * 4} lb line`;
  $("health").style.width = save.health + "%";
  $("catch-total").textContent = save.total + " fish";
  $("record").textContent = save.best
    ? `Personal best · ${save.best.toFixed(2)} kg`
    : "The next cast could be the one.";
  $("charge").style.width = game.power * 100 + "%";
  $("fight").hidden = s !== "fight";
  $("cancel").hidden = !["waiting", "bite", "fight"].includes(s);
  $("action").disabled = ["waiting", "casting"].includes(s);
  const labels = {
    idle: ["CAST LINE", "HOLD"],
    charging: ["RELEASE TO CAST", Math.round(game.power * 100) + "% POWER"],
    casting: ["CASTING…", ""],
    waiting: ["WAITING FOR A BITE", "WATCH THE BOBBER"],
    bite: ["BITE! SET THE HOOK", "TAP NOW"],
    fight: [game.reeling ? "REELING" : "REEL IN", "HOLD · RELEASE TO EASE"],
  };
  const label = labels[s][0] + `<span>${labels[s][1]}</span>`;
  if ($("action").innerHTML !== label) $("action").innerHTML = label;
  $("action").dataset.state = s;
  $("fight").dataset.danger = game.tension > 0.8;
  document
    .querySelectorAll("#step-guide span")
    .forEach((el, i) =>
      el.classList.toggle(
        "active",
        i ===
          (["idle", "charging", "casting"].includes(s)
            ? 0
            : ["waiting", "bite"].includes(s)
              ? 1
              : 2),
      ),
    );
  $("instruction").textContent = {
    idle: "Hold to charge. Release to cast.",
    charging: "A little farther. A little more possibility.",
    casting: "Right where it belongs.",
    waiting: "Let the water do its thing.",
    bite: "The bobber is dipping. Strike!",
    fight: game.surge
      ? "The fish is running — ease the line."
      : "Steady pressure. Bring it home.",
  }[s];
  if (s === "fight") {
    $("fish-name").textContent =
      game.fish.rarity === "Legendary" ? "Something enormous…" : game.fish.name;
    $("distance").textContent =
      Math.max(0, game.distance * (1 - game.progress)).toFixed(1) + " m";
    $("tension").style.width = game.tension * 100 + "%";
    $("tension").style.background = game.tension > 0.75 ? "#e97753" : "#e7bb75";
    $("tension-label").textContent = Math.round(game.tension * 100) + "%";
    $("progress").style.width = game.progress * 100 + "%";
  }
  if (performance.now() > toastUntil) $("toast").textContent = "";
}
let last = performance.now(),
  frame = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.5, (now - last) / 1000);
  last = now;
  if (started && !$("panel").open && !document.hidden) {
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(0.05, remaining);
      game.tick(step);
      remaining -= step;
    }
  }
  for (const e of game.events.splice(0)) {
    if (e.type === "cast") audio.play("cast");
    if (e.type === "splash") audio.splash();
    if (e.type === "bite") {
      audio.play("bite");
      toast("Bite! Tap to set the hook.");
      navigator.vibrate?.(80);
    }
    if (e.type === "hook") audio.play("hook");
    if (e.type === "catch") {
      audio.play("catch");
      persist();
      open(
        "A story for the journal",
        `<div class="catch-card"><span class="eyebrow">${e.fish.rarity.toUpperCase()} CATCH</span><h3>${e.fish.name}</h3><strong>${e.fish.weight.toFixed(2)} <small>kg</small></strong><p>${e.fish.value} C · Added to your creel</p><button id="another">One more cast ↗</button></div>`,
      );
      $("another").onclick = () => $("panel").close();
    }
    if (["snap", "miss", "escaped"].includes(e.type)) {
      audio.play(e.type);
      toast(
        {
          snap: "The line gave way. Ease off during the next run.",
          miss: "Missed the bite. There is always another cast.",
          escaped: "Too much slack. The fish slipped away.",
        }[e.type],
      );
      persist();
    }
  }
  if (ready && !renderFailed && !document.hidden) {
    try {
      world.update(now / 1000, dt, game, save);
    } catch (e) {
      loadingError("Graphics were interrupted. Try lightweight mode.");
      console.warn(e.message);
    }
  }
  if (started) audio.update(game, save, $("panel").open);
  if (++frame % 3 === 0) ui();
  if (frame % 600 === 0) persist();
}
ui();
initialize();
requestAnimationFrame(loop);
