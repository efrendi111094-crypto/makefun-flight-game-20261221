// Sundara Sky Mail — entry point. Wires input, flight, rendering, HUD and
// sound together; handles menu / flying / pause / complete / crashed modes
// and the deterministic ?shot= poses used for the entry screenshots.
import { missionById } from "./missions.js";
import { buildWorld } from "./world.js";
import { newSortie, updateFlight, dropParcel, say } from "./flight.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { drawScene } from "./render.js";
import { drawHud, drawMenu, drawPause, drawEndCard } from "./hud.js";
import { clamp } from "./config.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const audio = createAudio();
const ui = { best: loadBest(), muted: false, mouseLatched: false };
let camera = "chase";
let lastRings = 0;
let lastMode = "menu";
let warningClock = 0;
let state = startMission(1, "menu");
const shot = new URLSearchParams(location.search).get("shot");
if (shot) {
  document.getElementById("hint").style.display = "none";
  poseForShot(shot);
}

function loadBest() {
  try { return Number(localStorage.getItem("sundara-sky-mail-best")) || 0; }
  catch { return 0; }
}
function saveBest() {
  if (state.score <= ui.best) return;
  ui.best = state.score;
  try { localStorage.setItem("sundara-sky-mail-best", String(ui.best)); } catch { /* private mode */ }
}

function startMission(id, mode = "flying") {
  const mission = missionById(id);
  const fresh = newSortie(mission);
  fresh.world = buildWorld(mission);
  fresh.mode = mode;
  lastRings = 0;
  lastMode = mode;
  return fresh;
}

function beginFlight() {
  audio.unlock();
  audio.click();
  if (state.mode === "menu") {
    state.mode = "flying";
    say(state, state.mission.brief, 4.2);
  } else if (state.mode === "paused") {
    state.mode = "flying";
  } else if (state.mode === "complete" || state.mode === "crashed") {
    state = startMission(state.mission.id, "flying");
    say(state, state.mission.brief, 4.2);
  }
}

const input = createInput(canvas, {
  onKey(code) {
    audio.unlock();
    if (code.startsWith("Digit")) {
      const id = Number(code.slice(5));
      if (id >= 1 && id <= 6) {
        const wasMenu = state.mode === "menu";
        state = startMission(id, wasMenu ? "menu" : "flying");
        audio.click();
        if (!wasMenu) say(state, state.mission.brief, 4.2);
      }
      return;
    }
    switch (code) {
      case "Enter": case "Space": beginFlight(); break;
      case "KeyP":
        if (state.mode === "flying") state.mode = "paused";
        else if (state.mode === "paused") state.mode = "flying";
        break;
      case "Escape":
        state = startMission(state.mission.id, "menu");
        break;
      case "KeyR":
        state = startMission(state.mission.id, "flying");
        say(state, state.mission.brief, 4.2);
        break;
      case "KeyG":
        if (state.mode === "flying") {
          state.plane.gear = !state.plane.gear;
          say(state, state.plane.gear ? "Gear down — three greens." : "Gear up — clean and quick.", 1.8);
          audio.click();
        }
        break;
      case "KeyF":
        if (state.mode === "flying") {
          state.plane.flaps = !state.plane.flaps;
          say(state, state.plane.flaps ? "Flaps set — slower, floatier." : "Flaps up.", 1.8);
          audio.click();
        }
        break;
      case "KeyL":
        state.plane.lights = !state.plane.lights;
        audio.click();
        break;
      case "KeyC":
        camera = camera === "chase" ? "cockpit" : "chase";
        say(state, camera === "cockpit" ? "Cockpit view — mind the dials." : "Chase view.", 1.8);
        audio.click();
        break;
      case "KeyX":
        if (state.mode === "flying" && dropParcel(state)) audio.drop();
        break;
      case "KeyM":
        ui.muted = audio.toggleMute();
        break;
      case "KeyT":
        ui.mouseLatched = input.toggleMouseLatch();
        say(state, ui.mouseLatched ? "Mouse steering latched (T releases)." : "Mouse steering released.", 1.8);
        break;
      default: break;
    }
  },
  onPointer(event) {
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 1280;
    const y = (event.clientY - rect.top) / rect.height * 720;
    if (state.mode === "menu") {
      for (let i = 0; i < 6; i++) {
        const cardX = 92 + (i % 3) * 376;
        const cardY = 172 + Math.floor(i / 3) * 158;
        if (x >= cardX && x <= cardX + 352 && y >= cardY && y <= cardY + 140) {
          if (state.mission.id === i + 1) beginFlight();
          else { state = startMission(i + 1, "menu"); audio.click(); }
          return;
        }
      }
      beginFlight();
    } else if (state.mode === "complete" || state.mode === "crashed" || state.mode === "paused") {
      beginFlight();
    }
  },
  onWheel(direction) {
    if (state.mode === "flying") {
      state.plane.throttle = clamp(state.plane.throttle + direction * 0.06, 0, 1);
    }
  },
});

