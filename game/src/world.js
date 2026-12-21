// The Sundara archipelago: five islands, a harbour city, a volcano, rice
// terraces, a river mouth and two runways, all placed by a fixed seed so
// every pilot flies the same recognisable country.
import { seededRandom, distance2d } from "./config.js";

export const ISLANDS = [
  { name: "Kala Bay", x: 0, z: -900, rx: 1500, rz: 1150, height: 82, tint: "#3f9e58" },
  { name: "Palm Cay", x: 1250, z: -3300, rx: 1050, rz: 900, height: 112, tint: "#35a06b" },
  { name: "Port Sinta", x: -1250, z: -4300, rx: 1250, rz: 1000, height: 104, tint: "#4aa457" },
  { name: "Cinder Peak", x: 250, z: -5600, rx: 1450, rz: 1250, height: 560, tint: "#6d7a52" },
  { name: "Far Meridian", x: -450, z: -7900, rx: 1600, rz: 1250, height: 124, tint: "#3d9c63" },
  { name: "Gull Rock", x: 1750, z: -6800, rx: 720, rz: 640, height: 176, tint: "#57a05e" },
];
export const HOME_RUNWAY = { x: 0, z: 420, heading: 0, length: 980, width: 96, name: "Kala Bay Strip" };

export function terrainHeight(x, z) {
  let height = 0;
  for (const island of ISLANDS) {
    const nx = (x - island.x) / island.rx;
    const nz = (z - island.z) / island.rz;
    const d = nx * nx + nz * nz;
    if (d < 1) height = Math.max(height, island.height * Math.pow(1 - d, 0.72));
  }
  return height;
}
export const isOverLand = (x, z) => terrainHeight(x, z) > 6;

export function buildWorld(mission) {
  const rand = seededRandom(4100 + mission.id * 977);
  const buildings = [];
  const palms = [];
  const boats = [];
  const peaks = [];
  const clouds = [];
  const birds = [];
  // Harbour city on Port Sinta plus a town on Kala Bay: lit windows at night.
  const citySpots = [
    { x: -1250, z: -4300, count: 46, spread: 620, tall: 210 },
    { x: 520, z: -1150, count: 26, spread: 430, tall: 130 },
    { x: -520, z: -7900, count: 30, spread: 520, tall: 150 },
  ];
  for (const spot of citySpots) {
    for (let i = 0; i < spot.count; i++) {
      const x = spot.x + (rand() - 0.5) * 2 * spot.spread;
      const z = spot.z + (rand() - 0.5) * 2 * spot.spread * 0.8;
      if (!isOverLand(x, z)) continue;
      buildings.push({
        x, z, w: 46 + rand() * 54, d: 46 + rand() * 54,
        h: 42 + rand() * spot.tall, tone: rand(), lit: 0.35 + rand() * 0.6,
      });
    }
  }
  for (const island of ISLANDS) {
    for (let i = 0; i < 42; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 0.25 + rand() * 0.68;
      const x = island.x + Math.cos(angle) * island.rx * radius;
      const z = island.z + Math.sin(angle) * island.rz * radius;
      if (terrainHeight(x, z) > 14) palms.push({ x, z, size: 26 + rand() * 30, lean: rand() - 0.5 });
    }
  }
  for (let i = 0; i < 16; i++) {
    boats.push({
      x: (rand() - 0.5) * 5200, z: -700 - rand() * 8200,
      heading: rand() * Math.PI * 2, size: 34 + rand() * 46, sail: rand() > 0.45,
    });
  }
  peaks.push(
    { x: 250, z: -5600, radius: 1250, height: 640, snow: true },
    { x: -2100, z: -2600, radius: 900, height: 640, snow: false },
    { x: 2300, z: -4700, radius: 980, height: 720, snow: true },
    { x: -2350, z: -6600, radius: 860, height: 560, snow: false },
    { x: 2150, z: -8300, radius: 1020, height: 680, snow: false },
  );
  for (let i = 0; i < 34; i++) {
    clouds.push({
      x: (rand() - 0.5) * 7600, z: -400 - rand() * 9200,
      y: 780 + rand() * 900, size: 180 + rand() * 340, drift: 2 + rand() * 5,
    });
  }
  for (let i = 0; i < 14; i++) {
    birds.push({
      x: (rand() - 0.5) * 3600, z: -900 - rand() * 7000,
      y: 360 + rand() * 520, phase: rand() * 9, speed: 14 + rand() * 12,
    });
  }
  const destination = {
    x: mission.runway[0], z: mission.runway[1], heading: mission.runway[2],
    length: 1040, width: 100, name: mission.route.split("→")[1].trim() + " Strip",
  };
  return {
    buildings, palms, boats, peaks, clouds, birds,
    runways: [HOME_RUNWAY, destination], destination,
    lighthouse: { x: 1520, z: -6250, height: 190 },
    cranes: [
      { x: -1780, z: -3950, height: 230 }, { x: -1620, z: -4480, height: 260 },
      { x: -700, z: -4820, height: 210 },
    ],
    windmills: [
      { x: 980, z: -2850, height: 170 }, { x: 1420, z: -3650, height: 185 },
      { x: -980, z: -7450, height: 175 },
    ],
    river: [
      [250, -4750], [420, -5200], [180, -5700], [520, -6250],
      [900, -6800], [1250, -7450], [1500, -8150],
    ],
  };
}

export function runwayTouchdown(runway, plane) {
  const dx = plane.x - runway.x;
  const dz = plane.z - runway.z;
  const along = dx * Math.sin(runway.heading) - dz * Math.cos(runway.heading);
  const across = dx * Math.cos(runway.heading) + dz * Math.sin(runway.heading);
  return {
    along, across,
    onStrip: Math.abs(along) < runway.length / 2 && Math.abs(across) < runway.width / 2,
    aligned: Math.abs(Math.atan2(Math.sin(plane.heading - runway.heading),
      Math.cos(plane.heading - runway.heading))) < 0.32,
  };
}
export const nearestIslandName = (x, z) => {
  let best = ISLANDS[0]; let bestD = Infinity;
  for (const island of ISLANDS) {
    const d = distance2d(x, z, island.x, island.z);
    if (d < bestD) { bestD = d; best = island; }
  }
  return best.name;
};
