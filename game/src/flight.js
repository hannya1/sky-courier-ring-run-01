// The Postbird's flight model: throttle, pitch, bank, rudder, flaps, gear, fuel,
// stall, wind drift, ring scoring and landing judgement. Arcade-honest: speed bleeds
// in a climb, turns need bank, and a heavy arrival bends the aeroplane.
import { BAY, PLANE, SCORE, clamp, lerp, wrapDeg } from './config.js';
import { buildCourse, isWater, onRunway, terrainHeightFt } from './world.js';

export const PHASE = { TITLE: 'title', BRIEF: 'brief', FLYING: 'flying', LANDED: 'landed', CRASHED: 'crashed', PAUSED: 'paused' };

export function newSortie(missionIndex) {
  return {
    phase: PHASE.BRIEF,
    missionIndex,
    // Parked on the threshold of runway 09, engine idling, brakes set.
    x: 60, z: 0, altFt: BAY.fieldElevationFt + 6,
    headingDeg: 90, pitchDeg: 0, bankDeg: 0,
    speedKt: 0, verticalFpm: 0, throttle: 0,
    flaps: false, gearDown: true, brakes: true,
    fuelMin: PLANE.fuelMinutes, hull: PLANE.hull,
    rings: buildCourse(missionIndex), nextRing: 0,
    score: 0, elapsed: 0, message: '', messageUntil: 0,
    stall: false, airborne: false, sackDropped: false, sackScore: 0,
    landingGrade: '', view: 'chase', propAngle: 0,
  };
}

function say(state, text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = state.elapsed + seconds;
}

export function startTakeoff(state) {
  if (state.phase !== PHASE.BRIEF) return;
  state.phase = PHASE.FLYING;
  state.brakes = false;
  say(state, 'Cleared for takeoff, runway 09. Wind 315 at 7. Good hunting, courier.');
}

function checkRing(state) {
  const ring = state.rings[state.nextRing];
  if (!ring) return;
  const dx = state.x - ring.x;
  const dz = state.z - ring.z;
  const dyM = (state.altFt - ring.y) * 0.3048;
  const dist = Math.hypot(dx, dz, dyM);
  if (dist < ring.radiusM) {
    ring.taken = true;
    ring.centred = dist < ring.radiusM * 0.42;
    const points = ring.centred ? SCORE.ringCentred : SCORE.ring;
    state.score += points;
    state.nextRing += 1;
    say(state, ring.centred
      ? `Dead centre! +${points}. ${state.rings.length - state.nextRing} rings to go.`
      : `Through the ring +${points}. ${state.rings.length - state.nextRing} to go.`);
    if (state.nextRing >= state.rings.length) {
      say(state, 'All rings threaded. Bring her home to runway 09, gear down, gentle hands.', 5);
    }
  }
}

function judgeLanding(state, sinkFpm) {
  const aligned = Math.abs(wrapDeg(state.headingDeg) - 90) < 14 || Math.abs(wrapDeg(state.headingDeg) - 270) < 14;
  if (!state.gearDown) {
    state.hull -= 55;
    state.landingGrade = 'Belly landing — the Postbird will need a new underside.';
  } else if (sinkFpm > 750 || state.speedKt > 105) {
    state.hull -= 38;
    state.landingGrade = 'Heavy arrival. The gear held, barely.';
  } else if (sinkFpm > 420) {
    state.score += SCORE.firmLanding;
    state.landingGrade = `Firm but fair touchdown +${SCORE.firmLanding}.`;
  } else {
    state.score += SCORE.smoothLanding;
    state.landingGrade = `Greased it on. Smooth landing +${SCORE.smoothLanding}.`;
  }
  if (!aligned) state.landingGrade += ' (Cross-runway, though — the tower noticed.)';
  state.score += Math.round(state.fuelMin * SCORE.fuelBonusPerMinute + state.hull * SCORE.hullBonusPerPoint);
  state.phase = state.hull <= 0 ? PHASE.CRASHED : PHASE.LANDED;
}

