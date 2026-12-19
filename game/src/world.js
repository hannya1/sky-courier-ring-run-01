// Kala Bay itself: the coastline, river, pine ridge, town, lighthouse and the ring
// courses. Terrain height is one honest function shared by the renderer (what you see),
// the flight model (what you hit) and the altimeter (what the gauge claims).
import { MISSIONS, RUNWAY, clamp } from './config.js';

function ridge(x, z, cx, cz, radius, height) {
  const d = Math.hypot(x - cx, z - cz) / radius;
  return d >= 1 ? 0 : height * (Math.cos(d * Math.PI) * 0.5 + 0.5) ** 1.6;
}

// Ground elevation in feet. The bay is water to the south (z < -900), the airfield sits
// on a flat apron around the runway, and a pine ridge guards the north-east valley.
export function terrainHeightFt(x, z) {
  let h = 0;
  h += ridge(x, z, 5200, 3400, 3600, 2350);
  h += ridge(x, z, 8200, 1800, 3000, 1750);
  h += ridge(x, z, -2600, 4200, 3200, 1500);
  h += ridge(x, z, 2400, 5600, 4200, 1900);
  h += 90 * Math.sin(x / 1400) * Math.cos(z / 1100);
  const river = Math.exp(-((z - (1400 + 500 * Math.sin(x / 1800))) ** 2) / (2 * 190 ** 2));
  h -= river * 160;
  if (z < -900) h = Math.min(h, -30); // the bay
  const apron = clamp(1 - Math.hypot(x - RUNWAY.lengthM / 2, z) / 2600, 0, 1);
  return h * (1 - apron) + 40 * apron;
}

export function isWater(x, z) {
  if (z < -900) return true;
  const riverCentre = 1400 + 500 * Math.sin(x / 1800);
  return Math.abs(z - riverCentre) < 150 && terrainHeightFt(x, z) < 60;
}

export const LANDMARKS = [
  { kind: 'lighthouse', name: 'Kala Light', x: 3400, z: -1750 },
  { kind: 'town', name: 'Port Sable', x: -1500, z: -350 },
  { kind: 'town', name: 'Ferrywick', x: 2600, z: 950 },
  { kind: 'tower', name: 'Courier Tower', x: 620, z: 260 },
  { kind: 'hangar', name: 'Postbird Hangar', x: 240, z: -230 },
  { kind: 'windsock', name: 'Windsock', x: 90, z: 130 },
];

// Deterministic scatter so every visit to Kala Bay finds the same pines and rooftops.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function scatterProps() {
  const rand = seeded(20261219);
  const props = [];
  for (let i = 0; i < 900; i += 1) {
    const x = -4500 + rand() * 15000;
    const z = -700 + rand() * 7500;
    if (Math.abs(z) < 320 && x > -500 && x < 2400) continue; // keep the strip clear
    if (isWater(x, z)) continue;
    const h = terrainHeightFt(x, z);
    props.push({ kind: h > 700 || rand() > 0.42 ? 'pine' : 'tree', x, z, size: 14 + rand() * 22, tone: rand() });
  }
  for (const town of LANDMARKS.filter((l) => l.kind === 'town')) {
    for (let i = 0; i < 46; i += 1) {
      const x = town.x + (rand() - 0.5) * 900;
      const z = town.z + (rand() - 0.5) * 620;
      if (isWater(x, z)) continue;
      props.push({ kind: 'house', x, z, size: 26 + rand() * 30, tone: rand(), roof: rand() });
    }
  }
  for (let i = 0; i < 26; i += 1) {
    props.push({ kind: 'boat', x: -3500 + rand() * 12000, z: -1300 - rand() * 2600, size: 30 + rand() * 40, tone: rand() });
  }
  for (let i = 0; i < 34; i += 1) {
    props.push({ kind: 'cloud', x: -5000 + rand() * 17000, z: -3000 + rand() * 11000, y: 2600 + rand() * 2200, size: 420 + rand() * 700, tone: rand() });
  }
  return props;
}

// Each sortie's rings: a flown line, not a scatter — climb out, turn over the water,
// come home down the valley so the last ring lines you up with runway 09.
const COURSES = {
  'ring-run': [
    [2100, 0, 620], [3300, -500, 850], [4500, -1300, 1050], [5600, -900, 1250],
    [6100, 300, 1400], [5200, 1300, 1250], [3900, 1500, 950], [2500, 700, 650],
  ],
  'lighthouse-post': [
    [2200, -300, 520], [3200, -1200, 430], [3900, -2050, 380], [4700, -1500, 520],
    [4300, -400, 700], [2800, 250, 560],
  ],
  'dusk-delivery': [
    [2000, 300, 700], [3100, 1100, 1000], [4300, 1900, 1350], [5600, 2400, 1650],
    [6800, 1900, 1850], [7200, 800, 1600], [6300, -200, 1300], [5000, -700, 1050],
    [3700, -250, 800], [2400, 250, 600],
  ],
};

export function buildCourse(missionIndex) {
  const mission = MISSIONS[missionIndex];
  return COURSES[mission.id].map(([x, z, y], i) => ({
    index: i,
    x, z, y,
    radiusM: 95,
    taken: false,
    centred: false,
  }));
}

export function onRunway(x, z) {
  return x >= -60 && x <= RUNWAY.lengthM + 60 && Math.abs(z) <= RUNWAY.widthM / 2 + 14;
}

export function runwayCentrelineErrorM(z) {
  return Math.abs(z);
}
