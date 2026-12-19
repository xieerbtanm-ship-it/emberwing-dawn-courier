// Emberwing herself: a forgiving little mail plane. Throttle sets the pace,
// pitch trades speed for height, banking turns her, and flying slowly with
// the nose high makes her shudder and stall — recover by lowering the nose.

import { WORLD, terrainHeight, onRunway } from "./world.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function freshPlane() {
  return {
    x: 0, y: 165, z: 1050,        // south of the strip, lined up on ring one
    heading: 0,                    // radians, 0 = north
    pitch: 0.02, roll: 0,
    speed: 52,                     // metres per second
    throttle: 0.62,
    fuel: 100, hull: 100,
    verticalSpeed: 0,
    stalled: false, onGround: false,
    propAngle: 0,
  };
}

// controls: { pitch: -1..1 (pull up positive), roll: -1..1, throttleDelta }
export function stepFlight(p, controls, dt, events) {
  p.throttle = clamp(p.throttle + controls.throttleDelta * dt * 0.55, 0, 1);

  // Pitch and roll answer at every speed, but sluggishly when slow.
  const authority = clamp(p.speed / 46, 0.35, 1.15);
  const targetPitch = clamp(p.pitch + controls.pitch * dt * 0.85 * authority, -0.62, 0.55);
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 7);
  const targetRoll = controls.roll * 1.05;
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 4.2);

  // Banked flight turns; the tighter the bank, the quicker the turn.
  if (!p.onGround) p.heading += Math.sin(p.roll) * dt * 0.62 * authority;
  else p.heading += controls.roll * dt * 0.35; // rudder-ish taxi steering

  // Energy: engine pushes toward a throttle speed, climbing bleeds it off,
  // diving buys it back. That trade is the whole game of flying her well.
  const cruise = 16 + p.throttle * 62;
  p.speed += (cruise - p.speed) * dt * 0.32;
  p.speed -= Math.sin(p.pitch) * dt * 17;
  p.speed = clamp(p.speed, 6, 96);

  p.stalled = !p.onGround && p.speed < 27 && p.pitch > 0.08;
  if (p.stalled) {
    p.pitch -= dt * 0.55;                       // the nose drops on its own
    events.push("stall");
  }

  const lift = p.onGround ? 0 : Math.sin(p.pitch) * p.speed;
  const sink = p.stalled ? -13 : 0;
  p.verticalSpeed = lift + sink - (p.speed < 24 && !p.onGround ? (24 - p.speed) * 0.5 : 0);

  p.x += Math.sin(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  p.z += -Math.cos(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  p.y += p.verticalSpeed * dt;
  if (p.y > WORLD.ceiling) { p.y = WORLD.ceiling; p.pitch = Math.min(p.pitch, 0); }

  // The valley rim turns her gently home instead of ending the sortie.
  const rim = Math.hypot(p.x, p.z);
  if (rim > WORLD.bound) {
    const home = Math.atan2(-p.x, p.z);
    let diff = home - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.heading += clamp(diff, -dt * 0.5, dt * 0.5);
    events.push("rim");
  }

  p.fuel = Math.max(0, p.fuel - dt * (0.15 + p.throttle * 0.6));
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.4);
  p.propAngle += dt * (6 + p.throttle * 46);

  // Ground contact: a gentle arrival on the strip is a landing; anything
  // steep, fast-sideways or into a hillside costs hull, then the sortie.
  const ground = onRunway(p.x, p.z) ? WORLD.runway.y : terrainHeight(p.x, p.z);
  const gearHeight = 2.2;
  if (p.y <= ground + gearHeight) {
    const gentle = p.verticalSpeed > -9.5 && Math.abs(p.roll) < 0.65;
    if (onRunway(p.x, p.z) && gentle && p.speed < 72) {
      if (!p.onGround) events.push("touchdown");
      p.onGround = true;
      p.y = ground + gearHeight;
      p.pitch *= 0.6; p.roll *= 0.6;
      p.speed = Math.max(0, p.speed - dt * (p.throttle > 0.45 ? -6 : 15));
      if (p.speed > 34 && p.pitch > 0.12) p.onGround = false; // she lifts again
    } else if (p.verticalSpeed > -12 && Math.abs(p.roll) < 0.85 && p.speed < 58 && !onRunway(p.x, p.z)) {
      // A rough meadow arrival: survivable, embarrassing, hull-scraping.
      if (!p.onGround) { events.push("rough"); p.hull -= 18; }
      p.onGround = true;
      p.y = ground + gearHeight;
      p.speed = Math.max(0, p.speed - dt * (p.throttle > 0.55 ? -7 : 22));
      if (p.speed > 34 && p.pitch > 0.12) p.onGround = false; // bounce back into the air
    } else {
      events.push("crash");
      p.hull = 0;
      p.y = ground + gearHeight;
      p.speed = 0;
    }
  } else if (p.y > ground + gearHeight + 3) {
    p.onGround = false;
  }
  return p;
}

export const knots = (ms) => Math.round(ms * 1.944);
export const feet = (m) => Math.round(m * 3.281);
export function headingDegrees(rad) {
  let d = Math.round((rad * 180) / Math.PI) % 360;
  if (d < 0) d += 360;
  return d;
}
