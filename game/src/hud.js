// Instruments and overlays: compass tape, airspeed / altitude / heading
// readouts, throttle and fuel bars, the chart, warnings, menu and results.
import { VIEW, COLOURS, clamp, degrees, compassName, formatClock, wrapAngle } from "./config.js";
import { MISSIONS, TOTAL_RINGS } from "./missions.js";
import { ISLANDS } from "./world.js";
import { objectiveText, objectivePoint } from "./flight.js";
import { CONTROL_LINES } from "./input.js";

function pill(ctx, x, y, w, h, fill = COLOURS.panel) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill(); ctx.stroke();
}
function text(ctx, value, x, y, size, colour = COLOURS.paper, align = "left", weight = "bold") {
  ctx.fillStyle = colour;
  ctx.font = weight + " " + size + "px Trebuchet MS, Verdana, sans-serif";
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

export function drawHud(ctx, state, camera, ui) {
  const p = state.plane;
  const headingDeg = degrees(p.heading);
  const altitudeFt = Math.max(0, Math.round(p.y * 2.2));
  // Big three readouts, readable even shrunk to a contact sheet.
  pill(ctx, 18, 16, 428, 78);
  text(ctx, "SPD", 38, 38, 15, "#9fd8ff");
  text(ctx, Math.round(p.speed) + " kt", 38, 68, 34);
  text(ctx, "ALT", 176, 38, 15, "#9fd8ff");
  text(ctx, altitudeFt.toLocaleString("en-US") + " ft", 176, 68, 30);
  text(ctx, "HDG", 322, 38, 15, "#9fd8ff");
  text(ctx, String(Math.round(headingDeg)).padStart(3, "0") + "°" + compassName(headingDeg), 322, 68, 24);
  drawCompassTape(ctx, headingDeg);
  // Mission and score card.
  pill(ctx, 946, 16, 316, 104);
  text(ctx, "MISSION " + state.mission.id + " · " + state.mission.name.toUpperCase(), 966, 38, 14, "#ffd76e");
  text(ctx, "SCORE " + state.score.toLocaleString("en-US"), 966, 68, 30);
  text(ctx, "⏱ " + formatClock(state.time) + " / par " + formatClock(state.mission.par) +
    "   combo ×" + state.combo, 966, 100, 16, "#cfe3ff", "left", "normal");
  drawObjective(ctx, state);
  if (camera === "cockpit") {
    drawBars(ctx, state, 112);
    drawPanelGauges(ctx, state);
  } else {
    drawBars(ctx, state, 452);
    drawChart(ctx, state);
    drawHorizonBall(ctx, state, 86, 646, 40);
  }
  drawWarnings(ctx, state);
  if (state.messageTimer > 0 && state.mode === "flying") {
    pill(ctx, 320, 148, 640, 46, "rgba(20,34,20,0.82)");
    let size = 21;
    ctx.font = "bold " + size + "px Trebuchet MS, Verdana, sans-serif";
    while (ctx.measureText(state.message).width > 610 && size > 13) {
      size -= 1;
      ctx.font = "bold " + size + "px Trebuchet MS, Verdana, sans-serif";
    }
    text(ctx, state.message, 640, 172, size, "#d9ffd0", "center");
  }
  text(ctx, (ui.muted ? "🔇 M" : "🔊 M") + " · " + camera.toUpperCase() + " C" +
    (ui.mouseLatched ? " · MOUSE T" : ""), camera === "cockpit" ? 18 : 176, 700, 14,
    "rgba(255,246,223,0.85)");
}

function drawCompassTape(ctx, headingDeg) {
  pill(ctx, 452, 16, 376, 54);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(458, 20, 364, 46, 10); ctx.clip();
  for (let offset = -60; offset <= 60; offset += 10) {
    const value = ((Math.round(headingDeg / 10) * 10 + offset) % 360 + 360) % 360;
    const x = 640 + (value - headingDeg + (value - headingDeg > 180 ? -360 : value - headingDeg < -180 ? 360 : 0)) * 3.1;
    const label = value % 90 === 0 ? compassName(value) : String(value / 10);
    text(ctx, label, x, 38, value % 90 === 0 ? 21 : 15,
      value % 90 === 0 ? "#ffd76e" : "#cfe3ff", "center");
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath(); ctx.moveTo(x, 54); ctx.lineTo(x, 62); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = "#ff6b4a";
  ctx.beginPath();
  ctx.moveTo(640, 74); ctx.lineTo(630, 60); ctx.lineTo(650, 60);
  ctx.closePath(); ctx.fill();
}

function drawObjective(ctx, state) {
  const target = objectivePoint(state);
  const p = state.plane;
  const bearing = Math.atan2(target.x - p.x, -(target.z - p.z));
  const relative = wrapAngle(bearing - p.heading);
  const dist = Math.round(Math.hypot(target.x - p.x, target.z - p.z) / 10) * 10;
  pill(ctx, 452, 80, 376, 52, "rgba(64,38,8,0.82)");
  ctx.save();
  ctx.translate(486, 106);
  ctx.rotate(relative);
  ctx.fillStyle = "#ffc93d";
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(11, 12); ctx.lineTo(0, 5); ctx.lineTo(-11, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, objectiveText(state), 512, 97, 18, "#ffe9b0");
  text(ctx, target.label + " · " + dist.toLocaleString("en-US") + " m · wind " +
    state.mission.wind + " kt E", 512, 121, 14, "#f4d9a0", "left", "normal");
}

function bar(ctx, x, y, w, label, fraction, colour, value) {
  text(ctx, label, x, y + 9, 14, "#cfe3ff");
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x + 74, y, w, 17, 8); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x + 74, y, Math.max(8, w * clamp(fraction, 0, 1)), 17, 8);
  ctx.fill();
  text(ctx, value, x + 82 + w, y + 9, 15);
}

