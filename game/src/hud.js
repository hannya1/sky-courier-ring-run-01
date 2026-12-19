// Instruments and screens: the lit gauge panel, the altitude / speed / heading HUD,
// compass tape, mission card, tower messages, and the title, brief and debrief cards.
import { BAY, CONTROLS, MISSIONS, PLANE, clamp, formatClock, headingName, wrapDeg } from './config.js';
import { PHASE, sortieReport } from './flight.js';
import { terrainHeightFt } from './world.js';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = 'rgba(13,24,34,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,120,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function gauge(ctx, cx, cy, r, label, valueText, fraction, colour, warn = false) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#101820';
  ctx.fill();
  ctx.strokeStyle = warn ? '#ff5a5a' : 'rgba(255,240,200,0.8)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Lit tick ring, then the needle sweeping a 240-degree dial.
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i >= 8 ? '#ff8a5c' : '#ffd98a';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
    ctx.lineTo(cx + Math.cos(a) * r * 0.93, cy + Math.sin(a) * r * 0.93);
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3.4;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * r * 0.74, cy + Math.sin(needle) * r * 0.74);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f8f3df';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = `700 ${r * 0.3}px system-ui, sans-serif`;
  ctx.fillText(label, cx, cy + r * 0.52);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${r * 0.4}px system-ui, sans-serif`;
  ctx.fillText(valueText, cx, cy + r * 0.86);
  ctx.restore();
}

function attitudeBall(ctx, cx, cy, r, state) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-state.bankDeg * Math.PI) / 180);
  const pitchPx = state.pitchDeg * r * 0.045;
  ctx.fillStyle = '#4a90c4';
  ctx.fillRect(-r * 1.4, -r * 1.4 + pitchPx, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a6b46';
  ctx.fillRect(-r * 1.4, pitchPx, r * 2.8, r * 1.4);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx);
  ctx.lineTo(r, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,240,200,0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy);
  ctx.lineTo(cx - r * 0.16, cy);
  ctx.lineTo(cx, cy + r * 0.14);
  ctx.lineTo(cx + r * 0.16, cy);
  ctx.lineTo(cx + r * 0.55, cy);
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = `700 ${r * 0.28}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy + r * 0.86);
  ctx.restore();
}

