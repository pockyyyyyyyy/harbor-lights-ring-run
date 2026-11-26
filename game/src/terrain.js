// The harbor itself: islands, the two runways, clouds and stray balloons.
// Generation is seeded, so the same seed builds the same archipelago; the
// height function is the one the flight model asks before it lets the
// Skylark touch anything.
import { WORLD } from './config.js';

function smoothFalloff(distance, radius) {
  if (distance >= radius) return 0;
  const t = 1 - distance / radius;
  return t * t * (3 - 2 * t);
}

export function generateTerrain(random) {
  const islands = [];
  const keepClear = (x, z) =>
    Math.abs(x) < 90 && (Math.abs(z - WORLD.runwayZ) < 260 || Math.abs(z - WORLD.destRunwayZ) < 260);

  // The home island is a long flat shelf for the runway; the destination
  // island is a bigger one with a little town and a lighthouse.
  islands.push({ x: 0, z: WORLD.runwayZ, radius: 190, height: 7, home: true });
  islands.push({ x: 0, z: WORLD.destRunwayZ, radius: 240, height: 9, town: true });

  let guard = 0;
  while (islands.length < WORLD.islandCount && guard < 400) {
    guard += 1;
    const x = random.range(-WORLD.worldHalfWidth, WORLD.worldHalfWidth);
    const z = random.range(-160, WORLD.destRunwayZ + 320);
    if (keepClear(x, z)) continue;
    if (islands.some((island) => Math.hypot(island.x - x, island.z - z) < island.radius + 90)) continue;
    islands.push({
      x,
      z,
      radius: random.range(45, 130),
      height: random.range(18, 85),
      trees: Math.floor(random.range(2, 9)),
    });
  }

  const clouds = [];
  for (let i = 0; i < WORLD.cloudCount; i += 1) {
    clouds.push({
      x: random.range(-480, 480),
      y: random.range(280, 520),
      z: random.range(-100, WORLD.destRunwayZ + 200),
      size: random.range(50, 130),
      drift: random.range(1, 3),
    });
  }

  const balloons = [];
  for (let i = 0; i < WORLD.balloonCount; i += 1) {
    const z = random.range(900, WORLD.destRunwayZ - 300);
    balloons.push({
      x: random.range(-260, 260),
      y: random.range(90, 260),
      z,
      radius: 11,
      hue: random.pick(['#d94f4f', '#e8a33d', '#4f7fd9', '#7fb069']),
      bobPhase: random.range(0, Math.PI * 2),
    });
  }

  return { islands, clouds, balloons };
}

/** Ground height at (x, z): the tallest island bump under the point. */
export function groundHeight(terrain, x, z) {
  let height = 0;
  for (const island of terrain.islands) {
    const distance = Math.hypot(island.x - x, island.z - z);
    const bump = island.height * smoothFalloff(distance, island.radius);
    if (bump > height) height = bump;
  }
  return height;
}

/** The ring course: one glowing ring after another, weaving over the water. */
export function generateRings(random) {
  const rings = [];
  for (let i = 0; i < WORLD.ringCount; i += 1) {
    const wave = Math.sin(i * 0.9) * 110 + random.range(-45, 45);
    rings.push({
      x: wave,
      y: 95 + Math.sin(i * 1.7) * 30 + random.range(-10, 10) - i * 4,
      z: WORLD.firstRingZ + i * WORLD.ringSpacing,
      radius: WORLD.ringRadius,
      passed: false,
    });
  }
  return rings;
}

/** True when the plane is lined up over the destination strip. */
export function overDestinationRunway(plane) {
  return (
    Math.abs(plane.x) < WORLD.runwayHalfWidth &&
    Math.abs(plane.z - WORLD.destRunwayZ) < WORLD.runwayHalfLength
  );
}
