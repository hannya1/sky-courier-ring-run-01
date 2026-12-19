// Sky Courier: Ring Run — shared tuning for the aircraft, the bay and the sortie rules.
// Every number the flight model, the renderer and the HUD agree on lives here, so a
// screenshot, a gauge and a crash all describe the same aeroplane.
export const PLANE = {
  name: 'Kestrel K-2 "Postbird"',
  maxSpeedKt: 168,
  stallKt: 52,
  cruiseKt: 118,
  climbFpm: 1450,
  turnDegPerSec: 26,
  fuelMinutes: 9,
  hull: 100,
};

export const BAY = {
  name: 'Kala Bay',
  fieldElevationFt: 40,
  runwayHeadingDeg: 90,
  runwayLengthM: 1450,
  runwayWidthM: 46,
  ceilingFt: 6500,
  windKt: 7,
  windFromDeg: 315,
};

// World axes: x = metres east of the runway threshold, z = metres north, y = feet up.
// The runway runs east (heading 090) from the threshold at the origin.
export const RUNWAY = { x: 0, z: 0, lengthM: BAY.runwayLengthM, widthM: BAY.runwayWidthM, headingDeg: 90 };

export const MISSIONS = [
  {
    id: 'ring-run',
    title: 'Sortie 1 · Ring Run',
    brief: 'Thread all 8 courier rings over Kala Bay, then land back on runway 09.',
    rings: 8,
    parSeconds: 240,
    reward: 800,
  },
  {
    id: 'lighthouse-post',
    title: 'Sortie 2 · Lighthouse Post',
    brief: 'Carry the mail sack past the lighthouse rings in a crosswind, low over the water.',
    rings: 6,
    parSeconds: 210,
    reward: 1100,
  },
  {
    id: 'dusk-delivery',
    title: 'Sortie 3 · Dusk Delivery',
    brief: 'Golden-hour rings through the pine valley. Mind the fuel gauge and the ridge.',
    rings: 10,
    parSeconds: 300,
    reward: 1500,
  },
];

export const CONTROLS = [
  ['W / S or Shift / Ctrl', 'throttle up / down'],
  ['Arrow Up / Down or mouse drag', 'pitch (climb / descend)'],
  ['A / D or Arrow Left / Right', 'bank and turn'],
  ['Q / E', 'rudder yaw'],
  ['F', 'flaps'],
  ['G', 'landing gear'],
  ['B (hold)', 'wheel brakes / air brake'],
  ['C', 'chase view / cockpit view'],
  ['Space', 'drop the mail sack (Sortie 2)'],
  ['P', 'pause'],
  ['R', 'restart sortie'],
  ['Enter', 'take off / confirm'],
];

export const SCORE = {
  ring: 250,
  ringCentred: 400,
  smoothLanding: 600,
  firmLanding: 300,
  fuelBonusPerMinute: 40,
  hullBonusPerPoint: 4,
};

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function wrapDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

export function headingName(deg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(wrapDeg(deg) / 45) % 8];
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
