// Painting Kala Bay: a chase camera over patchwork fields, the river, the bay and the
// pine ridge, with the Postbird in frame, the runway and courier rings ahead, and the
// light changing by sortie — morning, midday, then dusk for the valley run.
import { RUNWAY, clamp } from './config.js';
import { LANDMARKS, isWater, terrainHeightFt } from './world.js';

const PALETTES = [
  { skyTop: '#2e6fb7', skyMid: '#7db8dd', skyLow: '#dceef2', sun: '#fff3c4', water: '#2f7fa8', waterDeep: '#1d5f86', haze: 'rgba(220,238,242,0.55)' },
  { skyTop: '#2563a8', skyMid: '#6fb1d8', skyLow: '#e8f2ec', sun: '#fff8d8', water: '#2a86a8', waterDeep: '#17617f', haze: 'rgba(232,242,236,0.5)' },
  { skyTop: '#3b3f7d', skyMid: '#b15f7e', skyLow: '#f6b26b', sun: '#ffd9a0', water: '#3d6f96', waterDeep: '#274b6e', haze: 'rgba(246,178,107,0.45)' },
];

export function makeCamera(state, width, height) {
  const rad = (state.headingDeg * Math.PI) / 180;
  const fwd = { x: Math.sin(rad), z: Math.cos(rad) };
  const right = { x: Math.cos(rad), z: -Math.sin(rad) };
  const chase = state.view === 'chase';
  return {
    fwd, right,
    camBackM: chase ? 46 : 2,
    camUpM: chase ? 13 : 3,
    focal: height * 0.92,
    cx: width / 2,
    cy: height * (chase ? 0.44 : 0.47),
    pitchPx: state.pitchDeg * height * 0.006,
    bankRad: (state.bankDeg * Math.PI) / 180,
    state,
  };
}

