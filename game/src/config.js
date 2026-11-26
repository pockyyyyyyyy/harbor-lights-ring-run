// Harbor Lights: Ring Run — tuning constants. One place for every number the
// flight model, the world and the HUD agree on, so a tweak here retunes the
// whole game instead of hunting through files.
export const STEP = 1 / 60;

export const FLIGHT = {
  minSpeed: 18, // m/s; below this the Skylark stalls and sinks
  maxSpeed: 95, // m/s at full throttle
  cruiseThrottle: 0.72,
  accel: 14, // m/s^2 toward the throttle's target speed
  climbRate: 0.42, // climb per unit pitch at speed
  sinkRate: 9, // m/s lost when stalled
  turnRate: 0.32, // heading rad/s at full bank and 60 m/s
  bankMax: 0.9, // radians of visual bank
  pitchMax: 0.45,
  fuelDrain: 0.5, // per second at full throttle
  fuelStart: 100,
  ringFuel: 6, // fuel topped up by each ring
  damagePerBalloon: 34,
  startAltitude: 12,
  startSpeed: 30,
};

export const WORLD = {
  ringCount: 8,
  firstRingZ: 650,
  ringSpacing: 480,
  ringRadius: 20,
  runwayZ: 0, // home strip
  destRunwayZ: 5100, // destination strip; the last ring leaves a 700 m final
  runwayHalfWidth: 22,
  runwayHalfLength: 140,
  landMaxSpeed: 48, // m/s; touch down faster and the gear folds
  landMaxSink: 6, // m/s of descent; harder is a crash
  islandCount: 26,
  cloudCount: 18,
  balloonCount: 10,
  worldHalfWidth: 420,
};

export const SCORE = {
  ring: 100,
  landing: 500,
  fuelBonusPerUnit: 4,
  timeBonusPerSecond: 2, // under the 150 s par time
  parTime: 150,
};

export const SHOTS = {
  startSeconds: 4,
  playSeconds: 34,
  landingSeconds: 150,
  endSeconds: 90,
};

export const BEST_KEY = 'harbor-lights-ring-run-best';
