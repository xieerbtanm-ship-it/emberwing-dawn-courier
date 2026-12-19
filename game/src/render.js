// Painting the Vale: a small hand-rolled 3D painter on a 2D canvas.
// Terrain cells, the river, runway, houses, pines, clouds and dawn rings
// are projected from world metres and drawn far-to-near; Emberwing herself
// is drawn as a lit little aeroplane in chase view, or from her cockpit.

import { WORLD, RINGS, BUILDINGS, terrainHeight, terrainColour, riverCentreX } from "./world.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Camera {
  constructor(plane, view, width, height) {
    this.w = width; this.h = height;
    this.f = height * 1.18;
    const back = view === "cockpit" ? 0 : 34;
    const up = view === "cockpit" ? 3.2 : 11;
    const fx = Math.sin(plane.heading), fz = -Math.cos(plane.heading);
    this.x = plane.x - fx * back;
    this.y = plane.y + up - Math.sin(plane.pitch) * back * 0.55;
    this.z = plane.z - fz * back;
    const cp = Math.cos(plane.pitch * 0.72), sp = Math.sin(plane.pitch * 0.72);
    this.fwd = [fx * cp, sp, fz * cp];
    this.right = [Math.cos(plane.heading), 0, Math.sin(plane.heading)];
    this.upv = [
      this.right[1] * this.fwd[2] - this.right[2] * this.fwd[1],
      this.right[2] * this.fwd[0] - this.right[0] * this.fwd[2],
      this.right[0] * this.fwd[1] - this.right[1] * this.fwd[0],
    ];
    this.roll = plane.roll * 0.55; // the horizon leans, but never fights you
  }

  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    const cz = dx * this.fwd[0] + dy * this.fwd[1] + dz * this.fwd[2];
    if (cz < 2) return null;
    let cx = dx * this.right[0] + dy * this.right[1] + dz * this.right[2];
    let cy = dx * this.upv[0] + dy * this.upv[1] + dz * this.upv[2];
    const cos = Math.cos(this.roll), sin = Math.sin(this.roll);
    const rx = cx * cos - cy * sin, ry = cx * sin + cy * cos;
    cx = rx; cy = ry;
    return {
      x: this.w / 2 + (cx / cz) * this.f,
      y: this.h * 0.52 - (cy / cz) * this.f,
      z: cz,
      scale: this.f / cz,
    };
  }
}

