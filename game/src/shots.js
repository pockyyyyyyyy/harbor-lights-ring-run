// The screenshot scenes behind ?shot=start|play|landing|end. Each one flies
// the real rules forward from a fresh world for a fixed number of steps,
// steered by an autopilot that aims at the next ring or the far runway, so
// the frame is what a real flight looks like and the same seed always gives
// the same frame. The end scene's pilot flies tired — low throttle, no
// pitch discipline — and stalls into the harbor, as a hurried player does.
import { SHOTS, STEP, WORLD } from './config.js';
import { stepWorld } from './world.js';
import { nextTarget } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Steer toward the next target: bank to the heading, pitch to the height. */
function autopilot(world, throttle, clumsy) {
  const s = world.state;
  let aim = nextTarget(world);
  let height = aim.y;
  if (aim.final) {
    // A proper approach, not a point chase: line up on the centreline at
    // the gate, then ride the glide slope straight in. Overshoot the strip
    // and the pilot goes around to the gate and tries again.
    const gateZ = WORLD.destRunwayZ - 700;
    if (s.z > WORLD.destRunwayZ + 160) {
      aim = { x: 0, y: 60, z: gateZ };
      height = 60;
      throttle = 0.5;
    } else if (s.z < gateZ) {
      aim = { x: 0, y: 45, z: gateZ };
      height = 45;
      throttle = 0.5;
    } else {
      const distanceToStrip = Math.max(0, WORLD.destRunwayZ - s.z);
      height = 12 + distanceToStrip * 0.05;
      throttle = 0.2;
    }
  }
  let headingError = Math.atan2(aim.x - s.x, aim.z - s.z) - s.heading;
  while (headingError > Math.PI) headingError -= Math.PI * 2;
  while (headingError < -Math.PI) headingError += Math.PI * 2;
  const bank = clamp(headingError * 1.6, -1, 1);
  let pitch = clamp((height - s.y) * 0.04, -0.8, 0.7);
  if (clumsy) {
    // A tired pilot: a hopeful pull-up, then a long dive into the harbor.
    pitch = s.time < 5 ? 0.3 : -0.55;
  }
  return { pitch, bank, throttle };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name !== 'play' && name !== 'landing' && name !== 'end') {
    // The title scene: the Skylark parked on the home strip at dawn, the
    // harbor behind her. Nothing flies yet.
    return { screen: SCREEN_TITLE, best: 0 };
  }
  s.status = 'flying';
  const seconds = name === 'landing' ? SHOTS.landingSeconds : name === 'end' ? SHOTS.endSeconds : SHOTS.playSeconds;
  const clumsy = name === 'end';
  for (let i = 0; i < seconds / SAMPLE; i += 1) {
    const control = autopilot(world, clumsy ? 0.35 : 0.72, clumsy);
    stepWorld(world, SAMPLE, control);
    if (s.status === 'landed' || s.status === 'crashed') break;
    if (
      name === 'landing' &&
      s.ringsPassed >= WORLD.ringCount &&
      s.z > WORLD.destRunwayZ - 550 &&
      s.y < 70
    ) {
      // Short final: the strip, its threshold lights and the town ahead,
      // the HUD still lit — a better frame than the parked slab.
      break;
    }
  }
  const over = s.status === 'landed' || s.status === 'crashed';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: over ? s.score : 0 };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
