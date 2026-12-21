// Flight model and sortie state: throttle, lift, stall, wind, fuel, damage,
// ring threading, the parcel drop and the landing judgement.
import { PLANE, WORLD, clamp, wrapAngle, distance2d } from "./config.js";
import { terrainHeight, runwayTouchdown } from "./world.js";

export function newSortie(mission) {
  return {
    mission, mode: "menu", time: 0, score: 0, combo: 1, comboTimer: 0,
    ringIndex: 0, ringsHit: 0, parcelDropped: false, parcel: null,
    dropScore: 0, landed: false, landingGrade: "", message: "",
    messageTimer: 0, shake: 0, flash: 0, best: 0,
    plane: {
      x: 0, z: 260, y: 430, heading: 0, pitch: 0, roll: 0,
      speed: 132, throttle: PLANE.cruiseThrottle, vertical: 0,
      fuel: mission.fuel, damage: 0, gear: false, flaps: false,
      lights: mission.sky === "night" || mission.sky === "fog",
      stalled: false, onGround: false,
    },
  };
}

export function say(state, text, seconds = 2.6) {
  state.message = text;
  state.messageTimer = seconds;
}

export function updateFlight(state, input, dt) {
  const p = state.plane;
  const mission = state.mission;
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 1; }
  state.shake = Math.max(0, state.shake - dt * 2.4);
  state.flash = Math.max(0, state.flash - dt * 2);

  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  if (input.mouseSteer) {
    p.roll = clamp(p.roll + (input.mouseX * 0.95 - p.roll) * dt * 3.2, -1, 1);
    p.pitch = clamp(p.pitch + (-input.mouseY * 0.72 - p.pitch) * dt * 2.6, -1, 1);
  } else {
    const rollTarget = (input.rollRight ? 0.92 : 0) + (input.rollLeft ? -0.92 : 0);
    const pitchTarget = (input.pitchUp ? 0.78 : 0) + (input.pitchDown ? -0.78 : 0);
    p.roll += (rollTarget - p.roll) * Math.min(1, dt * 4.2);
    p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 3.4);
  }
  const rudder = (input.rudderRight ? 0.34 : 0) + (input.rudderLeft ? -0.34 : 0);
  const speedFactor = clamp(p.speed / 130, 0.45, 1.25);
  p.heading = wrapAngle(p.heading + (p.roll * PLANE.turnRate * speedFactor + rudder) * dt);

  const drag = 0.27 + (p.gear ? 0.08 : 0) + (p.flaps ? 0.11 : 0) + Math.abs(p.roll) * 0.05;
  const thrust = p.throttle * 92 * (p.fuel > 0 ? 1 : 0);
  const gravityAlongPath = -p.pitch * 34;
  p.speed = clamp(p.speed + (thrust - drag * p.speed + gravityAlongPath) * dt,
    0, PLANE.maxSpeed + 30);
  p.stalled = p.speed < PLANE.stallSpeed && !p.onGround;
  const lift = clamp((p.speed - 34) / 96, 0, 1.25) * (p.flaps ? 1.18 : 1);
  const windLift = Math.sin(state.time * 0.9 + p.x * 0.001) * mission.wind * 0.16;
  p.vertical = p.pitch * PLANE.climbRate * lift + (lift - 0.72) * 26 + windLift;
  if (p.stalled) p.vertical -= 42;
  p.y += p.vertical * dt;
  p.y = Math.min(p.y, WORLD.ceiling);
  const windX = mission.wind * 0.85;
  p.x += (Math.sin(p.heading) * p.speed * 1.18 + windX) * dt;
  p.z += (-Math.cos(p.heading) * p.speed * 1.18) * dt;
  p.x = clamp(p.x, -WORLD.size / 2, WORLD.size / 2);
  p.z = clamp(p.z, -WORLD.size - 900, 1500);
  if (p.fuel > 0) p.fuel = Math.max(0, p.fuel - PLANE.fuelBurn * (0.25 + p.throttle) * dt);
  if (p.fuel <= 0 && p.throttle > 0) say(state, "TANKS DRY — glide for a strip!", 3.2);

  checkRings(state);
  updateParcel(state, dt);
  checkGround(state, dt, input);
  return state;
}

function checkRings(state) {
  const p = state.plane;
  const ring = state.mission.rings[state.ringIndex];
  if (!ring) return;
  const flat = distance2d(p.x, p.z, ring[0], ring[1]);
  const heightGap = Math.abs(p.y - ring[2]);
  if (flat < 150 && heightGap < 118) {
    const centred = 1 - Math.min(1, (flat / 150 + heightGap / 118) / 2);
    const points = Math.round((300 + centred * 500) * state.combo);
    state.score += points;
    state.ringsHit += 1;
    state.ringIndex += 1;
    state.combo = Math.min(5, state.combo + 1);
    state.comboTimer = 14;
    state.flash = 1;
    say(state, "RING " + state.ringsHit + "/" + state.mission.rings.length +
      "  +" + points + "  · combo ×" + state.combo, 2.8);
  }
}

