// Emberwing Dawn Courier — the sortie itself.
// Thread eight golden rings over the Vale in order, watch fuel and hull,
// then land on the home strip. Clean rings and a soft arrival earn the
// score; a stall, a hillside or an empty tank end the morning early.

import { RINGS, WORLD, makeTrees, makeClouds, terrainHeight, onRunway } from "./world.js";
import { freshPlane, stepFlight } from "./flight.js";
import { Camera, paintSky, paintTerrain, paintRiver, paintRunway, paintBuildings,
  paintTrees, paintClouds, paintRings, paintPlaneChase, paintCockpit } from "./render.js";
import { paintHud, paintTitle, paintEnd, paintPaused } from "./hud.js";
import { PilotInput } from "./input.js";
import { CourierAudio } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
if (!ctx) document.getElementById("fallback").hidden = false;

const trees = makeTrees();
const clouds = makeClouds();
const input = new PilotInput(canvas);
const audio = new CourierAudio();

class Sortie {
  constructor() { this.reset("title"); }

  reset(state) {
    this.state = state;               // title | flying | paused | won | lost
    this.plane = freshPlane();
    this.view = "chase";
    this.ringsDone = 0;
    this.score = 0;
    this.elapsed = 0;
    this.banner = "";
    this.bannerUntil = -1;
    this.endReason = "";
    this.button = null;
    this.stallBeepAt = 0;
    this.landedAt = null;
  }

  objectiveLine() {
    if (this.ringsDone < RINGS.length) return `Thread ring ${this.ringsDone + 1} — ${RINGS[this.ringsDone].note}`;
    return "All rings threaded — land on the home strip";
  }

  target() {
    if (this.ringsDone < RINGS.length) return RINGS[this.ringsDone];
    return { x: 0, y: WORLD.runway.y, z: -170 };
  }

  targetBearing() {
    const t = this.target();
    return Math.atan2(t.x - this.plane.x, -(t.z - this.plane.z));
  }

  targetLine() {
    const t = this.target();
    const dist = Math.round(Math.hypot(t.x - this.plane.x, t.z - this.plane.z));
    return this.ringsDone < RINGS.length
      ? `Next ring ${dist} m ahead of the arrow`
      : `Home strip ${dist} m — slow, gentle, lined up`;
  }

  gradeLine() {
    if (this.score >= 1500) return "Grade: Dawn Ace — the valley salutes you.";
    if (this.score >= 1150) return "Grade: Trusted Courier of the Vale.";
    if (this.score >= 850) return "Grade: Steady Hand, mail intact.";
    return "Grade: Delivered, eventually. Dawn forgives.";
  }

  announce(text) {
    this.banner = text;
    this.bannerUntil = this.elapsed + 2.6;
  }

  checkRing() {
    if (this.ringsDone >= RINGS.length) return;
    const ring = RINGS[this.ringsDone];
    const p = this.plane;
    // Distance from the ring's centre, measured in the ring's own plane:
    // close to the centre and crossing the plane means threaded.
    const fx = Math.sin(ring.heading), fz = -Math.cos(ring.heading);
    const along = (p.x - ring.x) * fx + (p.z - ring.z) * fz;
    const across = Math.hypot(p.x - ring.x - along * fx, p.y - ring.y, p.z - ring.z - along * fz);
    if (Math.abs(along) < 26 && across < ring.radius - 6) {
      const centred = 1 - across / ring.radius;
      const points = 100 + Math.round(centred * 60);
      this.score += points;
      this.ringsDone += 1;
      audio.ring();
      this.announce(this.ringsDone >= RINGS.length
        ? "ALL RINGS THREADED — LAND HER HOME"
        : `RING ${this.ringsDone} THREADED  +${points}`);
    }
  }

  finish(won, reason) {
    this.state = won ? "won" : "lost";
    this.endReason = reason;
    if (won) {
      this.score += Math.round(this.plane.fuel) * 2 + Math.round(this.plane.hull) * 2;
      this.score += Math.max(0, 360 - Math.round(this.elapsed));
      audio.touchdown();
    } else {
      audio.thump();
    }
    audio.engine(0, false);
  }

  update(dt) {
    if (this.state !== "flying") return;
    this.elapsed += dt;
    const events = [];
    stepFlight(this.plane, input.controls(), dt, events);
    this.checkRing();
    audio.engine(this.plane.throttle, true);
    for (const event of events) {
      if (event === "stall" && this.elapsed > this.stallBeepAt) {
        audio.stallWarn();
        this.stallBeepAt = this.elapsed + 0.9;
      }
      if (event === "rim") this.announce("THE VALLEY RIM — TURNING HER HOME");
      if (event === "rough") {
        audio.thump();
        this.announce("ROUGH MEADOW ARRIVAL — HULL SCRAPED");
      }
      if (event === "touchdown") {
        if (this.ringsDone >= RINGS.length) this.announce("TOUCHDOWN — ROLL HER TO A STOP");
        else this.announce("DOWN EARLY — THROTTLE UP AND FLY THE RINGS");
      }
      if (event === "crash") {
        this.finish(false, "Emberwing came down hard. The mail is damp, the pilot is fine.");
        return;
      }
    }
    if (this.plane.hull <= 0) {
      this.finish(false, "Her hull gave out over the Vale.");
      return;
    }
    if (this.plane.onGround && this.ringsDone >= RINGS.length && this.plane.speed < 4
      && onRunway(this.plane.x, this.plane.z)) {
      this.finish(true, "");
      return;
    }
    if (this.plane.fuel <= 0 && this.plane.onGround && this.plane.speed < 4) {
      this.finish(false, "Out of fuel short of home. The walk back is long.");
    }
  }

