// Chase and cockpit rendering: a projected archipelago (sea, islands,
// harbour city, volcano, river, runways, rings) with the mail plane in frame.
import { VIEW, clamp, wrapAngle } from "./config.js";
import { ISLANDS, terrainHeight } from "./world.js";

const SKIES = {
  sunset: { top: "#2e3a7d", mid: "#c65d8f", low: "#ffb35c", sea: "#1d5f7a", seaLow: "#123c5c", sun: "#ffd98a", sunY: 0.52, land: 1 },
  dawn: { top: "#33507e", mid: "#e8907c", low: "#ffd9a0", sea: "#256a86", seaLow: "#16455e", sun: "#fff0bc", sunY: 0.46, land: 1 },
  night: { top: "#060d26", mid: "#12244d", low: "#274a73", sea: "#0c2c47", seaLow: "#061c30", sun: "#f4f0dc", sunY: 0.24, land: 0.55 },
  storm: { top: "#33404f", mid: "#5d6d78", low: "#9aa78f", sea: "#2c5a66", seaLow: "#1a3d47", sun: "#e8e4c8", sunY: 0.34, land: 0.8 },
  fog: { top: "#7d94a6", mid: "#b9c8c4", low: "#e6e3cd", sea: "#5d8894", seaLow: "#3d6470", sun: "#fff6d8", sunY: 0.4, land: 0.62 },
};

export function projector(state) {
  const p = state.plane;
  const fx = Math.sin(p.heading), fz = -Math.cos(p.heading);
  const rx = Math.cos(p.heading), rz = Math.sin(p.heading);
  const horizon = VIEW.horizon + p.pitch * 86;
  return (x, z, y = 0) => {
    const dx = x - p.x, dz = z - p.z;
    const ahead = dx * fx + dz * fz;
    const side = dx * rx + dz * rz;
    const safe = Math.max(ahead, 55);
    const scale = VIEW.focal / safe;
    return {
      x: VIEW.width / 2 + side * scale,
      y: horizon - (y - p.y) * scale,
      ahead, side, scale,
      visible: ahead > 40 && ahead < 12500,
    };
  };
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * factor), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * factor), 0, 255);
  const b = clamp(Math.round((n & 255) * factor), 0, 255);
  return "rgb(" + r + "," + g + "," + b + ")";
}

