// Sky Courier: Ring Run — boot, sortie flow and the frame loop. One canvas, no
// network, no assets: terrain, aircraft, instruments and sound are all drawn or
// synthesised from the modules beside this file.
import { MISSIONS } from './config.js';
import { PHASE, dropSack, newSortie, startTakeoff, stepFlight } from './flight.js';
import { drawHud, drawScreens } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawScene } from './render.js';
import { scatterProps } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const props = scatterProps();
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let best = Number(localStorage.getItem('sky-courier-best') || 0);
let state = shot ? stageShot(shot) : { ...stageShot('cover'), phase: PHASE.TITLE, missionIndex: 0 };
let pausedFrom = null;
let last = performance.now();
let announced = '';

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

function announce(text) {
  if (text && text !== announced) {
    announced = text;
    status.textContent = text;
  }
}

function beginSortie(missionIndex) {
  state = newSortie(missionIndex);
  announce(`${MISSIONS[missionIndex].title}. ${MISSIONS[missionIndex].brief} Press Enter to take off.`);
}

function confirm() {
  audio.unlock();
  if (state.phase === PHASE.TITLE) beginSortie(0);
  else if (state.phase === PHASE.BRIEF) startTakeoff(state);
  else if (state.phase === PHASE.LANDED && state.missionIndex + 1 < MISSIONS.length) beginSortie(state.missionIndex + 1);
  else if (state.phase === PHASE.LANDED || state.phase === PHASE.CRASHED) beginSortie(state.missionIndex);
}

function onAction(action) {
  if (shot) return;
  if (action === 'confirm' || action === 'pointer-confirm') {
    if (action === 'confirm' || state.phase !== PHASE.FLYING) confirm();
    return;
  }
  audio.unlock();
  if (action === 'restart') beginSortie(state.missionIndex);
  else if (action.startsWith('mission-')) beginSortie(Number(action.slice(-1)));
  else if (action === 'pause') {
    if (state.phase === PHASE.FLYING) { pausedFrom = state.phase; state.phase = PHASE.PAUSED; }
    else if (state.phase === PHASE.PAUSED) state.phase = pausedFrom ?? PHASE.FLYING;
  } else if (action === 'camera') {
    state.view = state.view === 'chase' ? 'cockpit' : 'chase';
    announce(state.view === 'chase' ? 'Chase view' : 'Cockpit view');
  } else if (action === 'flaps' && state.phase === PHASE.FLYING) {
    state.flaps = !state.flaps;
    announce(state.flaps ? 'Flaps down' : 'Flaps up');
  } else if (action === 'gear' && state.phase === PHASE.FLYING) {
    state.gearDown = !state.gearDown;
    announce(state.gearDown ? 'Gear down, three greens' : 'Gear up');
  } else if (action === 'sack') {
    const event = dropSack(state);
    if (event) audio.event(event);
  } else if (action === 'mute') {
    announce(audio.toggleMute() ? 'Sound off' : 'Sound on');
  }
}

const input = createInput(canvas, onAction);

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (!shot && state.phase === PHASE.FLYING) {
    const controls = input.read(dt);
    state.brakes = controls.brake;
    for (const event of stepFlight(state, controls, dt)) audio.event(event);
    if (state.phase === PHASE.LANDED || state.phase === PHASE.CRASHED) {
      if (state.score > best) {
        best = state.score;
        localStorage.setItem('sky-courier-best', String(best));
      }
      announce(`${state.landingGrade} Score ${state.score}.`);
    }
    announce(state.message && state.elapsed < state.messageUntil ? state.message : '');
  }
  audio.update(state, state.phase === PHASE.FLYING);
  drawScene(ctx, canvas.width, canvas.height, state, props, time);
  drawHud(ctx, canvas.width, canvas.height, state, time);
  if (!shot) drawScreens(ctx, canvas.width, canvas.height, state, best);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