  gauges() {
    const p = this.plane;
    return [
      p.speed / 96,
      p.y / 720,
      ((p.heading % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2),
      0.5 + p.verticalSpeed / 60,
      p.fuel / 100,
      p.hull / 100,
    ];
  }

  draw(time) {
    const w = canvas.width, h = canvas.height;
    const cam = new Camera(this.plane, this.view, w, h);
    paintSky(ctx, w, h, time);
    paintTerrain(ctx, cam, this.plane);
    paintRiver(ctx, cam, this.plane, time);
    paintRunway(ctx, cam, time);
    paintBuildings(ctx, cam, this.plane);
    paintTrees(ctx, cam, this.plane, trees);
    paintRings(ctx, cam, this.plane, this.ringsDone, time);
    paintClouds(ctx, cam, clouds, time);
    if (this.view === "cockpit") paintCockpit(ctx, cam, this.plane, time, this.gauges());
    else paintPlaneChase(ctx, cam, this.plane, time);
    paintHud(ctx, w, h, this);
    if (this.state === "title") this.button = paintTitle(ctx, w, h);
    else if (this.state === "won" || this.state === "lost") this.button = paintEnd(ctx, w, h, this);
    else if (this.state === "paused") this.button = paintPaused(ctx, w, h);
    else this.button = null;
  }
}

const game = new Sortie();

// Deterministic stills for the entry screenshots: ?shot=cover|cockpit|title|landed
// Each poses the real game in a real moment of the sortie and holds it there.
const shot = new URLSearchParams(location.search).get("shot");
function poseForShot(name) {
  if (name === "cover") {
    Object.assign(game.plane, { x: -40, y: 160, z: 880, heading: 0.06, pitch: 0.03, roll: -0.18, speed: 58, throttle: 0.68, fuel: 86, verticalSpeed: 1.7 });
    game.state = "flying"; game.elapsed = 24; game.score = 0;
    game.announce("RING 1 — OVER THE HOME MEADOWS");
    game.bannerUntil = 999;
  } else if (name === "ridge") {
    Object.assign(game.plane, { x: -420, y: 272, z: -40, heading: -0.62, pitch: 0.05, roll: -0.3, speed: 63, throttle: 0.74, fuel: 61, verticalSpeed: 3.1 });
    game.state = "flying"; game.ringsDone = 2; game.elapsed = 118; game.score = 305;
    game.announce("CLIMBING TO THE PINE RIDGE");
    game.bannerUntil = 999;
  } else if (name === "cockpit") {
    Object.assign(game.plane, { x: 18, y: 74, z: 300, heading: -0.04, pitch: -0.07, roll: 0.05, speed: 41, throttle: 0.34, fuel: 38, verticalSpeed: -2.9 });
    game.state = "flying"; game.view = "cockpit"; game.ringsDone = 8; game.elapsed = 286; game.score = 1240;
    game.announce("FINAL APPROACH — SLOW AND GENTLE");
    game.bannerUntil = 999;
  } else if (name === "title") {
    Object.assign(game.plane, { x: 180, y: 230, z: 700, heading: -0.22, pitch: 0.02, roll: 0.22, speed: 55, throttle: 0.62 });
    game.state = "title";
  } else if (name === "landed") {
    Object.assign(game.plane, { x: 0, y: WORLD.runway.y + 2.2, z: -190, heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0, fuel: 34, hull: 92, onGround: true });
    game.state = "won"; game.ringsDone = 8; game.elapsed = 312; game.score = 1472;
  }
}
if (shot) poseForShot(shot);

function handleKeys() {
  if (input.takePress("m")) audio.toggleMute();
  if (input.takePress("c") && game.state === "flying") {
    game.view = game.view === "chase" ? "cockpit" : "chase";
  }
  if (input.takePress("p")) {
    if (game.state === "flying") { game.state = "paused"; audio.engine(0, false); }
    else if (game.state === "paused") game.state = "flying";
  }
  if (input.takePress("r") && game.state !== "title") {
    game.reset("flying");
    game.announce("A FRESH DAWN — RING 1 AHEAD");
  }
  if (input.takePress("enter") || input.takePress(" ")) {
    audio.wake();
    if (game.state === "title" || game.state === "won" || game.state === "lost") {
      game.reset("flying");
      game.announce("RING 1 — OVER THE HOME MEADOWS");
    } else if (game.state === "paused") game.state = "flying";
  }
  const click = input.takeClick();
  if (click) {
    audio.wake();
    const b = game.button;
    if (b && click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h
      && game.state !== "flying" && game.state !== "paused") {
      game.reset("flying");
      game.announce("RING 1 — OVER THE HOME MEADOWS");
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  if (!shot) {
    if (game.state === "title") {
      // The title sortie drifts gently over the meadows behind the card.
      game.plane.heading += dt * 0.045;
      game.plane.roll = Math.sin(now / 2600) * 0.16;
      game.plane.x += Math.sin(game.plane.heading) * game.plane.speed * dt;
      game.plane.z += -Math.cos(game.plane.heading) * game.plane.speed * dt;
      game.plane.y = 215 + Math.sin(now / 3400) * 16;
      game.plane.propAngle += dt * 30;
      if (Math.hypot(game.plane.x, game.plane.z) > 1500) {
        game.plane.x *= 0.4; game.plane.z = 900; game.plane.heading = 0;
      }
    } else {
      game.update(dt);
    }
  }
  game.draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for play-testing from the console.
window.emberwing = { game, terrainHeight };
