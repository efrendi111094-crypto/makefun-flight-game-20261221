// Sundara Sky Mail — shared constants, palette and small maths helpers.
export const VIEW = { width: 1280, height: 720, horizon: 318, focal: 620 };
export const WORLD = { size: 9200, seaLevel: 0, ceiling: 2600 };
export const PLANE = {
  minSpeed: 38, maxSpeed: 238, stallSpeed: 62, cruiseThrottle: 0.62,
  turnRate: 0.58, pitchRate: 46, climbRate: 48, fuelBurn: 0.55,
};
export const COLOURS = {
  ink: "#12203c", paper: "#fff6df", amber: "#ffb63d", coral: "#ff6b4a",
  teal: "#19c2b8", skyBlue: "#57b7ff", leaf: "#2e9e5b", sand: "#f2d492",
  panel: "rgba(10,18,36,0.78)", panelEdge: "rgba(255,226,160,0.55)",
};
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
export const degrees = (radians) => ((radians * 180 / Math.PI) % 360 + 360) % 360;
export const compassName = (headingDeg) => {
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return names[Math.round(headingDeg / 45) % 8];
};
export const formatClock = (seconds) => {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = String(whole % 60).padStart(2, "0");
  return minutes + ":" + rest;
};
export const seededRandom = (seed) => {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
};
export const distance2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