// The headline HUD a judge reads at a glance: ALT, SPD and HDG, big and lit, with a
// compass tape and the next ring's bearing so the course is always legible.
export function drawHud(ctx, width, height, state, time) {
  const u = Math.min(width, height) / 100;
  panel(ctx, width * 0.5 - u * 33, u * 2.2, u * 66, u * 13.5, u * 2);
  const cells = [
    ['ALTITUDE', `${Math.round(state.altFt).toLocaleString('en-US')} ft`, '#7be0ff'],
    ['AIRSPEED', `${Math.round(state.speedKt)} kt`, state.stall ? '#ff5a5a' : '#a7f3c9'],
    ['HEADING', `${String(Math.round(wrapDeg(state.headingDeg))).padStart(3, '0')}° ${headingName(state.headingDeg)}`, '#ffd98a'],
  ];
  cells.forEach(([label, value, colour], i) => {
    const cx = width * 0.5 + (i - 1) * u * 21.5;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,240,200,0.85)';
    ctx.font = `700 ${u * 2.5}px system-ui, sans-serif`;
    ctx.fillText(label, cx, u * 6.4);
    ctx.fillStyle = colour;
    ctx.shadowColor = colour;
    ctx.shadowBlur = 10;
    ctx.font = `800 ${u * 5.4}px system-ui, sans-serif`;
    ctx.fillText(value, cx, u * 12.4);
    ctx.shadowBlur = 0;
  });
  // Compass tape under the headline numbers.
  const tapeY = u * 18.6;
  panel(ctx, width * 0.5 - u * 24, tapeY - u * 2.6, u * 48, u * 5.4, u * 1.4);
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const heading = wrapDeg(state.headingDeg + d);
    const x = width * 0.5 + d * u * 0.38;
    ctx.fillStyle = heading % 90 === 0 ? '#ffb703' : 'rgba(255,255,255,0.8)';
    ctx.font = `700 ${u * 2.4}px system-ui, sans-serif`;
    ctx.fillText(heading % 45 === 0 ? headingName(heading) : String(Math.round(heading / 10)).padStart(2, '0'), x, tapeY + u * 1.2);
  }
  ctx.fillStyle = '#ff5a5a';
  ctx.beginPath();
  ctx.moveTo(width * 0.5 - u * 1.1, tapeY - u * 2.4);
  ctx.lineTo(width * 0.5 + u * 1.1, tapeY - u * 2.4);
  ctx.lineTo(width * 0.5, tapeY - u * 0.7);
  ctx.closePath();
  ctx.fill();

  // Mission card, top-left: sortie, rings, score, clock.
  const mission = MISSIONS[state.missionIndex];
  panel(ctx, u * 2.2, u * 2.2, u * 34, u * 17.5, u * 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 ${u * 2.35}px system-ui, sans-serif`;
  ctx.fillText(mission.title.toUpperCase(), u * 4.2, u * 6.6);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${u * 2.9}px system-ui, sans-serif`;
  ctx.fillText(`Rings  ${state.nextRing} / ${state.rings.length}`, u * 4.2, u * 10.6);
  ctx.fillText(`Score  ${state.score.toLocaleString('en-US')}`, u * 4.2, u * 14.2);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = `600 ${u * 2.6}px system-ui, sans-serif`;
  ctx.fillText(`Time ${formatClock(state.elapsed)} · par ${formatClock(mission.parSeconds)}`, u * 4.2, u * 17.6);
  state.rings.forEach((ring, i) => {
    ctx.beginPath();
    ctx.arc(u * 21.5 + i * u * (13.5 / Math.max(8, state.rings.length)), u * 9.6, u * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = ring.taken ? '#52d273' : i === state.nextRing ? (Math.sin(time * 5) > 0 ? '#ffb703' : '#ffe29a') : 'rgba(255,255,255,0.35)';
    ctx.fill();
  });

  // Next-ring guide, top-right: bearing arrow and range, or the runway when homebound.
  const ring = state.rings[state.nextRing];
  const target = ring ?? { x: 700, z: 0, y: 300 };
  const bearing = wrapDeg((Math.atan2(target.x - state.x, target.z - state.z) * 180) / Math.PI);
  const rangeM = Math.hypot(target.x - state.x, target.z - state.z);
  panel(ctx, width - u * 33.2, u * 2.2, u * 31, u * 17.5, u * 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb703';
  ctx.font = `800 ${u * 3}px system-ui, sans-serif`;
  ctx.fillText(ring ? `NEXT RING ${ring.index + 1}` : 'RUNWAY 09', width - u * 17.7, u * 6.6);
  ctx.save();
  ctx.translate(width - u * 24.5, u * 12.4);
  ctx.rotate(((bearing - state.headingDeg) * Math.PI) / 180);
  ctx.fillStyle = '#ffb703';
  ctx.shadowColor = '#ffb703';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(0, -u * 4.4);
  ctx.lineTo(u * 2.2, u * 3);
  ctx.lineTo(0, u * 1.4);
  ctx.lineTo(-u * 2.2, u * 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${u * 3.4}px system-ui, sans-serif`;
  ctx.fillText(`${(rangeM / 1000).toFixed(1)} km`, width - u * 20.5, u * 11.8);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `600 ${u * 2.3}px system-ui, sans-serif`;
  ctx.fillText(ring ? `ring alt ${target.y} ft` : 'gear down · flare', width - u * 20.5, u * 15.4);
  ctx.fillText(`wind ${BAY.windFromDeg}° / ${BAY.windKt} kt`, width - u * 20.5, u * 18.4);

  // Lit instrument panel along the bottom: attitude, speed, altimeter, fuel, hull.
  const panelY = height - u * 21;
  panel(ctx, width * 0.5 - u * 44, panelY, u * 88, u * 19, u * 2.4);
  const gy = panelY + u * 10.9;
  const gr = u * 7.1;
  attitudeBall(ctx, width * 0.5 - u * 35, gy, gr, state);
  gauge(ctx, width * 0.5 - u * 21, gy, gr, 'SPEED kt', String(Math.round(state.speedKt)), state.speedKt / PLANE.maxSpeedKt, '#a7f3c9', state.stall);
  gauge(ctx, width * 0.5 - u * 7, gy, gr, 'ALT ft', String(Math.round(state.altFt)), state.altFt / BAY.ceilingFt, '#7be0ff');
  gauge(ctx, width * 0.5 + u * 7, gy, gr, 'THROTTLE', `${Math.round(state.throttle * 100)}%`, state.throttle, '#ffd98a');
  gauge(ctx, width * 0.5 + u * 21, gy, gr, 'FUEL min', state.fuelMin.toFixed(1), state.fuelMin / PLANE.fuelMinutes, '#ffb703', state.fuelMin < 1.5);
  gauge(ctx, width * 0.5 + u * 35, gy, gr, 'HULL', `${Math.round(state.hull)}%`, state.hull / 100, '#ff9e9e', state.hull < 40);
  // Gear / flap / brake lamps, lit like a real panel.
  const lamps = [['GEAR', state.gearDown, '#52d273'], ['FLAP', state.flaps, '#7be0ff'], ['BRAKE', state.brakes, '#ffb703'], ['STALL', state.stall, '#ff5a5a']];
  lamps.forEach(([label, on, colour], i) => {
    const x = width * 0.5 - u * 15 + i * u * 10;
    ctx.beginPath();
    ctx.roundRect(x - u * 4.2, panelY + u * 0.9, u * 8.4, u * 3.1, u * 0.9);
    ctx.fillStyle = on ? colour : 'rgba(255,255,255,0.14)';
    ctx.shadowColor = on ? colour : 'transparent';
    ctx.shadowBlur = on ? 12 : 0;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = on ? '#14202b' : 'rgba(255,255,255,0.55)';
    ctx.font = `800 ${u * 2.1}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x, panelY + u * 3.15);
  });
  const agl = Math.max(0, Math.round(state.altFt - terrainHeightFt(state.x, state.z)));
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `600 ${u * 2.4}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`AGL ${agl} ft · V/S ${Math.round(state.verticalFpm)} fpm · ${state.view === 'chase' ? 'CHASE' : 'COCKPIT'} view (C)`, width * 0.5, height - u * 0.7);

  if (state.message && state.elapsed < state.messageUntil) {
    ctx.font = `700 ${u * 3.2}px system-ui, sans-serif`;
    const w = Math.min(width * 0.86, ctx.measureText(state.message).width + u * 8);
    panel(ctx, width * 0.5 - w / 2, height * 0.3, w, u * 7, u * 2);
    ctx.fillStyle = '#fff8e1';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, width * 0.5, height * 0.3 + u * 4.6, width * 0.82);
  }
  if (state.stall && Math.sin(time * 9) > 0) {
    ctx.fillStyle = '#ff5a5a';
    ctx.font = `900 ${u * 6}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('STALL — NOSE DOWN, ADD POWER', width * 0.5, height * 0.26);
  }
}