// One simulation step. `input` is the pilot's hands: -1..1 axes plus toggles already
// applied by the input module. Returns event names for sound and screen shake.
export function stepFlight(state, input, dt) {
  const events = [];
  if (state.phase !== PHASE.FLYING) return events;
  state.elapsed += dt;
  state.propAngle += dt * (4 + state.throttle * 46);

  // Throttle and energy: the engine pulls toward a throttle-set speed, gravity taxes
  // a climb and pays a descent, flaps and gear add drag you can feel.
  state.throttle = clamp(state.throttle + input.throttle * dt * 0.55, 0, 1);
  const targetKt = state.throttle * PLANE.maxSpeedKt;
  const dragKt = (state.flaps ? 9 : 0) + (state.gearDown ? 6 : 0) + (input.brake ? 26 : 0);
  state.speedKt += (targetKt - dragKt - state.speedKt) * Math.min(1, dt * 0.55);
  state.speedKt -= Math.sin((state.pitchDeg * Math.PI) / 180) * dt * 26;
  state.speedKt = clamp(state.speedKt, 0, PLANE.maxSpeedKt + 24);

  // Pitch and bank answer slower at low speed, which is exactly when you want them.
  const authority = clamp(state.speedKt / 95, 0.25, 1.15);
  state.pitchDeg = clamp(lerp(state.pitchDeg, input.pitch * 17, Math.min(1, dt * 2.6 * authority)), -22, 20);
  state.bankDeg = clamp(lerp(state.bankDeg, input.roll * 46, Math.min(1, dt * 2.2 * authority)), -58, 58);
  const turnRate = (state.bankDeg / 46) * PLANE.turnDegPerSec * authority + input.yaw * 7;
  if (state.airborne) state.headingDeg = wrapDeg(state.headingDeg + turnRate * dt);
  else state.headingDeg = wrapDeg(state.headingDeg + input.yaw * 12 * dt * clamp(state.speedKt / 30, 0, 1));

  // Lift, stall and the vertical story.
  const stallKt = PLANE.stallKt - (state.flaps ? 8 : 0);
  state.stall = state.airborne && state.speedKt < stallKt;
  let climbFpm = Math.sin((state.pitchDeg * Math.PI) / 180) * state.speedKt * 88;
  if (state.stall) climbFpm -= 950;
  if (!state.airborne) climbFpm = state.speedKt > stallKt + 6 && state.pitchDeg > 4 ? 620 : 0;
  state.verticalFpm = lerp(state.verticalFpm, climbFpm, Math.min(1, dt * 2.4));
  state.altFt += (state.verticalFpm / 60) * dt;
  state.altFt = Math.min(state.altFt, BAY.ceilingFt);

  // Move over the bay, with the crosswind quietly pushing you off the line.
  const rad = (state.headingDeg * Math.PI) / 180;
  const speedMps = state.speedKt * 0.5144;
  const windRad = ((BAY.windFromDeg + 180) * Math.PI) / 180;
  const windMps = state.airborne ? BAY.windKt * 0.5144 : 0;
  state.x += (Math.sin(rad) * speedMps + Math.sin(windRad) * windMps) * dt;
  state.z += (Math.cos(rad) * speedMps + Math.cos(windRad) * windMps) * dt;

  // Fuel burns with throttle; an empty tank turns the sortie into a glide home.
  state.fuelMin = Math.max(0, state.fuelMin - (dt / 60) * (0.35 + state.throttle * 1.15));
  if (state.fuelMin === 0 && state.throttle > 0) {
    state.throttle = 0;
    say(state, 'Tank dry — engine quiet. Glide her home, courier.', 5);
    events.push('fuel-empty');
  }

  const groundFt = terrainHeightFt(state.x, state.z);
  const wasAirborne = state.airborne;
  if (!wasAirborne && state.altFt > groundFt + 14 && state.speedKt > stallKt) {
    state.airborne = true;
    say(state, 'Airborne. Gear up with G when you are ready, first ring ahead.');
    events.push('liftoff');
  }

  if (state.airborne && state.altFt <= groundFt + 6) {
    const sink = -state.verticalFpm;
    if (onRunway(state.x, state.z) && state.nextRing >= state.rings.length) {
      state.altFt = groundFt + 6;
      state.airborne = false;
      judgeLanding(state, sink);
      events.push('landed');
    } else if (onRunway(state.x, state.z) && sink < 500 && state.gearDown) {
      state.altFt = groundFt + 6;
      state.airborne = false;
      say(state, 'Touch-and-go! Rings still waiting — throttle up and climb out.');
      events.push('touch-go');
    } else {
      state.hull = 0;
      state.phase = PHASE.CRASHED;
      state.landingGrade = isWater(state.x, state.z)
        ? 'Ditched in Kala Bay. The mail is soggy; the courier swims.'
        : 'Into the terrain. The Postbird folds a wing and stops.';
      events.push('crashed');
    }
  }
  if (!state.airborne) state.altFt = Math.max(state.altFt, groundFt + 6);

  const before = state.nextRing;
  checkRing(state);
  if (state.nextRing > before) events.push('ring');
  if (state.stall && Math.floor(state.elapsed * 2) !== Math.floor((state.elapsed - dt) * 2)) events.push('stall');
  return events;
}

export function dropSack(state) {
  if (state.phase !== PHASE.FLYING || state.sackDropped || state.missionIndex !== 1) return null;
  state.sackDropped = true;
  const light = { x: 3400, z: -1750 };
  const miss = Math.hypot(state.x - light.x, state.z - light.z);
  state.sackScore = miss < 260 ? 500 : miss < 600 ? 250 : 60;
  state.score += state.sackScore;
  say(state, miss < 260
    ? `Mail sack lands on the lighthouse jetty! +${state.sackScore}`
    : `Sack away — ${Math.round(miss)} m from the jetty. +${state.sackScore}`);
  return 'sack';
}

export function sortieReport(state) {
  const rings = `${state.nextRing}/${state.rings.length} rings`;
  const time = `${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`;
  return { rings, time, score: state.score, grade: state.landingGrade };
}
