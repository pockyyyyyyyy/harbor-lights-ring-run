// Chase camera and perspective projection. The camera rides behind and
// slightly above the Skylark, looking where the pilot looks; every world
// point is turned into a screen point (or null when behind the camera).
export function createCamera(fovDegrees) {
  const focal = 0.5 / Math.tan(((fovDegrees / 2) * Math.PI) / 180);
  return {
    focal,
    /** Build the camera basis from the plane's heading and a smoothed pitch. */
    aim(heading, pitch, width, height) {
      const cosH = Math.cos(heading);
      const sinH = Math.sin(heading);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      return {
        // Forward, right and up in world space.
        fwd: { x: sinH * cosP, y: sinP, z: cosH * cosP },
        right: { x: cosH, y: 0, z: -sinH },
        up: { x: -sinH * sinP, y: cosP, z: -cosH * sinP },
        focal,
        width,
        height,
        centreX: width / 2,
        // The horizon sits a little above the middle so the sea fills the
        // lower frame and the sky keeps room for the sun and clouds.
        horizonY: height * 0.42,
      };
    },
    /** Project a world point; returns {x, y, scale} or null behind the lens. */
    project(cam, point, eye) {
      const dx = point.x - eye.x;
      const dy = point.y - eye.y;
      const dz = point.z - eye.z;
      const z = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
      if (!Number.isFinite(z) || z < 2) return null;
      const x = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
      const y = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
      const scale = (cam.focal * cam.height) / z;
      const sx = cam.centreX + x * scale;
      const sy = cam.horizonY - y * scale;
      // A point almost in the camera's own plane explodes to absurd screen
      // coordinates; it is behind the pilot's shoulder, not in the frame.
      if (
        !Number.isFinite(sx) ||
        !Number.isFinite(sy) ||
        Math.abs(sx - cam.centreX) > cam.width * 30 ||
        Math.abs(sy - cam.horizonY) > cam.height * 30
      ) {
        return null;
      }
      return { x: sx, y: sy, scale, depth: z };
    },
    /** Screen radius of a world radius at a projected point. */
    radius(projected, worldRadius) {
      return worldRadius * projected.scale;
    },
  };
}

/** Where the camera floats: behind the plane, above it, swaying gently. */
export function chaseEye(plane, time) {
  const back = 17;
  const sinH = Math.sin(plane.heading);
  const cosH = Math.cos(plane.heading);
  return {
    x: plane.x - sinH * back,
    y: plane.y + 5.5 + Math.sin(time * 0.7) * 0.25,
    z: plane.z - cosH * back,
  };
}