export function dropParcel(state) {
  const p = state.plane;
  if (state.parcelDropped || state.ringIndex < state.mission.rings.length) {
    if (!state.parcelDropped) say(state, "Thread every ring before the drop.", 2.2);
    return false;
  }
  state.parcelDropped = true;
  state.parcel = {
    x: p.x, z: p.z, y: p.y - 14,
    vx: Math.sin(p.heading) * p.speed * 0.72,
    vz: -Math.cos(p.heading) * p.speed * 0.72, vy: 0, landed: false,
  };
  say(state, "Parcel away — watch the raft target!", 2.6);
  return true;
}

function updateParcel(state, dt) {
  const parcel = state.parcel;
  if (!parcel || parcel.landed) return;
  parcel.vy -= 58 * dt;
  parcel.vx *= (1 - dt * 0.55);
  parcel.vz *= (1 - dt * 0.55);
  parcel.x += parcel.vx * dt;
  parcel.z += parcel.vz * dt;
  parcel.y += parcel.vy * dt;
  const ground = Math.max(0, terrainHeight(parcel.x, parcel.z));
  if (parcel.y <= ground + 4) {
    parcel.y = ground + 4;
    parcel.landed = true;
    const miss = distance2d(parcel.x, parcel.z, state.mission.drop[0], state.mission.drop[1]);
    state.dropScore = miss < 90 ? 1500 : miss < 220 ? 900 : miss < 450 ? 400 : 80;
    state.score += state.dropScore;
    say(state, miss < 220
      ? "Parcel on the raft! +" + state.dropScore + " — now land at the strip."
      : "Parcel down " + Math.round(miss) + " m from the raft. +" + state.dropScore +
        " — land at the strip.", 3.6);
  }
}

function checkGround(state, dt, input = {}) {
  const p = state.plane;
  const ground = Math.max(0, terrainHeight(p.x, p.z));
  const clearance = p.y - ground;
  if (clearance > 16) { p.onGround = false; return; }
  const destination = state.world.destination;
  const touch = runwayTouchdown(destination, p);
  const home = runwayTouchdown(state.world.runways[0], p);
  const onRunway = touch.onStrip || home.onStrip;
  const gentle = p.vertical > -17;
  const slowEnough = p.speed < (p.flaps ? 118 : 104);
  const rolling = p.onGround && onRunway && p.gear;
  if (rolling || (onRunway && p.gear && gentle && slowEnough && (touch.aligned || home.aligned))) {
    p.y = ground + 12;
    p.onGround = true;
    p.vertical = 0;
    const braking = input.brake ? 120 : p.throttle < 0.2 ? 64 : 30;
    p.speed = Math.max(0, p.speed - dt * braking);
    p.pitch *= 0.8; p.roll *= 0.8;
    if (!state.landed && p.speed < 26) finishLanding(state, touch.onStrip);
    return;
  }
  if (clearance <= 10) {
    const why = !onRunway ? "You put her down off the strip."
      : !p.gear ? "Belly landing — the gear was still up!"
      : !gentle ? "Too steep: the undercarriage folded."
      : !slowEnough ? "Too fast for the strip — she ran out of runway."
      : "Crossed up with the runway heading.";
    crash(state, why);
  }
}

function finishLanding(state, atDestination) {
  state.landed = true;
  const p = state.plane;
  const done = state.ringIndex >= state.mission.rings.length && state.parcelDropped;
  const timeBonus = Math.max(0, Math.round((state.mission.par - state.time) * 12));
  const fuelBonus = Math.round(p.fuel * 9);
  const hullBonus = Math.round((100 - p.damage) * 6);
  if (atDestination && done) {
    state.score += 1200 + timeBonus + fuelBonus + hullBonus;
    state.landingGrade = state.score > 6500 ? "Postmaster's landing — silk and stamps."
      : state.score > 4500 ? "A tidy arrival, mail intact."
      : "Down safe. The postmaster raises one eyebrow.";
    state.mode = "complete";
  } else {
    state.landingGrade = atDestination
      ? "Landed, but the mail run was unfinished."
      : "Safe at Kala Bay — the mail still wants delivering.";
    state.mode = "complete";
  }
  say(state, state.landingGrade, 5);
}

export function crash(state, why) {
  if (state.mode === "crashed") return;
  state.mode = "crashed";
  state.plane.damage = 100;
  state.shake = 1.6;
  state.landingGrade = why;
  say(state, why, 5);
}

export function objectiveText(state) {
  const ring = state.mission.rings[state.ringIndex];
  if (ring) return "Ring " + (state.ringIndex + 1) + " of " + state.mission.rings.length;
  if (!state.parcelDropped) return "Drop the parcel on the raft (X)";
  if (!state.parcel?.landed) return "Parcel falling…";
  return "Land at " + state.world.destination.name + " — gear G, flaps F";
}
export function objectivePoint(state) {
  const ring = state.mission.rings[state.ringIndex];
  if (ring) return { x: ring[0], z: ring[1], y: ring[2], label: "RING" };
  if (!state.parcelDropped) return { x: state.mission.drop[0], z: state.mission.drop[1], y: 30, label: "DROP" };
  const d = state.world.destination;
  return { x: d.x, z: d.z, y: 40, label: "STRIP" };
}