// World point (metres east/north, feet up) to screen. Returns null behind the camera.
export function project(cam, x, z, altFt) {
  const s = cam.state;
  const dx = x - s.x;
  const dz = z - s.z;
  const forwardM = dx * cam.fwd.x + dz * cam.fwd.z + cam.camBackM;
  if (forwardM < 8) return null;
  const rightM = dx * cam.right.x + dz * cam.right.z;
  const upM = (altFt - s.altFt) * 0.3048 - cam.camUpM;
  let sx = cam.cx + (rightM / forwardM) * cam.focal;
  let sy = cam.cy - (upM / forwardM) * cam.focal + cam.pitchPx;
  // The horizon tilts against the bank, so a turn reads in the whole frame.
  const tilt = -cam.bankRad * 0.55;
  const ox = sx - cam.cx;
  const oy = sy - cam.cy;
  sx = cam.cx + ox * Math.cos(tilt) - oy * Math.sin(tilt);
  sy = cam.cy + ox * Math.sin(tilt) + oy * Math.cos(tilt);
  return { x: sx, y: sy, depth: forwardM, scale: cam.focal / forwardM };
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function fieldColour(x, z, heightFt, palette) {
  if (isWater(x, z)) return z < -2400 ? palette.waterDeep : palette.water;
  if (z > -1150 && z < -760) return '#e3d3a1'; // the pale shore
  if (heightFt > 1250) return '#5d7268';
  if (heightFt > 650) return '#3f6b4a';
  const cell = Math.abs(Math.floor(x / 800) * 7 + Math.floor(z / 800) * 13) % 5;
  return ['#7fae56', '#93b95e', '#c9bd72', '#6d9c52', '#a8bf68'][cell];
}

function drawTerrain(ctx, cam, width, height, palette) {
  const s = cam.state;
  const step = 420;
  const rows = [];
  for (let f = 7200; f > -500; f -= step) rows.push(f);
  for (const f of rows) {
    for (let r = -6800; r < 6800; r += step) {
      const corners = [[r, f], [r + step, f], [r + step, f + step], [r, f + step]].map(([rr, ff]) => {
        const wx = s.x + cam.fwd.x * ff + cam.right.x * rr;
        const wz = s.z + cam.fwd.z * ff + cam.right.z * rr;
        return { wx, wz, p: project(cam, wx, wz, terrainHeightFt(wx, wz)) };
      });
      if (corners.some((c) => !c.p)) continue;
      const cxw = corners[0].wx + step / 2;
      const czw = corners[0].wz + step / 2;
      const h = terrainHeightFt(cxw, czw);
      poly(ctx, corners.map((c) => c.p), fieldColour(cxw, czw, h, palette));
      if (h > 900) { // snow-dusted ridge caps catch the light
        ctx.fillStyle = 'rgba(245,248,250,0.35)';
        ctx.beginPath();
        ctx.ellipse(corners[0].p.x, corners[0].p.y, step * corners[0].p.scale * 0.4, step * corners[0].p.scale * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Haze band where land meets sky, so the ridge sits in air rather than on a wall.
  const grad = ctx.createLinearGradient(0, height * 0.3, 0, height * 0.52);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, palette.haze);
  ctx.fillStyle = grad;
  ctx.fillRect(0, height * 0.3, width, height * 0.22);
}

function drawRunway(ctx, cam, time) {
  const w = RUNWAY.widthM / 2;
  const corners = [[0, -w], [RUNWAY.lengthM, -w], [RUNWAY.lengthM, w], [0, w]]
    .map(([x, z]) => project(cam, x, z, 42));
  if (corners.some((p) => !p)) return;
  poly(ctx, corners, '#3c4148');
  // Centreline dashes, threshold bars and the big 09 a pilot reads on final.
  ctx.fillStyle = '#f4f6f2';
  for (let x = 120; x < RUNWAY.lengthM - 60; x += 130) {
    const a = project(cam, x, -2.2, 43);
    const b = project(cam, x + 62, -2.2, 43);
    const c = project(cam, x + 62, 2.2, 43);
    const d = project(cam, x, 2.2, 43);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#f4f6f2');
  }
  for (let i = -3; i <= 3; i += 1) {
    if (i === 0) continue;
    const a = project(cam, 26, i * 6 - 1.8, 43);
    const b = project(cam, 96, i * 6 - 1.8, 43);
    const c = project(cam, 96, i * 6 + 1.8, 43);
    const d = project(cam, 26, i * 6 + 1.8, 43);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#ffffff');
  }
  const num = project(cam, 190, 0, 43);
  if (num && num.depth < 2600) {
    ctx.save();
    ctx.translate(num.x, num.y);
    ctx.font = `800 ${clamp(46 * num.scale, 10, 92)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText('09', 0, 0);
    ctx.restore();
  }
  // Edge lights blink amber; PAPI lights beside the threshold judge your glidepath.
  for (let x = 0; x <= RUNWAY.lengthM; x += 180) {
    for (const side of [-1, 1]) {
      const p = project(cam, x, side * (w + 5), 46);
      if (!p || p.depth > 4200) continue;
      ctx.fillStyle = Math.floor(time * 2 + x / 180) % 2 ? '#ffd166' : '#fff3c4';
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(2.6 * p.scale, 1, 5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const glide = cam.state.altFt - 42;
  const dist = Math.max(1, Math.hypot(cam.state.x, cam.state.z));
  const onPath = glide / (dist * 3.28);
  for (let i = 0; i < 4; i += 1) {
    const p = project(cam, 150, -(w + 26) - i * 9, 48);
    if (!p) continue;
    ctx.fillStyle = onPath > 0.055 - i * 0.012 ? '#ffffff' : '#e63946';
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(3.4 * p.scale, 1.4, 6), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRings(ctx, cam, state, time) {
  const sorted = [...state.rings].sort((a, b) => Math.hypot(b.x - state.x, b.z - state.z) - Math.hypot(a.x - state.x, a.z - state.z));
  for (const ring of sorted) {
    const p = project(cam, ring.x, ring.z, ring.y);
    if (!p || p.depth > 9000) continue;
    const r = ring.radiusM * p.scale;
    if (r < 3) continue;
    const isNext = ring.index === state.nextRing;
    const pulse = isNext ? 1 + Math.sin(time * 4) * 0.045 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.lineWidth = clamp(r * 0.09, 2, 16);
    ctx.strokeStyle = ring.taken ? 'rgba(110,220,150,0.4)' : isNext ? '#ffb703' : 'rgba(72,202,228,0.85)';
    ctx.shadowColor = isNext ? '#ffb703' : 'transparent';
    ctx.shadowBlur = isNext ? 26 : 0;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * pulse, r * 0.94 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Courier pennants around the hoop, and the ring's number for the brief.
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + time * (isNext ? 0.5 : 0.08);
      ctx.fillStyle = i % 2 ? '#e63946' : '#f8f9fa';
      ctx.beginPath();
      const fx = Math.cos(a) * r * pulse;
      const fy = Math.sin(a) * r * 0.94 * pulse;
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + clamp(r * 0.16, 3, 18), fy + clamp(r * 0.07, 2, 8));
      ctx.lineTo(fx, fy + clamp(r * 0.13, 3, 14));
      ctx.closePath();
      ctx.fill();
    }
    if (r > 26) {
      ctx.font = `800 ${clamp(r * 0.34, 12, 44)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = isNext ? '#fff3c4' : 'rgba(255,255,255,0.85)';
      ctx.fillText(String(ring.index + 1), 0, -r * pulse - 8);
    }
    ctx.restore();
  }
}

function drawProp(ctx, cam, prop, time) {
  const ground = prop.kind === 'cloud' ? prop.y : terrainHeightFt(prop.x, prop.z);
  const p = project(cam, prop.x, prop.z, ground);
  if (!p || p.depth > 8500) return;
  const s = prop.size * p.scale;
  if (s < 1.2 || p.x < -160 || p.x > cam.cx * 2 + 160) return;
  if (prop.kind === 'cloud') {
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const [ox, oy, rr] of [[0, 0, 0.5], [-0.42, 0.08, 0.36], [0.44, 0.06, 0.4], [0.1, -0.16, 0.34]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s, rr * s, rr * s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (prop.kind === 'boat') {
    ctx.fillStyle = prop.tone > 0.5 ? '#f1faee' : '#e63946';
    ctx.beginPath();
    ctx.moveTo(p.x - s * 0.5, p.y);
    ctx.lineTo(p.x + s * 0.5, p.y);
    ctx.lineTo(p.x + s * 0.3, p.y + s * 0.16);
    ctx.lineTo(p.x - s * 0.3, p.y + s * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1, s * 0.05);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - s * 0.85);
    ctx.lineTo(p.x + s * 0.42, p.y - s * 0.08);
    ctx.closePath();
    ctx.stroke();
    return;
  }
  if (prop.kind === 'house') {
    const w = s * 0.9;
    const h = s * 0.55;
    ctx.fillStyle = ['#f4e9d8', '#e8dcc8', '#dfe7dd', '#f2d8c9'][Math.floor(prop.tone * 4)];
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    ctx.fillStyle = ['#b5523c', '#8c5a44', '#5d6d7e', '#a03d2d'][Math.floor(prop.roof * 4)];
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.58, p.y - h);
    ctx.lineTo(p.x, p.y - h - s * 0.42);
    ctx.lineTo(p.x + w * 0.58, p.y - h);
    ctx.closePath();
    ctx.fill();
    if (s > 16) {
      ctx.fillStyle = 'rgba(255,214,120,0.95)';
      ctx.fillRect(p.x - w * 0.28, p.y - h * 0.66, w * 0.16, h * 0.3);
      ctx.fillRect(p.x + w * 0.14, p.y - h * 0.66, w * 0.16, h * 0.3);
    }
    return;
  }
  // Pines and round trees: trunk, then layered canopy in two greens.
  ctx.strokeStyle = '#5b4232';
  ctx.lineWidth = Math.max(1, s * 0.07);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x, p.y - s * 0.4);
  ctx.stroke();
  if (prop.kind === 'pine') {
    ctx.fillStyle = prop.tone > 0.5 ? '#2d5a3d' : '#35684a';
    for (let i = 0; i < 3; i += 1) {
      const w = s * (0.52 - i * 0.13);
      const base = p.y - s * (0.32 + i * 0.3);
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, base);
      ctx.lineTo(p.x, base - s * 0.48);
      ctx.lineTo(p.x + w / 2, base);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = prop.tone > 0.5 ? '#4e8a4c' : '#5da354';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - s * 0.72, s * 0.42, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(p.x - s * 0.14, p.y - s * 0.9, s * 0.2, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLandmarks(ctx, cam, time) {
  for (const mark of LANDMARKS) {
    const ground = terrainHeightFt(mark.x, mark.z);
    const p = project(cam, mark.x, mark.z, ground);
    if (!p || p.depth > 9000) continue;
    const s = p.scale;
    if (mark.kind === 'lighthouse') {
      const h = 190 * s;
      const w = 34 * s;
      if (h < 6) continue;
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = i % 2 ? '#e63946' : '#f8f9fa';
        const y0 = p.y - (h / 5) * (i + 1);
        ctx.fillRect(p.x - w / 2 + i * s * 1.2, y0, w - i * s * 2.4, h / 5);
      }
      ctx.fillStyle = '#243447';
      ctx.fillRect(p.x - w * 0.34, p.y - h - 22 * s, w * 0.68, 24 * s);
      const beam = 0.5 + 0.5 * Math.sin(time * 1.4);
      ctx.fillStyle = `rgba(255,240,170,${0.25 + beam * 0.5})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - h - 10 * s, Math.max(2, 9 * s), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,240,170,${0.05 + beam * 0.1})`;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h - 10 * s);
      ctx.lineTo(p.x + 900 * s, p.y - h - 120 * s);
      ctx.lineTo(p.x + 900 * s, p.y - h + 60 * s);
      ctx.closePath();
      ctx.fill();
    } else if (mark.kind === 'tower' || mark.kind === 'hangar') {
      const w = (mark.kind === 'tower' ? 60 : 190) * s;
      const h = (mark.kind === 'tower' ? 150 : 62) * s;
      if (h < 5) continue;
      ctx.fillStyle = mark.kind === 'tower' ? '#e9e2d0' : '#7d8a96';
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = '#31556e';
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.56, p.y - h);
      ctx.lineTo(p.x, p.y - h - h * 0.34);
      ctx.lineTo(p.x + w * 0.56, p.y - h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,214,120,0.95)';
      ctx.fillRect(p.x - w * 0.3, p.y - h * 0.72, w * 0.6, h * 0.3);
    } else if (mark.kind === 'windsock') {
      const h = 52 * s;
      if (h < 5) continue;
      ctx.strokeStyle = '#e8ecef';
      ctx.lineWidth = Math.max(1, 2.4 * s);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y - h);
      ctx.stroke();
      ctx.fillStyle = '#f4842c';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - h);
      ctx.lineTo(p.x + 44 * s, p.y - h + 7 * s + Math.sin(time * 5) * 2 * s);
      ctx.lineTo(p.x, p.y - h + 13 * s);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// The Postbird herself, drawn big in the chase frame: cream fuselage, teal cheatline,
// red wingtips, glass canopy, blurred prop and lit nav lights.
export function drawAircraft(ctx, width, height, state, time) {
  const cx = width / 2;
  const cy = height * 0.68 + state.pitchDeg * height * 0.004;
  const u = Math.min(width, height) / 100;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((state.bankDeg * Math.PI) / 180 * 0.82);
  // Wings behind the fuselage, dihedral lifting the tips.
  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * u * 2, -u * 1.2);
    ctx.lineTo(side * u * 30, -u * 6.4);
    ctx.lineTo(side * u * 31.5, -u * 3.4);
    ctx.lineTo(side * u * 3, u * 2.6);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, -u * 7, 0, u * 3);
    grad.addColorStop(0, '#fdf6e3');
    grad.addColorStop(1, '#d9c9a3');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.fillStyle = '#d64541';
    ctx.beginPath();
    ctx.moveTo(side * u * 26.5, -u * 5.6);
    ctx.lineTo(side * u * 30, -u * 6.4);
    ctx.lineTo(side * u * 31.5, -u * 3.4);
    ctx.lineTo(side * u * 27.5, -u * 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = side < 0 ? '#ff4757' : '#2ed573';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(side * u * 30.6, -u * 4.8, u * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  wing(-1);
  wing(1);
  // Tailplane and fin with the courier stripe.
  ctx.fillStyle = '#e9dcc0';
  ctx.beginPath();
  ctx.moveTo(-u * 11, u * 8.6);
  ctx.lineTo(u * 11, u * 8.6);
  ctx.lineTo(u * 9, u * 11.4);
  ctx.lineTo(-u * 9, u * 11.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#177e89';
  ctx.beginPath();
  ctx.moveTo(-u * 1.1, u * 3);
  ctx.lineTo(u * 1.1, u * 3);
  ctx.lineTo(u * 2.6, u * 11);
  ctx.lineTo(-u * 2.6, u * 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(-u * 1.5, u * 6.4, u * 3, u * 1.1);
  // Fuselage, cheatline and canopy glass with a sky reflection.
  const body = ctx.createLinearGradient(-u * 5, 0, u * 5, 0);
  body.addColorStop(0, '#c9b48c');
  body.addColorStop(0.5, '#fdf6e3');
  body.addColorStop(1, '#b7a37e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, u * 2.4, u * 4.6, u * 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#177e89';
  ctx.beginPath();
  ctx.ellipse(0, u * 4.6, u * 4.65, u * 2.1, 0, 0, Math.PI);
  ctx.fill();
  const glass = ctx.createLinearGradient(0, -u * 8, 0, u * 2);
  glass.addColorStop(0, '#bfe9f5');
  glass.addColorStop(0.55, '#3d7ea6');
  glass.addColorStop(1, '#1d4e63');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -u * 3.4, u * 3.1, u * 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-u * 1.2, -u * 5.6, u * 0.9, u * 2.6, -0.35, 0, Math.PI * 2);
  ctx.fill();
  // Propeller blur and spinner ahead of the nose.
  ctx.fillStyle = `rgba(240,244,248,${0.16 + state.throttle * 0.2})`;
  ctx.beginPath();
  ctx.ellipse(0, -u * 9.6, u * 10.5, u * 1.5, Math.sin(state.propAngle) * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,64,72,0.28)';
  ctx.lineWidth = u * 0.5;
  ctx.beginPath();
  ctx.ellipse(0, -u * 9.6, u * 10.5, u * 1.5, Math.sin(state.propAngle) * 0.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#d64541';
  ctx.beginPath();
  ctx.ellipse(0, -u * 9.4, u * 1.5, u * 2.1, 0, 0, Math.PI * 2);
  ctx.fill();
  if (state.gearDown) {
    ctx.strokeStyle = '#3c4148';
    ctx.lineWidth = u * 0.8;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * u * 3.4, u * 5);
      ctx.lineTo(side * u * 5.4, u * 10.6);
      ctx.stroke();
      ctx.fillStyle = '#22262b';
      ctx.beginPath();
      ctx.ellipse(side * u * 5.6, u * 11.6, u * 1.5, u * 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.missionIndex === 1 && !state.sackDropped) {
    ctx.fillStyle = '#a9743f';
    ctx.beginPath();
    ctx.ellipse(0, u * 8.8, u * 2.6, u * 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4e9d8';
    ctx.font = `700 ${u * 2.4}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✉', 0, u * 9.7);
  }
  ctx.restore();
  // Ground shadow: the pilot's height cue on final.
  const ground = terrainHeightFt(state.x, state.z);
  const agl = Math.max(0, state.altFt - ground);
  if (agl < 900) {
    ctx.fillStyle = `rgba(20,40,30,${0.34 * (1 - agl / 900)})`;
    ctx.beginPath();
    ctx.ellipse(cx + u * 4, height * 0.9, u * (16 - agl / 90), u * 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

// Cockpit view: windshield posts, glareshield and the nose, instruments drawn by hud.js.
export function drawCockpitFrame(ctx, width, height, state) {
  const u = Math.min(width, height) / 100;
  ctx.fillStyle = '#20262e';
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.72);
  ctx.quadraticCurveTo(width / 2, height * 0.6, width, height * 0.72);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.72, u * 9, u * 4.6, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#177e89';
  ctx.fillRect(width / 2 - u * 9, height * 0.715, u * 18, u * 0.9);
  ctx.strokeStyle = '#141a21';
  ctx.lineWidth = u * 1.7;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(width / 2 + side * width * 0.5, height);
    ctx.lineTo(width / 2 + side * width * 0.31, height * 0.1);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(width / 2, height * 0.68);
  ctx.lineTo(width / 2, height * 0.08);
  ctx.stroke();
  ctx.fillStyle = `rgba(240,244,248,${0.14 + state.throttle * 0.18})`;
  ctx.beginPath();
  ctx.ellipse(width / 2, height * 0.66, u * 15, u * 1.7, Math.sin(state.propAngle) * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

export function drawScene(ctx, width, height, state, props, time) {
  const palette = PALETTES[state.missionIndex] ?? PALETTES[0];
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.62);
  sky.addColorStop(0, palette.skyTop);
  sky.addColorStop(0.55, palette.skyMid);
  sky.addColorStop(1, palette.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Sun with a soft halo, low in the east for the dusk sortie.
  const sunX = width * (state.missionIndex === 2 ? 0.78 : 0.82);
  const sunY = height * (state.missionIndex === 2 ? 0.3 : 0.16);
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, height * 0.34);
  halo.addColorStop(0, palette.sun);
  halo.addColorStop(0.18, 'rgba(255,243,196,0.55)');
  halo.addColorStop(1, 'rgba(255,243,196,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height * 0.7);
  ctx.fillStyle = palette.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, height * 0.035, 0, Math.PI * 2);
  ctx.fill();

  const cam = makeCamera(state, width, height);
  drawTerrain(ctx, cam, width, height, palette);
  drawRunway(ctx, cam, time);
  const visible = props
    .map((prop) => ({ prop, d: Math.hypot(prop.x - state.x, prop.z - state.z) }))
    .filter((v) => v.d < 9000)
    .sort((a, b) => b.d - a.d);
  for (const v of visible) drawProp(ctx, cam, v.prop, time);
  drawLandmarks(ctx, cam, time);
  drawRings(ctx, cam, state, time);
  if (state.view === 'chase') drawAircraft(ctx, width, height, state, time);
  else drawCockpitFrame(ctx, width, height, state);
  // Gentle vignette keeps the eye on the aeroplane and the ring ahead.
  const vig = ctx.createRadialGradient(width / 2, height / 2, height * 0.42, width / 2, height / 2, height * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,20,30,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}