function drawBars(ctx, state, top) {
  const p = state.plane;
  pill(ctx, 18, top, 318, 132);
  bar(ctx, 34, top + 16, 150, "THROTTLE", p.throttle, "#ffb63d", Math.round(p.throttle * 100) + "%");
  bar(ctx, 34, top + 44, 150, "FUEL", p.fuel / 100, p.fuel < 22 ? "#ff5a47" : "#19c2b8",
    Math.round(p.fuel) + "%");
  bar(ctx, 34, top + 72, 150, "HULL", (100 - p.damage) / 100, "#53d769", Math.round(100 - p.damage) + "%");
  const chips = [
    ["GEAR " + (p.gear ? "DOWN" : "UP"), p.gear],
    ["FLAPS " + (p.flaps ? "SET" : "UP"), p.flaps],
    ["LIGHTS " + (p.lights ? "ON" : "OFF"), p.lights],
  ];
  // Status chips row under the bars, inside the same card.
  chips.forEach(([label, on], i) => {
    const x = 30 + i * 102;
    ctx.fillStyle = on ? "rgba(46,160,90,0.92)" : "rgba(255,255,255,0.15)";
    ctx.beginPath(); ctx.roundRect(x, top + 100, 96, 22, 7); ctx.fill();
    text(ctx, label, x + 48, top + 112, 12.5, "#ffffff", "center");
  });
}

function drawChart(ctx, state) {
  const box = { x: 1006, y: 452, w: 256, h: 238 };
  pill(ctx, box.x, box.y, box.w, box.h, "rgba(12,30,44,0.86)");
  text(ctx, "SUNDARA CHART · N↑", box.x + 14, box.y + 20, 14, "#9fd8ff");
  const mapX = (x) => box.x + 18 + ((x + 2800) / 5600) * (box.w - 36);
  const mapZ = (z) => box.y + 38 + ((900 - z) / 10800) * (box.h - 56);
  ctx.strokeStyle = "rgba(120,200,230,0.25)";
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(box.x + 14, box.y + 38 + i * (box.h - 56) / 4);
    ctx.lineTo(box.x + box.w - 14, box.y + 38 + i * (box.h - 56) / 4);
    ctx.stroke();
  }
  for (const island of ISLANDS) {
    ctx.fillStyle = "rgba(74,170,96,0.85)";
    ctx.beginPath();
    ctx.ellipse(mapX(island.x), mapZ(island.z),
      island.rx / 5600 * (box.w - 36) * 0.82, island.rz / 10800 * (box.h - 56) * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,201,61,0.75)";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(mapX(0), mapZ(260));
  for (const ring of state.mission.rings) ctx.lineTo(mapX(ring[0]), mapZ(ring[1]));
  ctx.lineTo(mapX(state.mission.drop[0]), mapZ(state.mission.drop[1]));
  ctx.lineTo(mapX(state.mission.runway[0]), mapZ(state.mission.runway[1]));
  ctx.stroke();
  ctx.setLineDash([]);
  state.mission.rings.forEach((ring, i) => {
    ctx.fillStyle = i < state.ringIndex ? "#53d769" : i === state.ringIndex ? "#ffc93d" : "#25d0c4";
    ctx.beginPath(); ctx.arc(mapX(ring[0]), mapZ(ring[1]), i === state.ringIndex ? 6 : 4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = "#ff6b4a";
  ctx.fillRect(mapX(state.mission.drop[0]) - 5, mapZ(state.mission.drop[1]) - 5, 10, 10);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(mapX(state.mission.runway[0]) - 3, mapZ(state.mission.runway[1]) - 11, 6, 22);
  const p = state.plane;
  ctx.save();
  ctx.translate(mapX(p.x), mapZ(p.z));
  ctx.rotate(p.heading);
  ctx.fillStyle = "#ffd76e";
  ctx.strokeStyle = "#12203c";
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, state.world.destination.name, box.x + box.w - 14, box.y + box.h - 14, 12.5,
    "#ffe9b0", "right", "normal");
}

function dial(ctx, x, y, r, label, value, min, max, display, dangerFrom = null) {
  ctx.fillStyle = "#0d1420";
  ctx.strokeStyle = "#c9a86a";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const danger = dangerFrom !== null && min + (i / 10) * (max - min) >= dangerFrom;
    ctx.strokeStyle = danger ? "#ff5a47" : "#e8dfc8";
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const fraction = clamp((value - min) / (max - min), 0, 1);
  const needle = Math.PI * 0.75 + fraction * Math.PI * 1.5;
  ctx.strokeStyle = "#ffc93d";
  ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(needle) * (r - 14), y + Math.sin(needle) * (r - 14));
  ctx.stroke();
  ctx.fillStyle = "#e8dfc8";
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  text(ctx, label, x, y + r * 0.52, 12, "#9fd8ff", "center");
  text(ctx, display, x, y + r * 0.78, 16, "#fff6df", "center");
}

function drawHorizonBall(ctx, state, x, y, r, compact = false) {
  const p = state.plane;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-p.roll * 0.8);
  ctx.translate(0, p.pitch * 26);
  ctx.fillStyle = "#57b7ff";
  ctx.fillRect(-r - 8, -r - 30, (r + 8) * 2, r + 30);
  ctx.fillStyle = "#8a5a33";
  ctx.fillRect(-r - 8, 0, (r + 8) * 2, r + 30);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "#c9a86a"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#ffc93d"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 30, y); ctx.lineTo(x - 10, y); ctx.lineTo(x, y + 7);
  ctx.lineTo(x + 10, y); ctx.lineTo(x + 30, y);
  ctx.stroke();
  text(ctx, "ATTITUDE", x, y + r + 13, 11.5, "#cfe3ff", "center");
  if (compact) return;
  text(ctx, "V/S " + (p.vertical >= 0 ? "+" : "") + Math.round(p.vertical * 22) + " fpm",
    x + 96, y + 6, 16, p.vertical < -14 ? "#ff8a75" : "#d9ffd0", "left");
  text(ctx, "RINGS " + state.ringsHit + "/" + state.mission.rings.length,
    x + 96, y + 34, 16, "#ffe9b0", "left");
}

