// Screenshot scenes behind ?shot=cover|rings|cockpit|dusk. Each one puts the real
// sortie in a real flying state — same flight model values, same renderer, same HUD —
// so the cover shows exactly what a player sees on final, rings and instruments lit.
import { PHASE, newSortie } from './flight.js';

function flying(missionIndex, patch) {
  const state = newSortie(missionIndex);
  Object.assign(state, {
    phase: PHASE.FLYING,
    airborne: true,
    brakes: false,
    gearDown: true,
    throttle: 0.72,
    speedKt: 104,
    verticalFpm: -240,
    elapsed: 96,
    score: 1150,
    fuelMin: 6.4,
    hull: 96,
    message: '',
  }, patch);
  return state;
}

// Cover: on final for runway 09, Postbird in frame, runway and threshold ahead,
// first rings beyond, altitude / speed / heading on the HUD, gauges lit.
export function stageShot(name) {
  if (name === 'rings') {
    const state = flying(0, {
      x: 3950, z: -980, altFt: 1080, headingDeg: 118, bankDeg: 24, pitchDeg: 3,
      speedKt: 121, throttle: 0.8, verticalFpm: 420, nextRing: 2, score: 650, elapsed: 74,
      message: 'Through the ring +250. 6 to go.', messageUntil: 200,
    });
    state.rings[0].taken = true;
    state.rings[1].taken = true;
    state.rings[1].centred = true;
    return state;
  }
  if (name === 'cockpit') {
    const state = flying(1, {
      x: 2350, z: -760, altFt: 520, headingDeg: 112, bankDeg: -9, pitchDeg: -2,
      speedKt: 96, throttle: 0.64, verticalFpm: -180, nextRing: 1, score: 400, elapsed: 58,
      view: 'cockpit', flaps: true,
      message: 'Kala Light ahead — sack ready on Space.', messageUntil: 200,
    });
    state.rings[0].taken = true;
    return state;
  }
  if (name === 'dusk') {
    const state = flying(2, {
      x: 4600, z: 1750, altFt: 1680, headingDeg: 70, bankDeg: -14, pitchDeg: 4,
      speedKt: 126, throttle: 0.84, verticalFpm: 560, nextRing: 3, score: 1500, elapsed: 142,
      fuelMin: 4.8,
      message: 'Dead centre! +400. 7 rings to go.', messageUntil: 200,
    });
    state.rings[0].taken = true;
    state.rings[1].taken = true;
    state.rings[2].taken = true;
    state.rings[2].centred = true;
    return state;
  }
  // cover (and the title backdrop): short final, everything the brief asks for.
  const state = flying(0, {
    x: -270, z: 24, altFt: 215, headingDeg: 90, bankDeg: 3, pitchDeg: -3,
    speedKt: 80, throttle: 0.42, verticalFpm: -360, nextRing: 8, score: 2900, elapsed: 218,
    fuelMin: 3.9, flaps: true,
    message: 'All rings threaded. Bring her home to runway 09.', messageUntil: 400,
  });
  state.rings.forEach((ring, i) => { ring.taken = true; ring.centred = i === 2 || i === 5; });
  return state;
}