function poseForShot(name) {
  // Real gameplay states, posed mid-sortie so each screenshot is a true
  // render of the game: sunset rings, night harbour, cockpit final, dawn peak.
  if (name === "cover") {
    state = startMission(1, "flying");
    Object.assign(state.plane, { x: -270, z: -380, y: 450, heading: 0.22, speed: 151, throttle: 0.70, roll: 0.18 });
    state.score = 0; state.time = 24;
    say(state, "Thread the golden rings — parcel and landing to follow!", 99);
  } else if (name === "night") {
    state = startMission(2, "flying");
    Object.assign(state.plane, { x: -960, z: -2220, y: 555, heading: 0.20, speed: 143, throttle: 0.64, roll: -0.14, lights: true });
    state.ringIndex = 2; state.ringsHit = 2; state.score = 2480; state.combo = 3; state.time = 71;
    say(state, "Harbour Lights — follow the lit rings over Port Sinta.", 99);
  } else if (name === "landing") {
    state = startMission(1, "flying");
    camera = "cockpit";
    Object.assign(state.plane, {
      x: -1250, z: -6050, y: 235, heading: 0.01, speed: 97, throttle: 0.36,
      gear: true, flaps: true, lights: true, pitch: -0.12,
    });
    state.ringIndex = state.mission.rings.length;
    state.ringsHit = state.mission.rings.length;
    state.parcelDropped = true; state.dropScore = 1500;
    state.parcel = { x: state.mission.drop[0], z: state.mission.drop[1], y: 4, landed: true };
    state.score = 6840; state.combo = 4; state.time = 138;
    say(state, "Final approach — gear down, flaps set, centreline yours.", 99);
  } else if (name === "dawn") {
    state = startMission(4, "flying");
    Object.assign(state.plane, { x: -1360, z: -3100, y: 1110, heading: 0.40, speed: 168, throttle: 0.82, roll: 0.30 });
    state.ringIndex = 3; state.ringsHit = 3; state.score = 3960; state.combo = 4; state.time = 96;
    say(state, "Dawn Volcano Circuit — climb through ring 4 over Cinder Peak.", 99);
  } else if (name === "menu") {
    state = startMission(1, "menu");
    Object.assign(state.plane, { x: -210, z: -620, y: 445, heading: 0.20, speed: 151, throttle: 0.70 });
  }
  lastRings = state.ringsHit;
  lastMode = state.mode;
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (state.mode === "flying" && !shot) {
    updateFlight(state, input, dt);
    if (state.ringsHit > lastRings) { audio.ring(state.combo); lastRings = state.ringsHit; }
    if (state.mode !== lastMode) {
      if (state.mode === "complete") { audio.thump(); audio.fanfare(); saveBest(); }
      if (state.mode === "crashed") { audio.crash(); saveBest(); }
      lastMode = state.mode;
    }
    warningClock -= dt;
    if ((state.plane.stalled || state.plane.fuel <= 0) && warningClock <= 0) {
      audio.warning();
      warningClock = 1.15;
    }
  } else {
    state.time += dt * 0.35; // gentle idle motion behind menus and in shot poses
    if (state.messageTimer > 0 && !shot) state.messageTimer -= dt;
  }
  audio.engine(state.plane.throttle, state.plane.speed, state.mode === "flying" && !shot);
  drawScene(ctx, state, camera);
  if (state.mode !== "menu") drawHud(ctx, state, camera, ui);
  if (state.mode === "menu") drawMenu(ctx, state, ui);
  else if (state.mode === "paused") drawPause(ctx, state);
  else if (state.mode === "complete" || state.mode === "crashed") drawEndCard(ctx, state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