export function drawScene(ctx, state, camera) {
  const p = state.plane;
  const sky = SKIES[state.mission.sky] || SKIES.sunset;
  const horizon = VIEW.horizon + p.pitch * 86;
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake * 14 : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake * 10 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, state, sky, horizon);
  ctx.save();
  ctx.translate(VIEW.width / 2, horizon);
  ctx.rotate(-p.roll * 0.34);
  ctx.translate(-VIEW.width / 2, -horizon);
  drawSea(ctx, state, sky, horizon);
  const project = projector(state);
  drawWorldObjects(ctx, state, project, sky);
  ctx.restore();
  drawWeather(ctx, state);
  if (camera === "cockpit") drawCockpit(ctx, state);
  else drawPlaneChase(ctx, state);
  ctx.restore();
  if (state.flash > 0) {
    ctx.fillStyle = "rgba(255,214,110," + (state.flash * 0.16) + ")";
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawSky(ctx, state, sky, horizon) {
  const grad = ctx.createLinearGradient(0, 0, 0, horizon + 90);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(-760, -30, VIEW.width + 1520, horizon + 120);
  const p = state.plane;
  if (state.mission.sky === "night") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 150; i++) {
      const x = (i * 173 + 41) % VIEW.width;
      const y = (i * 97 + 13) % Math.max(60, horizon - 70);
      ctx.globalAlpha = 0.35 + ((i * 37) % 10) / 16;
      ctx.fillRect(x, y, i % 9 === 0 ? 2.4 : 1.4, i % 9 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
  }
  // Sun (or moon) sits over the western sea; it slides as you turn.
  const sunAzimuth = -1.15;
  const diff = wrapAngle(sunAzimuth - p.heading);
  const sunX = VIEW.width / 2 + Math.tan(clamp(diff, -1.2, 1.2)) * 560;
  const sunY = horizon - 150 * (1 - sky.sunY) - 40 + p.pitch * 60;
  if (Math.abs(diff) < 1.25) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    glow.addColorStop(0, sky.sun);
    glow.addColorStop(0.18, sky.sun + "cc");
    glow.addColorStop(1, "rgba(255,180,90,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sunX, sunY, 190, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sky.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, state.mission.sky === "night" ? 27 : 40, 0, Math.PI * 2); ctx.fill();
    if (state.mission.sky === "night") {
      ctx.fillStyle = sky.mid;
      ctx.beginPath(); ctx.arc(sunX + 13, sunY - 7, 23, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Two silhouette headland layers for depth, drifting with heading.
  for (const layer of [{ y: 6, amp: 44, colour: "rgba(38,52,86,0.55)", k: 0.011, off: 0 },
                       { y: 16, amp: 30, colour: "rgba(26,44,66,0.75)", k: 0.017, off: 2.4 }]) {
    ctx.fillStyle = layer.colour;
    ctx.beginPath();
    ctx.moveTo(-30, horizon + layer.y + 4);
    for (let x = -30; x <= VIEW.width + 30; x += 42) {
      const wave = Math.sin(x * layer.k + p.heading * 3.1 + layer.off) * layer.amp
        + Math.sin(x * layer.k * 2.7 + layer.off) * layer.amp * 0.4;
      ctx.lineTo(x, horizon + layer.y - Math.max(0, wave));
    }
    ctx.lineTo(VIEW.width + 30, horizon + layer.y + 4);
    ctx.closePath(); ctx.fill();
  }
}

function drawSea(ctx, state, sky, horizon) {
  const grad = ctx.createLinearGradient(0, horizon, 0, VIEW.height);
  grad.addColorStop(0, sky.low);
  grad.addColorStop(0.16, sky.sea);
  grad.addColorStop(1, sky.seaLow);
  ctx.fillStyle = grad;
  ctx.fillRect(-760, horizon, VIEW.width + 1520, VIEW.height - horizon + 560);
  // Sun glitter path and moving wave flecks, denser near the plane.
  const p = state.plane;
  ctx.strokeStyle = "rgba(255,255,255,0.20)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 46; i++) {
    const row = i / 46;
    const y = horizon + 14 + row * row * (VIEW.height - horizon - 8);
    const spread = 60 + row * 620;
    const wobble = Math.sin(state.time * 1.7 + i * 2.39 + p.z * 0.002) * spread * 0.32;
    const x = VIEW.width / 2 + wobble + Math.sin(i * 12.9898) * spread * 0.4;
    const len = 14 + row * 90;
    ctx.globalAlpha = 0.10 + row * 0.24;
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function polygon(ctx, points, fill) {
  if (points.length < 3) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fill();
}

function drawWorldObjects(ctx, state, project, sky) {
  const items = [];
  const add = (ahead, draw) => { if (ahead > 30 && ahead < 12500) items.push({ ahead, draw }); };
  const fog = state.mission.weather === "fog" ? 0.55 : 1;
  const alphaFor = (ahead) => clamp(1.15 - ahead / (9500 * fog), 0.12, 1);

  for (const island of ISLANDS) {
    const centre = project(island.x, island.z, 0);
    add(centre.ahead, () => {
      ctx.globalAlpha = alphaFor(centre.ahead);
      for (const [shrink, colour] of [[1, "#e8cf8e"], [0.93, shade(island.tint, 0.72 * sky.land + 0.28)],
                                      [0.72, shade(island.tint, sky.land)], [0.46, shade(island.tint, 1.12 * sky.land)]]) {
        const points = [];
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * Math.PI * 2;
          const x = island.x + Math.cos(a) * island.rx * shrink;
          const z = island.z + Math.sin(a) * island.rz * shrink;
          points.push(project(x, z, Math.max(2, terrainHeight(x, z) * 0.92)));
        }
        polygon(ctx, points, colour);
      }
      // Rice-terrace contours on the two farming islands.
      if (island.name === "Port Sinta" || island.name === "Far Meridian") {
        ctx.strokeStyle = "rgba(190,230,150,0.5)";
        ctx.lineWidth = Math.max(1, centre.scale * 7);
        for (const shrink of [0.8, 0.64, 0.5]) {
          ctx.beginPath();
          for (let i = 0; i <= 26; i++) {
            const a = (i / 26) * Math.PI * 2;
            const x = island.x + Math.cos(a) * island.rx * shrink;
            const z = island.z + Math.sin(a) * island.rz * shrink;
            const pt = project(x, z, terrainHeight(x, z) + 3);
            if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    });
  }
  // River ribbon down the volcano island to the sea.
  const riverMid = project(700, -6500, 0);
  add(riverMid.ahead, () => {
    ctx.strokeStyle = "rgba(110,205,235,0.85)";
    ctx.lineCap = "round";
    for (let i = 0; i < state.world.river.length - 1; i++) {
      const a = state.world.river[i], b = state.world.river[i + 1];
      const pa = project(a[0], a[1], terrainHeight(a[0], a[1]) + 4);
      const pb = project(b[0], b[1], terrainHeight(b[0], b[1]) + 4);
      if (pa.ahead < 40 || pb.ahead < 40) continue;
      ctx.lineWidth = clamp(pa.scale * 46, 2, 30);
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }
  });
  for (const peak of state.world.peaks) {
    const base = project(peak.x, peak.z, 0);
    add(base.ahead, () => {
      const top = project(peak.x, peak.z, peak.height);
      const left = project(peak.x - peak.radius, peak.z, 0);
      const right = project(peak.x + peak.radius, peak.z, 0);
      ctx.globalAlpha = alphaFor(base.ahead);
      polygon(ctx, [left, top, right], shade("#5c6e57", sky.land));
      polygon(ctx, [top, right, { x: (top.x + right.x) / 2, y: (top.y + right.y) / 2 }], shade("#43543f", sky.land));
      if (peak.snow) {
        const capL = { x: top.x + (left.x - top.x) * 0.24, y: top.y + (left.y - top.y) * 0.24 };
        const capR = { x: top.x + (right.x - top.x) * 0.24, y: top.y + (right.y - top.y) * 0.24 };
        polygon(ctx, [capL, top, capR], state.mission.sky === "sunset" ? "#ffe3c2" : "#eef4f8");
      }
      ctx.globalAlpha = 1;
    });
  }
  for (const building of state.world.buildings) {
    const base = project(building.x, building.z, terrainHeight(building.x, building.z));
    add(base.ahead, () => {
      const w = Math.max(2, building.w * base.scale);
      const h = Math.max(2, building.h * base.scale);
      const tones = ["#c96f4a", "#e0a458", "#8fb6c9", "#d8c9a3", "#b8574d"];
      ctx.globalAlpha = alphaFor(base.ahead);
      ctx.fillStyle = shade(tones[Math.floor(building.tone * tones.length) % tones.length],
        0.45 + sky.land * 0.55);
      ctx.fillRect(base.x - w / 2, base.y - h, w, h);
      ctx.fillStyle = "rgba(40,30,40,0.55)";
      ctx.beginPath();
      ctx.moveTo(base.x - w / 2, base.y - h);
      ctx.lineTo(base.x - w / 2 + w * 0.24, base.y - h - h * 0.07);
      ctx.lineTo(base.x + w / 2 + w * 0.24, base.y - h - h * 0.07);
      ctx.lineTo(base.x + w / 2, base.y - h);
      ctx.closePath(); ctx.fill();
      if (w > 9) {
        const cols = Math.max(1, Math.floor(w / 11));
        const rows = Math.max(1, Math.floor(h / 15));
        for (let cx = 0; cx < cols; cx++) for (let cy = 0; cy < rows; cy++) {
          const lit = ((cx * 7 + cy * 13 + Math.floor(building.tone * 40)) % 10) / 10 < building.lit;
          ctx.fillStyle = state.mission.sky === "night"
            ? (lit ? "#ffd76e" : "rgba(30,40,70,0.9)")
            : (lit ? "rgba(255,244,190,0.85)" : "rgba(35,55,80,0.75)");
          ctx.fillRect(base.x - w / 2 + 3 + cx * (w - 6) / cols,
            base.y - h + 4 + cy * (h - 8) / rows, Math.max(1.6, w / cols * 0.42), 3.2);
        }
      }
      ctx.globalAlpha = 1;
    });
  }
  for (const palm of state.world.palms) {
    const base = project(palm.x, palm.z, terrainHeight(palm.x, palm.z));
    if (base.ahead > 4200) continue;
    add(base.ahead, () => {
      const h = palm.size * base.scale;
      if (h < 3) return;
      ctx.strokeStyle = shade("#6d4c2f", sky.land);
      ctx.lineWidth = Math.max(1, base.scale * 4);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.quadraticCurveTo(base.x + palm.lean * h * 0.4, base.y - h * 0.6,
        base.x + palm.lean * h, base.y - h);
      ctx.stroke();
      ctx.strokeStyle = shade("#1f8a4c", sky.land);
      ctx.lineWidth = Math.max(1, base.scale * 3);
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * 0.92 + i * 0.36;
        ctx.beginPath();
        ctx.moveTo(base.x + palm.lean * h, base.y - h);
        ctx.quadraticCurveTo(
          base.x + palm.lean * h + Math.cos(a) * h * 0.42,
          base.y - h + Math.sin(a) * h * 0.42 - h * 0.12,
          base.x + palm.lean * h + Math.cos(a) * h * 0.72,
          base.y - h + Math.sin(a) * h * 0.55 + h * 0.16);
        ctx.stroke();
      }
    });
  }
  for (const boat of state.world.boats) {
    const at = project(boat.x, boat.z, 0);
    add(at.ahead, () => {
      const s = boat.size * at.scale;
      if (s < 3) return;
      ctx.fillStyle = "#7a3b2e";
      ctx.beginPath();
      ctx.moveTo(at.x - s, at.y); ctx.lineTo(at.x + s, at.y);
      ctx.lineTo(at.x + s * 0.62, at.y + s * 0.3); ctx.lineTo(at.x - s * 0.62, at.y + s * 0.3);
      ctx.closePath(); ctx.fill();
      if (boat.sail) {
        ctx.fillStyle = "rgba(255,248,225,0.95)";
        ctx.beginPath();
        ctx.moveTo(at.x, at.y - s * 1.7); ctx.lineTo(at.x, at.y - 2); ctx.lineTo(at.x + s * 0.85, at.y - 2);
        ctx.closePath(); ctx.fill();
      }
    });
  }
  for (const crane of state.world.cranes) {
    const base = project(crane.x, crane.z, 0);
    add(base.ahead, () => {
      const h = crane.height * base.scale;
      ctx.strokeStyle = "#e07b39";
      ctx.lineWidth = Math.max(1.4, base.scale * 7);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - h);
      ctx.lineTo(base.x + h * 0.85, base.y - h);
      ctx.moveTo(base.x, base.y - h); ctx.lineTo(base.x - h * 0.4, base.y - h * 0.82);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(base.x + h * 0.72, base.y - h); ctx.lineTo(base.x + h * 0.72, base.y - h * 0.55);
      ctx.stroke();
    });
  }
  for (const mill of state.world.windmills) {
    const base = project(mill.x, mill.z, terrainHeight(mill.x, mill.z));
    add(base.ahead, () => {
      const h = mill.height * base.scale;
      ctx.strokeStyle = "#e8e2d2";
      ctx.lineWidth = Math.max(1.6, base.scale * 6);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - h); ctx.stroke();
      ctx.lineWidth = Math.max(1.2, base.scale * 4);
      for (let i = 0; i < 3; i++) {
        const a = state.time * 1.9 + i * Math.PI * 2 / 3;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y - h);
        ctx.lineTo(base.x + Math.cos(a) * h * 0.42, base.y - h + Math.sin(a) * h * 0.42);
        ctx.stroke();
      }
    });
  }
  const light = state.world.lighthouse;
  const lightAt = project(light.x, light.z, terrainHeight(light.x, light.z));
  add(lightAt.ahead, () => {
    const h = light.height * lightAt.scale;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? "#d84f3d" : "#fff4dc";
      const w = Math.max(3, lightAt.scale * (44 - i * 6));
      ctx.fillRect(lightAt.x - w / 2, lightAt.y - h * (i + 1) / 4, w, h / 4 + 1);
    }
    const beam = 0.5 + 0.5 * Math.sin(state.time * 1.4);
    ctx.fillStyle = "rgba(255,240,170," + (0.25 + beam * 0.5) + ")";
    ctx.beginPath(); ctx.arc(lightAt.x, lightAt.y - h - 4, Math.max(3, lightAt.scale * 22), 0, Math.PI * 2); ctx.fill();
  });
  for (const runway of state.world.runways) {
    const centre = project(runway.x, runway.z, terrainHeight(runway.x, runway.z));
    add(centre.ahead, () => drawRunway(ctx, state, project, runway));
  }
  // Parcel raft target.
  const drop = project(state.mission.drop[0], state.mission.drop[1],
    Math.max(0, terrainHeight(state.mission.drop[0], state.mission.drop[1])));
  add(drop.ahead, () => {
    if (state.ringIndex < state.mission.rings.length && drop.ahead > 5200) return;
    const r = Math.max(5, 130 * drop.scale);
    ctx.strokeStyle = "#ffcf4d"; ctx.lineWidth = Math.max(2, drop.scale * 12);
    ctx.beginPath(); ctx.ellipse(drop.x, drop.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ff6b4a";
    ctx.beginPath(); ctx.ellipse(drop.x, drop.y, r * 0.55, r * 0.19, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#fff6df";
    ctx.beginPath(); ctx.arc(drop.x, drop.y, Math.max(2, r * 0.12), 0, Math.PI * 2); ctx.fill();
  });
  if (state.parcel && !state.parcel.landed) {
    const at = project(state.parcel.x, state.parcel.z, state.parcel.y);
    add(at.ahead, () => {
      const s = Math.max(4, 26 * at.scale);
      ctx.fillStyle = "#c98d4b";
      ctx.fillRect(at.x - s / 2, at.y - s / 2, s, s * 0.8);
      ctx.strokeStyle = "#fff6df"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(at.x - s * 0.9, at.y - s * 1.25);
      ctx.quadraticCurveTo(at.x, at.y - s * 1.75, at.x + s * 0.9, at.y - s * 1.25);
      ctx.stroke();
    });
  }
  // Rings: passed fade green, the next one burns gold with a beacon, later
  // ones wait in teal so the whole route reads at a glance.
  state.mission.rings.forEach((ring, index) => {
    const at = project(ring[0], ring[1], ring[2]);
    add(at.ahead, () => {
      const r = clamp(105 * at.scale, 4, 340);
      const isNext = index === state.ringIndex;
      const passed = index < state.ringIndex;
      ctx.globalAlpha = passed ? 0.35 : alphaFor(at.ahead);
      if (isNext) {
        const pulse = 1 + Math.sin(state.time * 4.2) * 0.045;
        ctx.strokeStyle = "rgba(255,190,60,0.35)";
        ctx.lineWidth = Math.max(6, r * 0.22);
        ctx.beginPath(); ctx.ellipse(at.x, at.y, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(255,220,120,0.5)";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(at.x, at.y + r); ctx.lineTo(at.x, at.y + r + 190 * at.scale + 30); ctx.stroke();
      }
      ctx.strokeStyle = passed ? "#53d769" : isNext ? "#ffc93d" : "#25d0c4";
      ctx.lineWidth = clamp(r * 0.13, 2.5, 17);
      ctx.beginPath(); ctx.ellipse(at.x, at.y, r, r * 0.94, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = clamp(r * 0.035, 1, 4);
      ctx.beginPath(); ctx.ellipse(at.x, at.y, r * 0.9, r * 0.845, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + state.time * (isNext ? 0.9 : 0.25);
        ctx.fillStyle = isNext ? "#fff0b3" : "#b8fff8";
        ctx.beginPath();
        ctx.arc(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.94,
          clamp(r * 0.07, 1.6, 8), 0, Math.PI * 2);
        ctx.fill();
      }
      if (r > 26) {
        ctx.fillStyle = "rgba(10,18,36,0.72)";
        ctx.beginPath(); ctx.arc(at.x, at.y - r - 16, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff6df";
        ctx.font = "bold 16px Trebuchet MS, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(index + 1), at.x, at.y - r - 15);
      }
      ctx.globalAlpha = 1;
    });
  });
  for (const cloud of state.world.clouds) {
    cloud.x += cloud.drift * 0.016;
    if (cloud.x > 4200) cloud.x = -4200;
    const at = project(cloud.x, cloud.z, cloud.y);
    add(at.ahead, () => {
      const s = cloud.size * at.scale;
      if (s < 8) return;
      ctx.fillStyle = state.mission.sky === "night" ? "rgba(70,90,130,0.5)"
        : state.mission.sky === "storm" ? "rgba(80,92,104,0.72)" : "rgba(255,244,230,0.78)";
      for (const [ox, oy, rr] of [[-0.55, 0.1, 0.42], [0, -0.14, 0.58], [0.55, 0.08, 0.44], [0.18, 0.16, 0.5]]) {
        ctx.beginPath();
        ctx.ellipse(at.x + ox * s, at.y + oy * s * 0.4, rr * s, rr * s * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
  for (const bird of state.world.birds) {
    const bx = bird.x + Math.sin(state.time * 0.24 + bird.phase) * 260;
    const bz = bird.z + Math.cos(state.time * 0.19 + bird.phase) * 200;
    const at = project(bx, bz, bird.y + Math.sin(state.time * 2 + bird.phase) * 16);
    add(at.ahead, () => {
      const s = clamp(17 * at.scale, 2, 20);
      const flap = Math.sin(state.time * 9 + bird.phase) * s * 0.55;
      ctx.strokeStyle = "rgba(18,28,48,0.85)";
      ctx.lineWidth = Math.max(1.2, s * 0.14);
      ctx.beginPath();
      ctx.moveTo(at.x - s, at.y + flap);
      ctx.quadraticCurveTo(at.x - s * 0.3, at.y - s * 0.3, at.x, at.y);
      ctx.quadraticCurveTo(at.x + s * 0.3, at.y - s * 0.3, at.x + s, at.y + flap);
      ctx.stroke();
    });
  }
  items.sort((a, b) => b.ahead - a.ahead);
  for (const item of items) item.draw();
}

function drawRunway(ctx, state, project, runway) {
  const fx = Math.sin(runway.heading), fz = -Math.cos(runway.heading);
  const rx = Math.cos(runway.heading), rz = Math.sin(runway.heading);
  const corner = (along, across) => {
    const x = runway.x + fx * along + rx * across;
    const z = runway.z + fz * along + rz * across;
    return project(x, z, terrainHeight(x, z) + 3);
  };
  const hl = runway.length / 2, hw = runway.width / 2;
  polygon(ctx, [corner(-hl, -hw), corner(hl, -hw), corner(hl, hw), corner(-hl, hw)], "#333a44");
  polygon(ctx, [corner(-hl, -hw - 16), corner(hl, -hw - 16), corner(hl, -hw), corner(-hl, -hw)], "#c8b280");
  polygon(ctx, [corner(-hl, hw), corner(hl, hw), corner(hl, hw + 16), corner(-hl, hw + 16)], "#c8b280");
  // Threshold stripes, centreline dashes and glowing edge lights.
  ctx.fillStyle = "#f5f2e6";
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    polygon(ctx, [corner(-hl + 26, i * hw * 0.24 - 6), corner(-hl + 120, i * hw * 0.24 - 6),
                  corner(-hl + 120, i * hw * 0.24 + 6), corner(-hl + 26, i * hw * 0.24 + 6)], "#f5f2e6");
  }
  for (let along = -hl + 190; along < hl - 90; along += 150) {
    polygon(ctx, [corner(along, -5), corner(along + 82, -5), corner(along + 82, 5), corner(along, 5)], "#ffe9a8");
  }
  for (let along = -hl; along <= hl; along += 130) {
    for (const side of [-hw - 8, hw + 8]) {
      const at = corner(along, side);
      if (at.ahead < 40) continue;
      ctx.fillStyle = along === -hl ? "#53ff8a" : "#ffd76e";
      ctx.beginPath();
      ctx.arc(at.x, at.y, clamp(7 * at.scale, 1.4, 6), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const label = corner(0, hw + 120);
  if (label.ahead > 60 && label.ahead < 6500) {
    ctx.font = "bold " + clamp(54 * label.scale, 10, 30) + "px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,246,223,0.92)";
    ctx.fillText(runway.name.toUpperCase(), label.x, label.y);
  }
}

function drawWeather(ctx, state) {
  if (state.mission.weather === "rain") {
    ctx.strokeStyle = "rgba(205,228,255,0.5)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (i * 211 + state.time * 640) % (VIEW.width + 120) - 60;
      const y = (i * 149 + state.time * 980) % VIEW.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 9, y + 30);
    }
    ctx.stroke();
  }
  if (state.mission.weather === "fog") {
    const grad = ctx.createLinearGradient(0, 120, 0, VIEW.height);
    grad.addColorStop(0, "rgba(226,232,222,0.42)");
    grad.addColorStop(0.55, "rgba(226,232,222,0.18)");
    grad.addColorStop(1, "rgba(226,232,222,0.30)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

export function drawPlaneChase(ctx, state) {
  const p = state.plane;
  const bob = Math.sin(state.time * 2.1) * 3 + p.pitch * -16;
  const cx = VIEW.width / 2 + p.roll * 26;
  const cy = 512 + bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.roll * 0.52);
  // Contrail wisps from the wingtips at speed.
  if (p.speed > 150) {
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 5; ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 268, 6);
      ctx.quadraticCurveTo(side * 330, 42, side * 300, 108);
      ctx.stroke();
    }
  }
  // Main wing with dihedral, ailerons and mail-red tips.
  const wingGrad = ctx.createLinearGradient(-290, 0, 290, 0);
  wingGrad.addColorStop(0, "#c93b2e");
  wingGrad.addColorStop(0.16, "#f4e3bd");
  wingGrad.addColorStop(0.5, "#fff3d6");
  wingGrad.addColorStop(0.84, "#f4e3bd");
  wingGrad.addColorStop(1, "#c93b2e");
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-292, -6); ctx.lineTo(-58, 22); ctx.lineTo(58, 22); ctx.lineTo(292, -6);
  ctx.lineTo(284, 18); ctx.lineTo(60, 46); ctx.lineTo(-60, 46); ctx.lineTo(-284, 18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,40,30,0.45)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "rgba(160,60,40,0.55)";
  const flapDrop = p.flaps ? 13 : 3;
  ctx.fillRect(-238, 14, 118, flapDrop);
  ctx.fillRect(120, 14, 118, flapDrop);
  // Fuselage, seen from behind and slightly above.
  const body = ctx.createLinearGradient(-52, 0, 52, 0);
  body.addColorStop(0, "#b93327");
  body.addColorStop(0.32, "#f6e7c4");
  body.addColorStop(0.55, "#fff8e2");
  body.addColorStop(1, "#a52c22");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(40, -104, 54, -48, 50, 26);
  ctx.bezierCurveTo(47, 92, 26, 138, 0, 146);
  ctx.bezierCurveTo(-26, 138, -47, 92, -50, 26);
  ctx.bezierCurveTo(-54, -48, -40, -104, 0, -118);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,40,30,0.5)"; ctx.stroke();
  // Cheatline, registration and parcel door.
  ctx.fillStyle = "#c93b2e";
  ctx.fillRect(-49, 44, 98, 13);
  ctx.fillStyle = "#173a5e";
  ctx.font = "bold 17px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SKY·MAIL", 0, 84);
  ctx.strokeStyle = "rgba(23,58,94,0.55)";
  ctx.strokeRect(-30, 92, 60, 38);
  // Canopy glass with the pilot inside, instruments glowing through it.
  const glass = ctx.createLinearGradient(0, -112, 0, -38);
  glass.addColorStop(0, "#bfeaff");
  glass.addColorStop(0.55, "#3d7ea6");
  glass.addColorStop(1, "#173a5e");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -74, 34, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#7a2d22"; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = "#2b2118";
  ctx.beginPath(); ctx.arc(0, -82, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(0, -78, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8a4b2a";
  ctx.beginPath(); ctx.arc(0, -84, 10, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,205,90,0.95)";
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.arc(i * 11, -48, 3.1, 0, Math.PI * 2); ctx.fill();
  }
  // Propeller blur ahead of the nose.
  ctx.save();
  ctx.translate(0, -126);
  ctx.fillStyle = "rgba(30,30,38,0.20)";
  ctx.beginPath(); ctx.ellipse(0, 0, 86, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(state.time * (6 + p.throttle * 42));
  ctx.fillStyle = "rgba(40,36,34,0.55)";
  ctx.fillRect(-82, -4, 164, 8);
  ctx.restore();
  ctx.fillStyle = "#c93b2e";
  ctx.beginPath(); ctx.arc(0, -124, 11, 0, Math.PI * 2); ctx.fill();
  // Tailplane and fin with the Sundara sun badge.
  ctx.fillStyle = "#f4e3bd";
  ctx.beginPath();
  ctx.moveTo(-118, 118); ctx.lineTo(118, 118); ctx.lineTo(104, 140); ctx.lineTo(-104, 140);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c93b2e";
  ctx.beginPath();
  ctx.moveTo(-7, 146); ctx.lineTo(-7, 62); ctx.quadraticCurveTo(26, 48, 34, 84);
  ctx.lineTo(12, 146); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd76e";
  ctx.beginPath(); ctx.arc(11, 96, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffd76e"; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(11 + Math.cos(a) * 14, 96 + Math.sin(a) * 14);
    ctx.lineTo(11 + Math.cos(a) * 19, 96 + Math.sin(a) * 19);
    ctx.stroke();
  }
  // Gear legs and wheels when lowered; nav lights always.
  if (p.gear) {
    ctx.strokeStyle = "#3a3f47"; ctx.lineWidth = 7; ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 34, 58); ctx.lineTo(side * 58, 112); ctx.stroke();
      ctx.fillStyle = "#20242a";
      ctx.beginPath(); ctx.ellipse(side * 60, 122, 13, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#cfd6dd";
      ctx.beginPath(); ctx.arc(side * 60, 122, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 128); ctx.lineTo(0, 154); ctx.stroke();
    ctx.fillStyle = "#20242a";
    ctx.beginPath(); ctx.ellipse(0, 160, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
  }
  const blink = Math.sin(state.time * 5.2) > 0.25;
  ctx.fillStyle = "#ff4b3e";
  ctx.beginPath(); ctx.arc(-290, 4, blink ? 7 : 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3dff7a";
  ctx.beginPath(); ctx.arc(290, 4, blink ? 7 : 4.5, 0, Math.PI * 2); ctx.fill();
  if (p.lights) {
    const beam = ctx.createLinearGradient(0, -110, 0, -330);
    beam.addColorStop(0, "rgba(255,244,190,0.42)");
    beam.addColorStop(1, "rgba(255,244,190,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-16, -112); ctx.lineTo(16, -112); ctx.lineTo(120, -340); ctx.lineTo(-120, -340);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawCockpit(ctx, state) {
  const p = state.plane;
  // Nose and propeller over the panel.
  ctx.fillStyle = "#b93327";
  ctx.beginPath();
  ctx.moveTo(520, 560); ctx.quadraticCurveTo(640, 486, 760, 560);
  ctx.lineTo(800, 720); ctx.lineTo(480, 720); ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.translate(640, 520);
  ctx.fillStyle = "rgba(30,30,38,0.18)";
  ctx.beginPath(); ctx.ellipse(0, 0, 250, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(state.time * (6 + p.throttle * 42));
  ctx.fillStyle = "rgba(40,36,34,0.5)";
  ctx.fillRect(-238, -7, 476, 14);
  ctx.restore();
  // Windshield pillars and glareshield.
  ctx.fillStyle = "#26303e";
  ctx.beginPath();
  ctx.moveTo(0, 720); ctx.lineTo(0, 250); ctx.lineTo(120, 470); ctx.lineTo(210, 720);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 720); ctx.lineTo(1280, 250); ctx.lineTo(1160, 470); ctx.lineTo(1070, 720);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, 1280, 34);
  // Instrument panel: dark bakelite, brass screws, lit dials (drawn in hud.js
  // coordinates so the gauges sit exactly on this panel).
  const panel = ctx.createLinearGradient(0, 548, 0, 720);
  panel.addColorStop(0, "#2c3542");
  panel.addColorStop(1, "#141a24");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(150, 720); ctx.lineTo(196, 566);
  ctx.quadraticCurveTo(640, 516, 1084, 566);
  ctx.lineTo(1130, 720); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,214,140,0.5)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#c9a86a";
  for (const [x, y] of [[232, 596], [1048, 596], [232, 694], [1048, 694], [640, 556]]) {
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Yoke, moving with roll and pitch.
  ctx.save();
  ctx.translate(640 + p.roll * 26, 682 + p.pitch * 12);
  ctx.rotate(p.roll * 0.55);
  ctx.strokeStyle = "#10151e"; ctx.lineWidth = 15; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, 44); ctx.lineTo(0, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-74, -22); ctx.quadraticCurveTo(0, 16, 74, -22); ctx.stroke();
  ctx.fillStyle = "#c93b2e";
  ctx.beginPath(); ctx.arc(0, 2, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd76e";
  ctx.font = "bold 13px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("POST", 0, 6);
  ctx.restore();
}
