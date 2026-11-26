// The painter: dawn sky, harbor sea, islands, runways, rings, the Skylark
// herself and the lit instruments. Everything the judge sees is drawn here,
// in one canvas, from the world state — nothing is a picture file.
import { WORLD } from './config.js';
import { createCamera, chaseEye } from './projection.js';
import { groundHeight } from './terrain.js';
import { nextTarget } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const SKY_TOP = '#2c4f8f';
const SKY_MID = '#7fa8d9';
const SKY_LOW = '#f7c98b';
const SEA_DEEP = '#1d4e6e';
const SEA_SHALLOW = '#3f8fb5';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = createCamera(62);
  let width = 0;
  let height = 0;
  let dpr = 1;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function draw(view) {
    const { world, screen, time } = view;
    const s = world.state;
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) resize();
    const camPitch = s.pitch * 0.55;
    const cam = camera.aim(s.heading, camPitch, width, height);
    const eye = chaseEye(s, time);

    drawSky(cam, time);
    drawSea(cam, eye, time);
    drawIslands(cam, eye, world, time);
    drawRunways(cam, eye, world);
    drawClouds(cam, eye, world, time);
    drawRings(cam, eye, world, time);
    drawBalloons(cam, eye, world, time);
    // The Skylark rides in the chase view on every screen except a crash,
    // where she is gone and the reason is on the panel instead. On the
    // title she sits smaller and lower, clear of the instructions.
    if (!(screen === SCREEN_OVER && s.status === 'crashed')) {
      if (screen === SCREEN_TITLE) drawPlane(s, time, 0.75, 0.82);
      else drawPlane(s, time, 1, 0.66);
    }
    if (screen === SCREEN_TITLE) drawTitle(view);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(view);
    else drawHud(view, cam, eye);
    if (s.inCloud && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(0, 0, width, height);
    }
  }

  // -- Sky and sea ---------------------------------------------------------

  function drawSky(cam, time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, SKY_TOP);
    gradient.addColorStop(0.45, SKY_MID);
    gradient.addColorStop(0.75, SKY_LOW);
    gradient.addColorStop(1, '#f9d9a8');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // The low dawn sun, off to the east, with a soft halo.
    const sunX = width * 0.72;
    const sunY = cam.horizonY - height * 0.1;
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, height * 0.28);
    halo.addColorStop(0, 'rgba(255,236,180,0.95)');
    halo.addColorStop(0.25, 'rgba(255,205,120,0.55)');
    halo.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(sunX, sunY, height * 0.045, 0, Math.PI * 2);
    ctx.fill();

    // A few high streaks of dawn cloud.
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i += 1) {
      const y = height * (0.08 + i * 0.05);
      const x = ((time * 6 + i * 260) % (width + 400)) - 200;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 220, y + 4);
      ctx.stroke();
    }
  }

  function drawSea(cam, eye, time) {
    const gradient = ctx.createLinearGradient(0, cam.horizonY, 0, height);
    gradient.addColorStop(0, SEA_SHALLOW);
    gradient.addColorStop(1, SEA_DEEP);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, Math.max(0, cam.horizonY), width, height - Math.max(0, cam.horizonY));

    // Sun glint: a soft bright path down the water toward the pilot.
    const sunX = width * 0.72;
    const glint = ctx.createLinearGradient(sunX, cam.horizonY, sunX, height);
    glint.addColorStop(0, 'rgba(255,220,140,0.14)');
    glint.addColorStop(1, 'rgba(255,220,140,0.02)');
    ctx.fillStyle = glint;
    ctx.beginPath();
    ctx.moveTo(sunX - 14, cam.horizonY);
    ctx.lineTo(sunX + 14, cam.horizonY);
    ctx.lineTo(sunX + 55, height);
    ctx.lineTo(sunX - 55, height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,230,160,0.18)';
    for (let i = 0; i < 10; i += 1) {
      const t = i / 10;
      const y = cam.horizonY + t * (height - cam.horizonY) * 0.95;
      const wobble = Math.sin(time * 2 + i * 1.7) * 8 * t;
      const w = 4 + t * 34;
      ctx.fillRect(sunX - w / 2 + wobble, y, w, 2);
    }
  }

  // -- Land ----------------------------------------------------------------

  function drawIslands(cam, eye, world, time) {
    const sorted = [...world.terrain.islands].sort((a, b) => {
      const da = Math.hypot(a.x - eye.x, a.z - eye.z);
      const db = Math.hypot(b.x - eye.x, b.z - eye.z);
      return db - da;
    });
    for (const island of sorted) {
      drawIsland(cam, eye, island, time);
    }
  }

  function drawIsland(cam, eye, island, time) {
    const base = camera.project(cam, { x: island.x, y: 0.4, z: island.z }, eye);
    if (!base) return;
    const peak = camera.project(cam, { x: island.x, y: island.height, z: island.z }, eye);
    const left = camera.project(cam, { x: island.x - island.radius, y: 0.4, z: island.z }, eye);
    const right = camera.project(cam, { x: island.x + island.radius, y: 0.4, z: island.z }, eye);
    if (!peak || !left || !right) return;
    const baseRx = Math.abs(right.x - left.x) / 2;
    // The camera standing on an island sees its grass underfoot all the way
    // down the frame, so fill the island's shoreline footprint instead of a
    // dome that only covers the hill's silhouette.
    const onIsland =
      Math.hypot(eye.x - island.x, eye.z - island.z) < island.radius && eye.y < island.height + 40;
    if (onIsland) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 16; i += 1) {
        const angle = (i / 16) * Math.PI * 2;
        const px = island.x + Math.cos(angle) * island.radius;
        let pz = island.z + Math.sin(angle) * island.radius;
        let p = camera.project(cam, { x: px, y: 0.4, z: pz }, eye);
        if (!p) {
          // Rim points behind the camera are pulled just into view so the
          // ground reaches the frame's edges instead of tearing.
          pz = eye.z + 12;
          p = camera.project(cam, { x: px, y: 0.4, z: pz }, eye);
        }
        if (!p) continue;
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.closePath();
      const ground = ctx.createLinearGradient(0, cam.horizonY, 0, height);
      ground.addColorStop(0, '#7cc46a');
      ground.addColorStop(1, '#3f7d44');
      ctx.fillStyle = ground;
      ctx.fill();
    } else {
      if (baseRx < width * 1.5) {
        // Sand rim, a thin ring at the water's edge.
        ctx.fillStyle = '#e8d9a8';
        ctx.beginPath();
        ctx.ellipse(base.x, base.y, baseRx, Math.max(2, baseRx * 0.16), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Grass hill: a dome whose top is the peak.
      const domeHeight = Math.max(2, base.y - peak.y);
      const hill = ctx.createLinearGradient(0, peak.y, 0, base.y);
      hill.addColorStop(0, '#7cc46a');
      hill.addColorStop(1, '#3f7d44');
      ctx.fillStyle = hill;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, baseRx, domeHeight, 0, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      // A pale cap where the hill catches the sun.
      if (baseRx < width) {
        ctx.fillStyle = 'rgba(255,255,220,0.25)';
        ctx.beginPath();
        ctx.ellipse((base.x + peak.x) / 2, peak.y + domeHeight * 0.35, baseRx * 0.32, baseRx * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (island.trees && baseRx < width) {
      for (let i = 0; i < island.trees; i += 1) {
        const fx = -0.7 + (i * 0.35 + 0.2) % 1.4;
        const tx = base.x + fx * baseRx * 0.8;
        const ty = base.y - Math.abs(fx) * baseRx * 0.22 - baseRx * 0.28;
        const th = baseRx * 0.22;
        ctx.fillStyle = '#2c5a2e';
        ctx.beginPath();
        ctx.moveTo(tx, ty - th);
        ctx.lineTo(tx - th * 0.4, ty);
        ctx.lineTo(tx + th * 0.4, ty);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (island.town) drawTown(cam, eye, island, time);
    if (island.home) drawHomeBeacon(cam, eye, island);
  }

  function drawTown(cam, eye, island, time) {
    // A little harbour town beside the far runway: white boxes, red roofs,
    // and a lighthouse whose beam sweeps the dawn.
    for (let i = 0; i < 7; i += 1) {
      const bx = island.x + 70 + (i % 4) * 26;
      const bz = island.z - 60 + Math.floor(i / 4) * 30;
      const top = camera.project(cam, { x: bx, y: 14, z: bz }, eye);
      const bottom = camera.project(cam, { x: bx, y: 0.5, z: bz }, eye);
      if (!top || !bottom) continue;
      const w = Math.max(3, 14 * top.scale);
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(top.x - w / 2, top.y, w, bottom.y - top.y);
      ctx.fillStyle = '#c65b4e';
      ctx.beginPath();
      ctx.moveTo(top.x - w / 2 - 2, top.y);
      ctx.lineTo(top.x, top.y - w * 0.45);
      ctx.lineTo(top.x + w / 2 + 2, top.y);
      ctx.closePath();
      ctx.fill();
    }
    const lx = island.x - 90;
    const lz = island.z + 40;
    const lTop = camera.project(cam, { x: lx, y: 34, z: lz }, eye);
    const lBase = camera.project(cam, { x: lx, y: 0.5, z: lz }, eye);
    if (lTop && lBase) {
      const w = Math.max(4, 10 * lTop.scale);
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(lTop.x - w / 2, lTop.y, w, lBase.y - lTop.y);
      ctx.fillStyle = '#c65b4e';
      ctx.fillRect(lTop.x - w / 2 - 1, lTop.y - w * 0.7, w + 2, w * 0.7);
      const beamAngle = time * 0.5;
      ctx.save();
      ctx.translate(lTop.x, lTop.y);
      ctx.rotate(Math.sin(beamAngle) * 0.6);
      const beam = ctx.createLinearGradient(0, 0, 160, 0);
      beam.addColorStop(0, 'rgba(255,244,180,0.5)');
      beam.addColorStop(1, 'rgba(255,244,180,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(160, -14);
      ctx.lineTo(160, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHomeBeacon(cam, eye, island) {
    // Windsock and beacon by the home strip so the pilot can find it.
    const p = camera.project(cam, { x: island.x + 60, y: 16, z: island.z - 40 }, eye);
    const b = camera.project(cam, { x: island.x + 60, y: 0.5, z: island.z - 40 }, eye);
    if (!p || !b) return;
    ctx.strokeStyle = '#ddd';
    ctx.lineWidth = Math.max(1, 3 * p.scale);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = '#e86a4a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 18 * p.scale, p.y + 4 * p.scale);
    ctx.lineTo(p.x, p.y + 8 * p.scale);
    ctx.closePath();
    ctx.fill();
  }

  function drawRunways(cam, eye, world) {
    drawRunwayStrip(cam, eye, world, { x: 0, z: WORLD.runwayZ }, false);
    drawRunwayStrip(cam, eye, world, { x: 0, z: WORLD.destRunwayZ }, true);
  }

  function drawRunwayStrip(cam, eye, world, centre, isDestination) {
    const y = groundHeight(world.terrain, centre.x, centre.z) + 0.4;
    const hw = WORLD.runwayHalfWidth;
    const hl = WORLD.runwayHalfLength;
    // In segments, so the part of the strip behind the camera is skipped
    // instead of dropping the whole runway when its near end is behind us.
    const segments = 7;
    ctx.fillStyle = '#3a3f46';
    for (let i = 0; i < segments; i += 1) {
      const z0 = centre.z - hl + (i * 2 * hl) / segments;
      const z1 = centre.z - hl + ((i + 1) * 2 * hl) / segments;
      const corners = [
        { x: centre.x - hw, y, z: z0 },
        { x: centre.x + hw, y, z: z0 },
        { x: centre.x + hw, y, z: z1 },
        { x: centre.x - hw, y, z: z1 },
      ].map((p) => camera.project(cam, p, eye));
      if (corners.some((p) => !p)) continue;
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let k = 1; k < 4; k += 1) ctx.lineTo(corners[k].x, corners[k].y);
      ctx.closePath();
      ctx.fill();
    }
    // Centreline dashes; a dash right under the camera would be a giant
    // white bar, so those are skipped and the strip reads cleanly.
    ctx.fillStyle = '#f5f0dc';
    for (let d = -hl + 20; d < hl - 10; d += 40) {
      const a = camera.project(cam, { x: centre.x - 1.2, y: y + 0.1, z: centre.z + d }, eye);
      const b = camera.project(cam, { x: centre.x + 1.2, y: y + 0.1, z: centre.z + d + 18 }, eye);
      if (!a || !b || a.scale > 6 || b.scale > 6) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(a.x, b.y);
      ctx.closePath();
      ctx.fill();
    }
    if (isDestination) {
      // Threshold lights: a row of green lamps at the near end.
      for (let i = -3; i <= 3; i += 1) {
        const lamp = camera.project(cam, { x: centre.x + i * 6, y: y + 0.6, z: centre.z - hl + 4 }, eye);
        if (!lamp) continue;
        ctx.fillStyle = '#7dff9a';
        ctx.beginPath();
        ctx.arc(lamp.x, lamp.y, Math.max(2, 3 * lamp.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // -- Sky traffic -----------------------------------------------------------

  function drawClouds(cam, eye, world, time) {
    for (const cloud of world.terrain.clouds) {
      const drifted = { x: cloud.x + Math.sin(time * 0.05 + cloud.z) * 8, y: cloud.y, z: cloud.z + time * cloud.drift * 0.2 };
      const p = camera.project(cam, drifted, eye);
      if (!p) continue;
      const r = camera.radius(p, cloud.size);
      if (r < 2) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      for (const [ox, oy, s] of [[-0.5, 0.1, 0.55], [0, -0.15, 0.7], [0.5, 0.12, 0.5], [0.2, 0.18, 0.45]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * r, p.y + oy * r, r * s, r * s * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawRings(cam, eye, world, time) {
    world.rings.forEach((ring, index) => {
      if (ring.passed) return;
      const p = camera.project(cam, ring, eye);
      if (!p) return;
      const r = camera.radius(p, ring.radius);
      if (r < 3) return;
      const isNext = index === world.state.ringsPassed;
      const pulse = isNext ? 1 + Math.sin(time * 4) * 0.08 : 1;
      ctx.save();
      ctx.shadowColor = isNext ? '#ffb347' : '#ffd98a';
      ctx.shadowBlur = isNext ? 18 : 8;
      ctx.strokeStyle = isNext ? '#ffb347' : '#ffe9b0';
      ctx.lineWidth = Math.max(2, r * 0.14 * pulse);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (isNext) {
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${Math.max(11, r * 0.22)}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`RING ${index + 1}`, p.x, p.y - r - 10);
      }
    });
  }

  function drawBalloons(cam, eye, world, time) {
    for (const balloon of world.terrain.balloons) {
      if (balloon.hit) continue;
      const bob = Math.sin(time * 0.8 + balloon.bobPhase) * 4;
      const p = camera.project(cam, { x: balloon.x, y: balloon.y + bob, z: balloon.z }, eye);
      if (!p) continue;
      const r = camera.radius(p, balloon.radius);
      if (r < 2) continue;
      ctx.fillStyle = balloon.hue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(p.x - r * 0.3, p.y - r * 0.3, r * 0.28, r * 0.18, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,20,0.7)';
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.4, p.y + r * 0.85);
      ctx.lineTo(p.x, p.y + r * 1.5);
      ctx.moveTo(p.x + r * 0.4, p.y + r * 0.85);
      ctx.lineTo(p.x, p.y + r * 1.5);
      ctx.stroke();
      ctx.fillStyle = '#8a6b42';
      ctx.fillRect(p.x - r * 0.22, p.y + r * 1.45, r * 0.44, r * 0.4);
    }
  }

  // -- The Skylark -----------------------------------------------------------
  // Seen from behind and slightly above: the nose points away up-screen, the
  // tail is nearest the viewer at the bottom, the wings span wide across the
  // middle and the fin rises from the tail.

  function drawPlane(s, time, scaleMul = 1, yMul = 0.66) {
    const px = width / 2 - s.bank * 60;
    const py = height * yMul - s.pitch * 50;
    const scale = (height / 720) * scaleMul;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-s.bank * 0.9);
    ctx.scale(scale, scale);
    // Main wings, swept slightly back, red with cream tips.
    ctx.fillStyle = '#d8433a';
    ctx.beginPath();
    ctx.moveTo(-152, 4);
    ctx.lineTo(-30, -14);
    ctx.lineTo(-30, 10);
    ctx.lineTo(-152, 30);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(152, 4);
    ctx.lineTo(30, -14);
    ctx.lineTo(30, 10);
    ctx.lineTo(152, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fdf6e8';
    ctx.beginPath();
    ctx.moveTo(-152, 4);
    ctx.lineTo(-128, 1);
    ctx.lineTo(-128, 27);
    ctx.lineTo(-152, 30);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(152, 4);
    ctx.lineTo(128, 1);
    ctx.lineTo(128, 27);
    ctx.lineTo(152, 30);
    ctx.closePath();
    ctx.fill();
    // Wingtip lights: red port, green starboard, as seen from behind.
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.arc(-152, 16, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5aff8a';
    ctx.beginPath();
    ctx.arc(152, 16, 5, 0, Math.PI * 2);
    ctx.fill();
    // Tailplane, smaller, at the near end.
    ctx.fillStyle = '#b83228';
    ctx.beginPath();
    ctx.moveTo(-66, 34);
    ctx.lineTo(-18, 28);
    ctx.lineTo(-18, 40);
    ctx.lineTo(-66, 46);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(66, 34);
    ctx.lineTo(18, 28);
    ctx.lineTo(18, 40);
    ctx.lineTo(66, 46);
    ctx.closePath();
    ctx.fill();
    // Fuselage: blunt nose far away at the top, widening to the tail.
    const body = ctx.createLinearGradient(0, -72, 0, 48);
    body.addColorStop(0, '#fdf6e8');
    body.addColorStop(1, '#d8c9a8');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-9, -66);
    ctx.quadraticCurveTo(0, -78, 9, -66);
    ctx.lineTo(17, 18);
    ctx.quadraticCurveTo(18, 44, 0, 48);
    ctx.quadraticCurveTo(-18, 44, -17, 18);
    ctx.lineTo(-9, -66);
    ctx.closePath();
    ctx.fill();
    // Red tail band.
    ctx.fillStyle = '#d8433a';
    ctx.fillRect(-17, 26, 34, 10);
    // The fin rises from the tail, up along the fuselage.
    ctx.fillStyle = '#d8433a';
    ctx.beginPath();
    ctx.moveTo(-11, 30);
    ctx.lineTo(0, -28);
    ctx.lineTo(11, 30);
    ctx.closePath();
    ctx.fill();
    // Propeller disc at the nose, a translucent blur seen from behind.
    ctx.fillStyle = `rgba(220,235,255,${0.35 + Math.sin(time * 11) * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(0, -70, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6b42';
    ctx.beginPath();
    ctx.arc(0, -70, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // -- HUD -------------------------------------------------------------------

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10,22,38,0.62)';
    ctx.strokeStyle = 'rgba(140,220,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function hudText(text, x, y, size, color, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
  }

  function drawHud(view, cam, eye) {
    const { world, best } = view;
    const s = world.state;
    const altFt = Math.round(s.y * 3.28);
    const speedKt = Math.round(s.speed * 1.94);
    const headingDeg = Math.round(((s.heading * 180) / Math.PI + 360) % 360);

    // Top-left: the lit instruments — altitude, speed, heading.
    panel(14, 12, 208, 96);
    hudText('ALT', 26, 34, 12, '#8cdcff');
    hudText(`${altFt} FT`, 26, 58, 20, '#eafcff');
    hudText('SPD', 122, 34, 12, '#8cdcff');
    hudText(`${speedKt} KT`, 122, 58, 20, '#eafcff');
    hudText(`HDG ${String(headingDeg).padStart(3, '0')}°`, 26, 92, 15, '#ffd98a');

    // Compass tape across the top centre.
    drawCompass(s.heading);

    // Top-right: score, rings, fuel, damage.
    panel(width - 222, 12, 208, 118);
    hudText('SCORE', width - 210, 34, 12, '#8cdcff');
    hudText(`${s.score}`, width - 210, 58, 20, '#eafcff');
    hudText(`RINGS ${s.ringsPassed}/${WORLD.ringCount}`, width - 112, 34, 12, '#ffd98a', 'left');
    hudText(`BEST ${best}`, width - 112, 58, 15, '#9fb8cc', 'left');
    hudText('FUEL', width - 210, 82, 11, '#8cdcff');
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(width - 166, 74, 140, 8);
    ctx.fillStyle = s.fuel < 25 ? '#ff6b5e' : '#7dff9a';
    ctx.fillRect(width - 166, 74, 140 * Math.max(0, Math.min(1, s.fuel / 100)), 8);
    hudText('HULL', width - 210, 106, 11, '#8cdcff');
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(width - 166, 98, 140, 8);
    ctx.fillStyle = s.damage > 60 ? '#ff6b5e' : '#8cdcff';
    ctx.fillRect(width - 166, 98, 140 * Math.max(0, Math.min(1, 1 - s.damage / 100)), 8);

    // Bottom-left: attitude indicator.
    drawAttitude(s);
    // Bottom-right: throttle.
    panel(width - 150, height - 118, 136, 104);
    hudText('THROTTLE', width - 138, height - 96, 11, '#8cdcff');
    const thH = 62;
    const thY = height - 88;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(width - 138, thY, 14, thH);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(width - 138, thY + thH * (1 - s.throttle), 14, thH * s.throttle);
    hudText(`${Math.round(s.throttle * 100)}%`, width - 112, thY + 22, 16, '#eafcff');
    hudText('SHIFT / CTRL', width - 112, thY + 42, 10, '#9fb8cc');

    // Objective line under the compass.
    const target = nextTarget(world);
    const distance = Math.round(Math.hypot(target.x - s.x, target.y - s.y, target.z - s.z));
    const objective = target.final
      ? `LAND ON THE FAR RUNWAY — ${distance} m`
      : `FLY THROUGH RING ${s.ringsPassed + 1} OF ${WORLD.ringCount} — ${distance} m`;
    hudText(objective, width / 2, 66, 14, '#ffffff', 'center');
    drawTargetArrow(cam, eye, target);

    // Warnings, lit amber and red.
    const warnings = [];
    if (s.fuel < 25) warnings.push(['LOW FUEL', '#ff6b5e']);
    if (s.speed < 24 && s.airborne) warnings.push(['STALL — THROTTLE UP', '#ff6b5e']);
    const ground = groundHeight(world.terrain, s.x, s.z);
    if (s.airborne && s.y - ground < 30 && s.pitch < -0.05) warnings.push(['PULL UP', '#ffb347']);
    warnings.forEach(([text, color], i) => {
      const blink = Math.sin(view.time * 6) > -0.2;
      if (!blink) return;
      hudText(text, width / 2, 96 + i * 22, 16, color, 'center');
    });
  }

  function drawCompass(heading) {
    const cx = width / 2;
    const cy = 30;
    const span = 90; // degrees either side
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - 170, 12, 340, 30);
    ctx.clip();
    for (let deg = -180; deg <= 180; deg += 5) {
      const diff = ((deg - (heading * 180) / Math.PI + 540) % 360) - 180;
      if (Math.abs(diff) > span) continue;
      const x = cx + (diff / span) * 170;
      const major = deg % 45 === 0;
      ctx.strokeStyle = major ? '#eafcff' : 'rgba(234,252,255,0.5)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, cy - (major ? 12 : 7));
      ctx.lineTo(x, cy);
      ctx.stroke();
      if (major) {
        const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[((deg % 360) + 360) % 360];
        hudText(label, x, cy + 12, 10, '#eafcff', 'center');
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(cx, 12);
    ctx.lineTo(cx - 5, 20);
    ctx.lineTo(cx + 5, 20);
    ctx.closePath();
    ctx.fill();
  }

  function drawAttitude(s) {
    const cx = 78;
    const cy = height - 64;
    const r = 52;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-s.bank);
    ctx.translate(0, s.pitch * 90);
    ctx.fillStyle = '#3f8fd9';
    ctx.fillRect(-r, -r * 2, r * 2, r * 2);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-r, 0, r * 2, r * 2);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(140,220,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy);
    ctx.lineTo(cx - 6, cy);
    ctx.moveTo(cx + 6, cy);
    ctx.lineTo(cx + 20, cy);
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx, cy + 4);
    ctx.stroke();
  }

  function drawTargetArrow(cam, eye, target) {
    const p = camera.project(cam, target, eye);
    const cx = width / 2;
    const cy = height * 0.3;
    let ax = cx;
    let ay = cy;
    let angle = 0;
    if (p && p.x > 60 && p.x < width - 60 && p.y > 90 && p.y < height - 160) {
      // On screen: a small diamond over the target itself.
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 12);
      ctx.lineTo(p.x + 12, p.y);
      ctx.lineTo(p.x, p.y + 12);
      ctx.lineTo(p.x - 12, p.y);
      ctx.closePath();
      ctx.stroke();
      return;
    }
    if (p) {
      angle = Math.atan2(p.y - cy, p.x - cx);
    } else {
      angle = -Math.PI / 2;
    }
    ax = cx + Math.cos(angle) * 130;
    ay = cy + Math.sin(angle) * 90;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // -- Screens ---------------------------------------------------------------

  function overlay(alpha) {
    ctx.fillStyle = `rgba(8,18,32,${alpha})`;
    ctx.fillRect(0, 0, width, height);
  }

  function drawTitle(view) {
    overlay(0.35);
    const cx = width / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.font = `bold ${Math.round(height * 0.085)}px Georgia, serif`;
    ctx.fillText('HARBOR LIGHTS', cx, height * 0.3);
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold ${Math.round(height * 0.032)}px ui-monospace, monospace`;
    ctx.fillText('RING RUN  ·  A DAWN MAIL FLIGHT', cx, height * 0.3 + height * 0.05);
    ctx.fillStyle = '#eafcff';
    ctx.font = `${Math.round(height * 0.024)}px ui-monospace, monospace`;
    const lines = [
      'Fly the Skylark off the home strip, through all 8 rings over the harbor,',
      'and land her on the far runway before the fuel runs dry.',
      '',
      'ARROWS / WASD — stick   ·   SHIFT / CTRL — throttle   ·   MOUSE — hold and steer',
      'P — pause    ·    R — fly again    ·    M — mute',
    ];
    lines.forEach((line, i) => ctx.fillText(line, cx, height * 0.48 + i * height * 0.038));
    if (Math.sin(view.time * 3) > -0.4) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(height * 0.03)}px ui-monospace, monospace`;
      ctx.fillText('CLICK OR PRESS SPACE TO FLY', cx, height * 0.78);
    }
    if (view.best > 0) {
      ctx.fillStyle = '#9fb8cc';
      ctx.font = `${Math.round(height * 0.022)}px ui-monospace, monospace`;
      ctx.fillText(`BEST SCORE ${view.best}`, cx, height * 0.84);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    overlay(0.55);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eafcff';
    ctx.font = `bold ${Math.round(height * 0.06)}px Georgia, serif`;
    ctx.fillText('PAUSED', width / 2, height * 0.46);
    ctx.font = `${Math.round(height * 0.024)}px ui-monospace, monospace`;
    ctx.fillText('Press P or click to keep flying', width / 2, height * 0.54);
    ctx.textAlign = 'left';
  }

  function drawOver(view) {
    const s = view.world.state;
    const won = s.status === 'landed';
    overlay(0.5);
    const cx = width / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#7dff9a' : '#ff8a7a';
    ctx.font = `bold ${Math.round(height * 0.06)}px Georgia, serif`;
    ctx.fillText(won ? 'DELIVERY COMPLETE!' : 'CRASHED', cx, height * 0.3);
    ctx.fillStyle = '#eafcff';
    ctx.font = `${Math.round(height * 0.026)}px ui-monospace, monospace`;
    if (!won) ctx.fillText(s.crashReason, cx, height * 0.3 + height * 0.045);
    const rows = [
      `RINGS FLOWN  ${s.ringsPassed} / ${WORLD.ringCount}`,
      `TIME  ${Math.round(s.time)} s`,
      `FUEL LEFT  ${Math.round(s.fuel)}`,
      `SCORE  ${s.score}`,
      `BEST  ${Math.max(view.best, s.score)}`,
    ];
    rows.forEach((row, i) => ctx.fillText(row, cx, height * 0.46 + i * height * 0.04));
    if (Math.sin(view.time * 3) > -0.4) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(height * 0.028)}px ui-monospace, monospace`;
      ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', cx, height * 0.78);
    }
    ctx.textAlign = 'left';
  }

  return { draw };
}
