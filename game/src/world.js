// The flight model and the mission state: throttle, pitch, bank, fuel,
// damage, rings and the runway. One fixed step at a time, no frame-rate
// dependence, so the autopilot and the player fly the same physics.
import { FLIGHT, SCORE, WORLD } from './config.js';
import { generateRings, generateTerrain, groundHeight, overDestinationRunway } from './terrain.js';

export const EVENT_RING = 1;
export const EVENT_HIT = 2;
export const EVENT_LANDED = 4;
export const EVENT_CRASHED = 8;
export const EVENT_FUEL_LOW = 16;

function freshState() {
  return {
    x: 0,
    y: FLIGHT.startAltitude,
    z: WORLD.runwayZ,
    heading: 0,
    pitch: 0,
    bank: 0,
    speed: FLIGHT.startSpeed,
    throttle: FLIGHT.cruiseThrottle,
    fuel: FLIGHT.fuelStart,
    damage: 0,
    score: 0,
    ringsPassed: 0,
    time: 0,
    status: 'ready', // ready | flying | landed | crashed
    crashReason: '',
    airborne: false,
    onGround: true,
    inCloud: false,
    lastRingAt: 0,
  };
}

export function createWorld(random) {
  const terrain = generateTerrain(random);
  const rings = generateRings(random);
  const state = freshState();

  function reset() {
    Object.assign(state, freshState());
    for (const ring of rings) ring.passed = false;
    for (const balloon of terrain.balloons) balloon.hit = false;
  }

  return { state, terrain, rings, reset };
}