function drawPanelGauges(ctx, state) {
  const p = state.plane;
  dial(ctx, 330, 636, 56, "AIRSPEED kt", p.speed, 0, 260, String(Math.round(p.speed)), 215);
  drawHorizonBall(ctx, state, 486, 630, 56, true);
  dial(ctx, 642, 636, 56, "ALTITUDE ft", p.y * 2.2, 0, 6000,
    Math.round(p.y * 2.2).toLocaleString("en-US"));
  dial(ctx, 798, 636, 56, "HEADING", degrees(p.heading), 0, 360,
    String(Math.round(degrees(p.heading))).padStart(3, "0") + "°");
  dial(ctx, 946, 636, 56, "FUEL %", p.fuel, 0, 100, String(Math.round(p.fuel)));
}

function drawWarnings(ctx, state) {
  const p = state.plane;
  const warnings = [];
  if (p.stalled) warnings.push(["STALL — nose down, add power!", "#ff5a47"]);
  if (p.fuel < 18 && p.fuel > 0) warnings.push(["LOW FUEL", "#ffb63d"]);
  if (p.fuel <= 0) warnings.push(["ENGINE OUT — GLIDE", "#ff5a47"]);
  if (state.ringIndex >= state.mission.rings.length && p.y < 260 && !p.gear && !p.onGround) {
    warnings.push(["GEAR UP — press G before landing", "#ffb63d"]);
  }
  warnings.slice(0, 2).forEach(([label, colour], i) => {
    if (Math.sin(state.time * 6) < -0.55 && i === 0) return;
    pill(ctx, 452, 206 + i * 44, 376, 38, "rgba(70,16,10,0.88)");
    text(ctx, "⚠ " + label, 640, 226 + i * 44, 17, colour, "center");
  });
}