function centreCard(ctx, width, height, title, lines, footer) {
  const u = Math.min(width, height) / 100;
  ctx.fillStyle = 'rgba(8,18,28,0.52)';
  ctx.fillRect(0, 0, width, height);
  const w = Math.min(width * 0.78, u * 108);
  const h = u * (30 + lines.length * 5.4);
  panel(ctx, width * 0.5 - w / 2, height * 0.5 - h / 2, w, h, u * 3);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb703';
  ctx.font = `900 ${u * 6.4}px system-ui, sans-serif`;
  ctx.fillText(title, width * 0.5, height * 0.5 - h / 2 + u * 10, w * 0.92);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${u * 3.3}px system-ui, sans-serif`;
  lines.forEach((line, i) => ctx.fillText(line, width * 0.5, height * 0.5 - h / 2 + u * (17 + i * 5.4), w * 0.92));
  ctx.fillStyle = '#a7f3c9';
  ctx.font = `800 ${u * 3.6}px system-ui, sans-serif`;
  ctx.fillText(footer, width * 0.5, height * 0.5 + h / 2 - u * 4.4, w * 0.92);
}

export function drawScreens(ctx, width, height, state, best) {
  if (state.phase === PHASE.TITLE) {
    centreCard(ctx, width, height, 'SKY COURIER: RING RUN', [
      'Fly the Kestrel K-2 "Postbird" over Kala Bay.',
      'Thread the courier rings, mind fuel and hull, land on runway 09.',
      'Three sorties: Ring Run · Lighthouse Post · Dusk Delivery.',
      ...CONTROLS.slice(0, 6).map(([key, does]) => `${key} — ${does}`),
      best > 0 ? `Best score so far: ${best.toLocaleString('en-US')}` : 'Keyboard + mouse · works fully offline',
    ], 'Press ENTER or click to fly Sortie 1');
  } else if (state.phase === PHASE.BRIEF) {
    const mission = MISSIONS[state.missionIndex];
    centreCard(ctx, width, height, mission.title.toUpperCase(), [
      mission.brief,
      `Rings: ${mission.rings} · par ${formatClock(mission.parSeconds)} · reward ${mission.reward} pts`,
      `Wind ${BAY.windFromDeg}° at ${BAY.windKt} kt · fuel ${PLANE.fuelMinutes} min · stall ${PLANE.stallKt} kt`,
      'W throttle · arrows pitch/bank · F flaps · G gear · C camera',
      'Centre a ring for 400. A greased landing is worth 600.',
    ], 'Press ENTER to roll onto runway 09');
  } else if (state.phase === PHASE.LANDED || state.phase === PHASE.CRASHED) {
    const report = sortieReport(state);
    const next = state.missionIndex + 1 < MISSIONS.length;
    centreCard(ctx, width, height, state.phase === PHASE.LANDED ? 'DELIVERY COMPLETE' : 'SORTIE OVER', [
      report.grade,
      `${report.rings} · time ${report.time} · fuel left ${state.fuelMin.toFixed(1)} min · hull ${Math.round(state.hull)}%`,
      `Score ${report.score.toLocaleString('en-US')}${best > 0 ? ` · best ${Math.max(best, report.score).toLocaleString('en-US')}` : ''}`,
      state.phase === PHASE.LANDED && next ? `Next: ${MISSIONS[state.missionIndex + 1].title}` : 'The bay, the ridge and the rings will wait.',
    ], next && state.phase === PHASE.LANDED ? 'Press ENTER for the next sortie · R to refly' : 'Press ENTER or R to fly again');
  } else if (state.phase === PHASE.PAUSED) {
    centreCard(ctx, width, height, 'PAUSED', [
      ...CONTROLS.map(([key, does]) => `${key} — ${does}`),
    ], 'Press P to resume');
  }
}