/** Advance the world one step. `control` is {pitch, bank, throttle} in -1..1. */
export function stepWorld(world, dt, control) {
  const s = world.state;
  let events = 0;
  if (s.status !== 'flying' && s.status !== 'ready') return events;

  // Throttle eases toward the lever; speed chases the throttle's target.
  s.throttle = clamp(s.throttle + (control.throttle - s.throttle) * dt * 1.5, 0, 1);
  const targetSpeed = FLIGHT.minSpeed + (FLIGHT.maxSpeed - FLIGHT.minSpeed) * s.throttle;
  s.speed += clamp(targetSpeed - s.speed, -FLIGHT.accel * dt, FLIGHT.accel * dt);

  // Bank turns the nose; pitch climbs or dives; both ease toward the stick.
  const wantBank = control.bank * FLIGHT.bankMax;
  const wantPitch = control.pitch * FLIGHT.pitchMax;
  s.bank += clamp(wantBank - s.bank, -2.4 * dt, 2.4 * dt);
  s.pitch += clamp(wantPitch - s.pitch, -1.8 * dt, 1.8 * dt);
  s.heading += (s.bank / FLIGHT.bankMax) * FLIGHT.turnRate * (s.speed / 60) * dt;
  s.heading = wrapAngle(s.heading);

  // Climb from pitch, sink when stalled, and always pay for the air.
  let climb = Math.sin(s.pitch) * s.speed * FLIGHT.climbRate;
  if (s.speed < FLIGHT.minSpeed + 6) climb -= FLIGHT.sinkRate * (1 - s.speed / (FLIGHT.minSpeed + 6));
  s.y += climb * dt;
  s.x += Math.sin(s.heading) * s.speed * dt;
  s.z += Math.cos(s.heading) * s.speed * dt;
  s.time += dt;

  const wasFuelLow = s.fuel < 25;
  s.fuel = Math.max(0, s.fuel - FLIGHT.fuelDrain * (0.35 + 0.65 * s.throttle) * dt);
  if (!wasFuelLow && s.fuel < 25) events |= EVENT_FUEL_LOW;
  if (s.fuel <= 0 && s.status === 'flying') {
    s.status = 'crashed';
    s.crashReason = 'Out of fuel over the harbor';
    return events | EVENT_CRASHED;
  }

  // The ground is the hard limit: water, island rock, or the runway.
  const ground = groundHeight(world.terrain, s.x, s.z);
  // Touchdown window: lined up over the destination strip, low, slow and
  // gentle — the wheels can kiss the asphalt a little above the ground
  // the flight model measures, as a real flare does.
  if (s.airborne && s.ringsPassed >= WORLD.ringCount && overDestinationRunway(s)) {
    const sink = -Math.sin(s.pitch) * s.speed * FLIGHT.climbRate;
    if (
      s.y <= ground + 10 &&
      s.speed <= WORLD.landMaxSpeed &&
      sink <= WORLD.landMaxSink &&
      Math.abs(s.bank) < 0.35
    ) {
      return landPlane(world, events, ground);
    }
  }
  if (s.y <= Math.max(ground, 0) + 0.5) {
    if (
      s.onGround &&
      Math.abs(s.x) < WORLD.runwayHalfWidth &&
      Math.abs(s.z - WORLD.runwayZ) < WORLD.runwayHalfLength
    ) {
      // Still rolling on the home strip: taking off is the pilot's job.
      s.y = Math.max(ground, 0) + 0.5;
      return events;
    }
    return touchGround(world, events, ground);
  }
  s.onGround = false;
  if (s.y > 25) s.airborne = true;

  // Rings: crossing the ring's plane inside its circle collects it.
  const ring = world.rings[s.ringsPassed];
  if (ring && !ring.passed) {
    const prevZ = s.z - Math.cos(s.heading) * s.speed * dt;
    if (prevZ < ring.z && s.z >= ring.z) {
      const lateral = Math.hypot(s.x - ring.x, s.y - ring.y);
      if (lateral < ring.radius) {
        ring.passed = true;
        s.ringsPassed += 1;
        s.score += SCORE.ring;
        s.fuel = Math.min(FLIGHT.fuelStart, s.fuel + FLIGHT.ringFuel);
        s.lastRingAt = s.time;
        events |= EVENT_RING;
      }
    }
  }

  // Balloons are the only hard thing in the sky; clouds just swallow you.
  for (const balloon of world.terrain.balloons) {
    if (balloon.hit) continue;
    const distance = Math.hypot(s.x - balloon.x, s.y - balloon.y, s.z - balloon.z);
    if (distance < balloon.radius + 4) {
      balloon.hit = true;
      s.damage += FLIGHT.damagePerBalloon;
      events |= EVENT_HIT;
      if (s.damage >= 100) {
        s.status = 'crashed';
        s.crashReason = 'Torn apart by a festival balloon';
        return events | EVENT_CRASHED;
      }
    }
  }
  s.inCloud = world.terrain.clouds.some(
    (cloud) => Math.hypot(s.x - cloud.x, s.y - cloud.y, s.z - cloud.z) < cloud.size * 0.6,
  );

  return events;
}

function landPlane(world, events, ground) {
  const s = world.state;
  s.status = 'landed';
  s.y = ground + 0.5;
  s.speed = 0;
  s.score += SCORE.landing;
  s.score += Math.round(s.fuel * SCORE.fuelBonusPerUnit);
  s.score += Math.max(0, Math.round((SCORE.parTime - s.time) * SCORE.timeBonusPerSecond));
  return events | EVENT_LANDED;
}

function touchGround(world, events, ground) {
  const s = world.state;
  s.status = 'crashed';
  s.y = ground + 0.5;
  s.crashReason = ground > 2 ? 'Flew into the island' : 'Ditched in the harbor';
  return events | EVENT_CRASHED;
}

/** The next ring, or the destination runway once the course is flown. */
export function nextTarget(world) {
  const s = world.state;
  if (s.ringsPassed < world.rings.length) return world.rings[s.ringsPassed];
  return { x: 0, y: 12, z: WORLD.destRunwayZ, radius: WORLD.runwayHalfWidth, final: true };
}

/** Heading (radians, 0 = north) from the plane to its next target. */
export function headingToTarget(world) {
  const s = world.state;
  const target = nextTarget(world);
  return Math.atan2(target.x - s.x, target.z - s.z);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}