export function drawMenu(ctx, state, ui) {
  ctx.fillStyle = "rgba(8,14,30,0.42)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, "SUNDARA SKY MAIL", 640, 92, 64, "#fff6df", "center");
  text(ctx, "Fly the post across six islands — " + MISSIONS.length + " missions · " +
    TOTAL_RINGS + " rings · parcel drops · runway landings",
    640, 136, 20, "#ffe9b0", "center", "normal");
  MISSIONS.forEach((mission, i) => {
    const x = 92 + (i % 3) * 376;
    const y = 172 + Math.floor(i / 3) * 158;
    const selected = mission.id === state.mission.id;
    pill(ctx, x, y, 352, 140, selected ? "rgba(122,72,14,0.94)" : "rgba(10,18,36,0.88)");
    if (selected) {
      ctx.strokeStyle = "#ffc93d"; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.roundRect(x, y, 352, 140, 14); ctx.stroke();
    }
    text(ctx, mission.id + " · " + mission.name, x + 18, y + 28, 20,
      selected ? "#fff0b3" : "#fff6df");
    text(ctx, mission.route, x + 18, y + 56, 15, "#9fd8ff", "left", "normal");
    wrapText(ctx, mission.brief, x + 18, y + 82, 318, 14.5, "#e6eefc");
    text(ctx, mission.rings.length + " rings · " + mission.weather + " · wind " +
      mission.wind + " kt · fuel " + mission.fuel + "% · par " + formatClock(mission.par),
      x + 18, y + 122, 13.5, "#ffd76e", "left", "normal");
  });
  pill(ctx, 292, 506, 696, 132, "rgba(10,18,36,0.9)");
  CONTROL_LINES.forEach((line, i) => {
    text(ctx, line, 640, 532 + i * 23, 16.5, "#e6eefc", "center", "normal");
  });
  const pulse = 0.75 + Math.sin(performance.now() / 280) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, "▶  PRESS ENTER OR CLICK TO FLY MISSION " + state.mission.id, 640, 678, 25, "#ffc93d", "center");
  ctx.globalAlpha = 1;
  if (ui.best > 0) text(ctx, "Best score " + ui.best.toLocaleString("en-US"), 640, 44, 16, "#cfe3ff", "center");
}

function wrapText(ctx, value, x, y, maxWidth, size, colour) {
  ctx.font = "normal " + size + "px Trebuchet MS, Verdana, sans-serif";
  const words = value.split(" ");
  let line = "";
  let row = 0;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, y + row * 19, size, colour, "left", "normal");
      line = word; row += 1;
      if (row > 1) break;
    } else line = trial;
  }
  if (line && row <= 1) text(ctx, line, x, y + row * 19, size, colour, "left", "normal");
}

export function drawPause(ctx, state) {
  ctx.fillStyle = "rgba(8,14,30,0.55)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  pill(ctx, 390, 196, 500, 300, "rgba(10,18,36,0.94)");
  text(ctx, "PAUSED", 640, 252, 46, "#fff6df", "center");
  text(ctx, state.mission.name + " · score " + state.score.toLocaleString("en-US"),
    640, 300, 19, "#ffe9b0", "center", "normal");
  CONTROL_LINES.forEach((line, i) => {
    text(ctx, line, 640, 344 + i * 25, 15.5, "#e6eefc", "center", "normal");
  });
  text(ctx, "P or Enter — back to the sky", 640, 478, 18, "#ffc93d", "center");
}

export function drawEndCard(ctx, state, ui) {
  const won = state.mode === "complete";
  ctx.fillStyle = won ? "rgba(10,34,20,0.45)" : "rgba(40,10,8,0.5)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  pill(ctx, 330, 168, 620, 372, "rgba(10,18,36,0.95)");
  text(ctx, won ? "✉ MAIL DELIVERED" : "✈ DOWN IN THE ARCHIPELAGO", 640, 226, 38,
    won ? "#a8ffc0" : "#ffb09a", "center");
  wrapTextCentred(ctx, state.landingGrade, 640, 272, 540, 20, "#fff6df");
  const rows = [
    ["Rings threaded", state.ringsHit + " / " + state.mission.rings.length],
    ["Parcel drop", state.dropScore ? "+" + state.dropScore : "—"],
    ["Flight time", formatClock(state.time) + " (par " + formatClock(state.mission.par) + ")"],
    ["Fuel remaining", Math.round(state.plane.fuel) + "%"],
    ["Final score", state.score.toLocaleString("en-US")],
    ["Best score", Math.max(ui.best, state.score).toLocaleString("en-US")],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, 420, 326 + i * 34, 18, "#cfe3ff", "left", "normal");
    text(ctx, value, 860, 326 + i * 34, 19, "#ffe9b0", "right");
  });
  text(ctx, "Enter — fly again · 1–6 — choose mission · Esc — menu", 640, 516, 17, "#ffc93d", "center");
}

function wrapTextCentred(ctx, value, x, y, maxWidth, size, colour) {
  ctx.font = "bold " + size + "px Trebuchet MS, Verdana, sans-serif";
  if (ctx.measureText(value).width <= maxWidth) {
    text(ctx, value, x, y, size, colour, "center");
    return;
  }
  const words = value.split(" ");
  const half = Math.ceil(words.length / 2);
  text(ctx, words.slice(0, half).join(" "), x, y - 12, size, colour, "center");
  text(ctx, words.slice(half).join(" "), x, y + 16, size, colour, "center");
}