function poly(ctx, points, fill) {
  if (points.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function paintSky(ctx, w, h, time) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#2e5f9e");
  g.addColorStop(0.42, "#7db3dd");
  g.addColorStop(0.68, "#f6cf96");
  g.addColorStop(0.82, "#f9b877");
  g.addColorStop(1, "#e8906a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // The low dawn sun, east over the river, with a soft halo.
  const sx = w * 0.8, sy = h * 0.3;
  const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 240);
  halo.addColorStop(0, "rgba(255,236,180,0.95)");
  halo.addColorStop(0.18, "rgba(255,205,120,0.55)");
  halo.addColorStop(1, "rgba(255,190,110,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 250, sy - 250, 500, 500);
  ctx.beginPath();
  ctx.arc(sx, sy, 34 + Math.sin(time * 0.7) * 1.5, 0, Math.PI * 2);
  ctx.fillStyle = "#fff3cf";
  ctx.fill();
}

export function paintTerrain(ctx, cam, plane) {
  const step = 95;
  const reach = 2600;
  const x0 = Math.floor((plane.x - reach) / step) * step;
  const z0 = Math.floor((plane.z - reach) / step) * step;
  const cells = [];
  for (let x = x0; x < plane.x + reach; x += step) {
    for (let z = z0; z < plane.z + reach; z += step) {
      const cx = x + step / 2, cz = z + step / 2;
      const dist = Math.hypot(cx - plane.x, cz - plane.z);
      if (dist > reach) continue;
      // Skip cells plainly behind the camera before paying for corners.
      const probe = cam.project(cx, terrainHeight(cx, cz), cz);
      if (!probe) continue;
      if (probe.x < -420 || probe.x > cam.w + 420 || probe.y < -320 || probe.y > cam.h + 420) continue;
      cells.push({ x, z, dist, h: terrainHeight(cx, cz) });
    }
  }
  cells.sort((a, b) => b.dist - a.dist);
  for (const c of cells) {
    const corners = [
      [c.x, c.z], [c.x + step, c.z], [c.x + step, c.z + step], [c.x, c.z + step],
    ].map(([x, z]) => cam.project(x, terrainHeight(x, z) - 1.5, z));
    if (corners.some((p) => !p)) continue;
    poly(ctx, corners, terrainColour(c.x + step / 2, c.z + step / 2, c.h));
    // A whisper of dawn haze on the far cells sells the distance.
    if (c.dist > 1500) {
      ctx.fillStyle = `rgba(246,205,160,${clamp((c.dist - 1500) / 2600, 0, 0.42)})`;
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function paintRiver(ctx, cam, plane, time) {
  const segments = [];
  for (let z = plane.z - 2400; z < plane.z + 2400; z += 120) {
    const cx = riverCentreX(z);
    if (Math.hypot(cx - plane.x, z - plane.z) > 2600) continue;
    segments.push(z);
  }
  segments.sort((a, b) => Math.abs(b - plane.z) - Math.abs(a - plane.z));
  for (const z of segments) {
    const a = riverCentreX(z), b = riverCentreX(z + 120);
    const pts = [
      cam.project(a - 34, 7, z), cam.project(a + 34, 7, z),
      cam.project(b + 34, 7, z + 120), cam.project(b - 34, 7, z + 120),
    ];
    if (pts.some((p) => !p)) continue;
    const glint = 0.5 + 0.5 * Math.sin(time * 1.6 + z * 0.02);
    poly(ctx, pts, `rgb(${Math.round(62 + glint * 46)},${Math.round(138 + glint * 40)},${Math.round(186 + glint * 30)})`);
  }
}

export function paintRunway(ctx, cam, time) {
  const r = WORLD.runway;
  const quad = (x1, z1, x2, z2, y, fill) => poly(ctx, [
    cam.project(x1, y, z1), cam.project(x2, y, z1),
    cam.project(x2, y, z2), cam.project(x1, y, z2),
  ], fill);
  quad(-r.halfWidth - 7, r.zNorth - 26, r.halfWidth + 7, r.zSouth + 26, r.y + 0.2, "#8a7a5c");
  quad(-r.halfWidth, r.zNorth, r.halfWidth, r.zSouth, r.y + 0.6, "#3c4149");
  quad(-1.1, r.zNorth + 12, 1.1, r.zSouth - 12, r.y + 0.9, "#f4ead2"); // centreline base
  for (let z = r.zNorth + 30; z < r.zSouth - 20; z += 58) {
    quad(-r.halfWidth + 2.5, z, r.halfWidth - 2.5, z + 3.2, r.y + 1, "rgba(244,234,210,0.5)");
  }
  // Threshold piano keys at the north end she lands toward.
  for (let i = -3; i <= 3; i++) {
    quad(i * 4.6 - 1.5, r.zNorth + 8, i * 4.6 + 1.5, r.zNorth + 52, r.y + 1.1, "#fbf6e6");
  }
  // Edge lamps, lit amber for the dawn arrival.
  for (let z = r.zNorth; z <= r.zSouth; z += 64) {
    for (const side of [-1, 1]) {
      const p = cam.project(side * (r.halfWidth + 4), r.y + 2.4, z);
      if (!p) continue;
      const s = clamp(p.scale * 1.5, 1.4, 7);
      ctx.beginPath();
      ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
      ctx.fillStyle = Math.sin(time * 3 + z) > -0.4 ? "#ffd98a" : "#c99b4e";
      ctx.fill();
    }
  }
}

export function paintBuildings(ctx, cam, plane) {
  const roofs = ["#a84f3a", "#7a4a56", "#b06a35"];
  const walls = ["#e8dcc4", "#dcc9a8", "#efe3cc"];
  const sorted = [...BUILDINGS].sort(
    (a, b) => Math.hypot(b[0] - plane.x, b[1] - plane.z) - Math.hypot(a[0] - plane.x, a[1] - plane.z),
  );
  sorted.forEach(([x, z, w, d, h, tone], i) => {
    const base = terrainHeight(x, z);
    const c = [
      [x - w / 2, z - d / 2], [x + w / 2, z - d / 2],
      [x + w / 2, z + d / 2], [x - w / 2, z + d / 2],
    ];
    const top = c.map(([px, pz]) => cam.project(px, base + h, pz));
    const bot = c.map(([px, pz]) => cam.project(px, base, pz));
    if (top.some((p) => !p) || bot.some((p) => !p)) return;
    for (let f = 0; f < 4; f++) {
      const n = (f + 1) % 4;
      poly(ctx, [bot[f], bot[n], top[n], top[f]], walls[tone]);
    }
    const ridge = cam.project(x, base + h + h * 0.42, z);
    if (ridge) {
      poly(ctx, [top[0], top[1], ridge], roofs[tone]);
      poly(ctx, [top[1], top[2], ridge], roofs[tone]);
      poly(ctx, [top[2], top[3], ridge], roofs[(tone + 1) % 3]);
      poly(ctx, [top[3], top[0], ridge], roofs[(tone + 1) % 3]);
    }
    // One lit window per house: the village is awake for the mail.
    const win = cam.project(x + (i % 3 - 1) * w * 0.22, base + h * 0.55, z + d / 2 + 0.4);
    if (win && win.scale > 0.25) {
      ctx.fillStyle = "#ffd98a";
      const s = clamp(win.scale * 2.4, 1.5, 6);
      ctx.fillRect(win.x - s / 2, win.y - s / 2, s, s * 1.3);
    }
  });
}

export function paintTrees(ctx, cam, plane, trees) {
  const near = trees
    .filter((t) => Math.hypot(t.x - plane.x, t.z - plane.z) < 1900)
    .sort((a, b) => Math.hypot(b.x - plane.x, b.z - plane.z) - Math.hypot(a.x - plane.x, a.z - plane.z));
  for (const t of near) {
    const base = cam.project(t.x, t.y, t.z);
    const tip = cam.project(t.x, t.y + 17 * t.s, t.z);
    if (!base || !tip || base.x < -60 || base.x > cam.w + 60) continue;
    const wdt = clamp(base.scale * 5.2 * t.s, 1, 30);
    const dark = t.tone < 0.5 ? "#2e5d3a" : "#386b40";
    ctx.beginPath();
    ctx.moveTo(base.x - wdt, base.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(base.x + wdt, base.y);
    ctx.closePath();
    ctx.fillStyle = dark;
    ctx.fill();
    if (base.scale > 0.55) { // a second, lighter tier up close
      ctx.beginPath();
      ctx.moveTo(base.x - wdt * 0.66, base.y - (base.y - tip.y) * 0.42);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(base.x + wdt * 0.66, base.y - (base.y - tip.y) * 0.42);
      ctx.closePath();
      ctx.fillStyle = "#47804e";
      ctx.fill();
    }
  }
}

export function paintClouds(ctx, cam, clouds, time) {
  const sorted = [...clouds].sort(
    (a, b) => Math.hypot(b.x - cam.x, b.z - cam.z) - Math.hypot(a.x - cam.x, a.z - cam.z),
  );
  for (const c of sorted) {
    const driftX = c.x + ((time * c.drift) % 900);
    const p = cam.project(driftX, c.y, c.z);
    if (!p || p.z < 260 || p.x < -420 || p.x > cam.w + 420 || p.y < -220 || p.y > cam.h * 0.72) continue;
    const s = clamp(p.scale * c.s, 12, 205);
    ctx.fillStyle = "rgba(255,244,226,0.68)";
    for (const [ox, oy, r] of [[-0.55, 0.08, 0.52], [0, -0.12, 0.72], [0.58, 0.06, 0.55], [0.1, 0.16, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.4, r * s, r * s * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(249,184,119,0.35)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + s * 0.17, s * 0.92, s * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// A dawn ring: a glowing hoop standing in the sky, gold for the next gate,
// teal for the ones still waiting, faint once threaded.
export function paintRings(ctx, cam, plane, nextIndex, time) {
  const order = RINGS.map((r, i) => i)
    .sort((a, b) => Math.hypot(RINGS[b].x - plane.x, RINGS[b].z - plane.z)
      - Math.hypot(RINGS[a].x - plane.x, RINGS[a].z - plane.z));
  for (const i of order) {
    const ring = RINGS[i];
    const rightX = Math.cos(ring.heading), rightZ = Math.sin(ring.heading);
    const pts = [];
    for (let a = 0; a <= 40; a++) {
      const t = (a / 40) * Math.PI * 2;
      pts.push(cam.project(
        ring.x + rightX * Math.cos(t) * ring.radius,
        ring.y + Math.sin(t) * ring.radius,
        ring.z + rightZ * Math.cos(t) * ring.radius,
      ));
    }
    if (pts.some((p) => !p)) continue;
    const isNext = i === nextIndex;
    const done = i < nextIndex;
    const pulse = isNext ? 0.75 + 0.25 * Math.sin(time * 4.2) : 1;
    ctx.beginPath();
    pts.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = done ? "rgba(160,220,200,0.28)"
      : isNext ? `rgba(255,196,64,${0.95 * pulse})` : "rgba(64,205,196,0.75)";
    ctx.lineWidth = clamp(pts[0].scale * (isNext ? 3.4 : 2.2), 2, 17);
    ctx.shadowColor = isNext ? "rgba(255,180,60,0.9)" : "rgba(64,205,196,0.6)";
    ctx.shadowBlur = isNext ? 22 : 9;
    ctx.stroke();
    ctx.shadowBlur = 0;
    if (isNext) { // a beacon of light so the gate reads from far off
      const c = cam.project(ring.x, ring.y, ring.z);
      const top = cam.project(ring.x, ring.y + 320, ring.z);
      if (c && top) {
        const grad = ctx.createLinearGradient(c.x, c.y, top.x, top.y);
        grad.addColorStop(0, "rgba(255,205,90,0.34)");
        grad.addColorStop(1, "rgba(255,205,90,0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = clamp(c.scale * 7, 3, 30);
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
      }
      const label = cam.project(ring.x, ring.y + ring.radius + 26, ring.z);
      if (label && label.scale > 0.16) {
        ctx.font = `700 ${clamp(label.scale * 30, 13, 30)}px Georgia, serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#fff2cf";
        ctx.strokeStyle = "rgba(70,40,0,0.75)";
        ctx.lineWidth = 4;
        const text = `RING ${i + 1}`;
        ctx.strokeText(text, label.x, label.y);
        ctx.fillText(text, label.x, label.y);
      }
    }
  }
}

// Emberwing from behind and above: cream fuselage, ember-red wings, a mail
// satchel stripe, glass canopy, spinning prop blur and lit nav lamps.
export function paintPlaneChase(ctx, cam, plane, time) {
  const shadowAt = cam.project(plane.x, terrainHeight(plane.x, plane.z) + 1, plane.z);
  if (shadowAt && plane.y - terrainHeight(plane.x, plane.z) < 330) {
    ctx.beginPath();
    ctx.ellipse(shadowAt.x, shadowAt.y, clamp(shadowAt.scale * 15, 4, 90),
      clamp(shadowAt.scale * 4.5, 2, 26), 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(30,45,35,0.32)";
    ctx.fill();
  }
  const cx = cam.w / 2;
  const cy = cam.h * 0.66 + Math.sin(time * 2.1) * 2.5 + plane.pitch * -46;
  const s = cam.h / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.82);
  ctx.scale(s, s);
  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 18, 6);
    ctx.lineTo(side * 196, -16 - Math.abs(plane.roll) * side * 6);
    ctx.lineTo(side * 204, 2);
    ctx.lineTo(side * 30, 30);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -20, 0, 34);
    g.addColorStop(0, "#e85d3d");
    g.addColorStop(1, "#b83a24");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(90,25,10,0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Cream tip and a gold mail stripe.
    ctx.beginPath();
    ctx.moveTo(side * 168, -12);
    ctx.lineTo(side * 196, -16);
    ctx.lineTo(side * 204, 2);
    ctx.lineTo(side * 172, 8);
    ctx.closePath();
    ctx.fillStyle = "#f7ead2";
    ctx.fill();
    ctx.fillStyle = "#f2b544";
    ctx.fillRect(side > 0 ? 58 : -70, 2, 12, 20);
  };
  wing(-1); wing(1);
  // Tailplane and fin.
  ctx.beginPath();
  ctx.moveTo(-72, 58); ctx.lineTo(72, 58); ctx.lineTo(56, 76); ctx.lineTo(-56, 76);
  ctx.closePath();
  ctx.fillStyle = "#c94a2e";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 62); ctx.lineTo(0, 6); ctx.lineTo(9, 62);
  ctx.closePath();
  ctx.fillStyle = "#e85d3d";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 34, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#f7ead2";
  ctx.fill();
  // Fuselage tapering to the tail, nose away from us.
  ctx.beginPath();
  ctx.moveTo(-24, 66);
  ctx.quadraticCurveTo(-30, -6, -15, -58);
  ctx.quadraticCurveTo(0, -78, 15, -58);
  ctx.quadraticCurveTo(30, -6, 24, 66);
  ctx.quadraticCurveTo(0, 78, -24, 66);
  ctx.closePath();
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, "#e9d9ba");
  body.addColorStop(0.5, "#fff6e0");
  body.addColorStop(1, "#dcc49c");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(110,80,40,0.5)";
  ctx.stroke();
  // Canopy glass with dawn on it.
  ctx.beginPath();
  ctx.ellipse(0, -26, 14, 27, 0, 0, Math.PI * 2);
  const glass = ctx.createLinearGradient(-14, -50, 14, 0);
  glass.addColorStop(0, "#bfe6f5");
  glass.addColorStop(0.55, "#4d84a8");
  glass.addColorStop(1, "#2c567a");
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-5, -38, 4.5, 11, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fill();
  // Propeller blur disc at the nose.
  ctx.beginPath();
  ctx.ellipse(0, -66, 58, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(60,50,45,0.28)";
  ctx.fill();
  ctx.save();
  ctx.translate(0, -66);
  ctx.rotate(plane.propAngle);
  ctx.fillStyle = "rgba(70,52,38,0.8)";
  ctx.fillRect(-56, -3, 112, 6);
  ctx.restore();
  // Lit navigation lamps: red port, green starboard, white tail strobe.
  const lamp = (x, y, colour, on) => {
    ctx.beginPath();
    ctx.arc(x, y, on ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.shadowColor = colour;
    ctx.shadowBlur = on ? 16 : 4;
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  lamp(-200, -6, "#ff4b3e", true);
  lamp(200, -6, "#3ee08a", true);
  lamp(0, 72, "#ffffff", Math.sin(time * 6) > 0.55);
  ctx.restore();
}

// From the seat: a wooden dash, six lit brass-rimmed gauges, the nose and
// prop ahead, canopy pillars framing the valley.
export function paintCockpit(ctx, cam, plane, time, gauges) {
  const w = cam.w, h = cam.h, s = h / 720;
  // Nose and prop.
  ctx.save();
  ctx.translate(w / 2, h * 0.72);
  ctx.rotate(-plane.roll * 0.35);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-86, 130);
  ctx.quadraticCurveTo(-58, -28, -18, -64);
  ctx.quadraticCurveTo(0, -76, 18, -64);
  ctx.quadraticCurveTo(58, -28, 86, 130);
  ctx.closePath();
  const nose = ctx.createLinearGradient(-80, 0, 80, 0);
  nose.addColorStop(0, "#c94a2e");
  nose.addColorStop(0.5, "#ef734d");
  nose.addColorStop(1, "#a83a22");
  ctx.fillStyle = nose;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -70, 150, 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(60,50,45,0.24)";
  ctx.fill();
  ctx.save();
  ctx.translate(0, -70);
  ctx.rotate(plane.propAngle);
  ctx.fillStyle = "rgba(70,52,38,0.75)";
  ctx.fillRect(-148, -4, 296, 8);
  ctx.restore();
  ctx.restore();
  // Canopy pillars.
  ctx.fillStyle = "rgba(43,32,24,0.92)";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + side * w * 0.5, h);
    ctx.lineTo(w / 2 + side * w * 0.335, h * 0.34);
    ctx.lineTo(w / 2 + side * w * 0.385, h * 0.32);
    ctx.lineTo(w / 2 + side * w * 0.5, h * 0.78);
    ctx.closePath();
    ctx.fill();
  }
  // Dashboard.
  const dashY = h * 0.8;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, dashY + 34 * s);
  ctx.quadraticCurveTo(w / 2, dashY - 52 * s, w, dashY + 34 * s);
  ctx.lineTo(w, h);
  ctx.closePath();
  const wood = ctx.createLinearGradient(0, dashY, 0, h);
  wood.addColorStop(0, "#5a3d28");
  wood.addColorStop(1, "#332216");
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.strokeStyle = "#c99b4e";
  ctx.lineWidth = 3 * s;
  ctx.stroke();
  // Six lit gauges.
  const labels = ["SPD", "ALT", "HDG", "CLIMB", "FUEL", "HULL"];
  gauges.forEach((value, i) => {
    const gx = w / 2 + (i - 2.5) * 118 * s;
    const gy = dashY + 62 * s;
    const r = 46 * s;
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fillStyle = "#171d26";
    ctx.fill();
    ctx.strokeStyle = "#d8a94e";
    ctx.lineWidth = 4 * s;
    ctx.shadowColor = "rgba(255,190,80,0.65)";
    ctx.shadowBlur = 13 * s;
    ctx.stroke();
    ctx.shadowBlur = 0;
    for (let tick = 0; tick <= 10; tick++) {
      const a = Math.PI * 0.75 + (tick / 10) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78);
      ctx.lineTo(gx + Math.cos(a) * r * 0.92, gy + Math.sin(a) * r * 0.92);
      ctx.strokeStyle = "#ffe9c4";
      ctx.lineWidth = 2 * s;
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + clamp(value, 0, 1) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(a) * r * 0.72, gy + Math.sin(a) * r * 0.72);
    ctx.strokeStyle = "#ffb84d";
    ctx.lineWidth = 4 * s;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, gy, 5 * s, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe9c4";
    ctx.fill();
    ctx.font = `700 ${15 * s}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd98a";
    ctx.fillText(labels[i], gx, gy + r * 0.58);
  });
  // A paper mail tag swinging from the dash.
  ctx.save();
  ctx.translate(w * 0.72, dashY + 6 * s);
  ctx.rotate(Math.sin(time * 2.3) * 0.14 - plane.roll * 0.3);
  ctx.fillStyle = "#f7ead2";
  ctx.fillRect(-34 * s, 0, 68 * s, 42 * s);
  ctx.strokeStyle = "#a83a22";
  ctx.strokeRect(-34 * s, 0, 68 * s, 42 * s);
  ctx.font = `700 ${13 * s}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = "#7a3a20";
  ctx.fillText("DAWN", 0, 18 * s);
  ctx.fillText("MAIL", 0, 34 * s);
  ctx.restore();
}
