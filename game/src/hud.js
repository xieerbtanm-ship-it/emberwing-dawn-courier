// The lit instruments and paper-chart overlays: compass tape across the top,
// speed and altitude tapes at the sides, throttle/fuel/hull bars, the ring
// counter, a target arrow, and the title / briefing / end cards.

import { knots, feet, headingDegrees } from "./flight.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const INK = "#ffe9c4";
const AMBER = "#ffb84d";

function panel(ctx, x, y, w, h, s) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12 * s);
  ctx.fillStyle = "rgba(16,24,36,0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,205,120,0.55)";
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, colour, s) {
  ctx.fillStyle = "rgba(255,233,196,0.18)";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = "rgba(255,233,196,0.5)";
  ctx.lineWidth = 1 * s;
  ctx.strokeRect(x, y, w, h);
}

export function paintCompass(ctx, w, s, headingRad) {
  const deg = headingDegrees(headingRad);
  const bw = 430 * s, bx = w / 2 - bw / 2, by = 16 * s;
  panel(ctx, bx, by, bw, 52 * s, s);
  ctx.save();
  ctx.beginPath();
  ctx.rect(bx + 6 * s, by + 4 * s, bw - 12 * s, 44 * s);
  ctx.clip();
  ctx.font = `700 ${19 * s}px Georgia, serif`;
  ctx.textAlign = "center";
  const firstTick = Math.floor((deg - 60) / 15) * 15;
  for (let d = firstTick; d <= deg + 60; d += 15) {
    const shown = ((d % 360) + 360) % 360;
    const x = w / 2 + (d - deg) * 3.4 * s;
    const name = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" }[shown];
    ctx.fillStyle = name ? AMBER : INK;
    ctx.fillText(name ?? String(Math.round(shown / 10)), x, by + 34 * s);
    ctx.fillRect(x - 1 * s, by + 40 * s, 2 * s, 7 * s);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 9 * s, by + 2 * s);
  ctx.lineTo(w / 2 + 9 * s, by + 2 * s);
  ctx.lineTo(w / 2, by + 16 * s);
  ctx.closePath();
  ctx.fillStyle = "#ffcf5e";
  ctx.fill();
}

export function paintHud(ctx, w, h, game) {
  const s = h / 720;
  const p = game.plane;
  paintCompass(ctx, w, s, p.heading);

  // Speed tape, left.
  panel(ctx, 22 * s, h * 0.3, 118 * s, 250 * s, s);
  ctx.textAlign = "center";
  ctx.font = `700 ${16 * s}px Georgia, serif`;
  ctx.fillStyle = AMBER;
  ctx.fillText("SPEED", 81 * s, h * 0.3 + 28 * s);
  ctx.font = `700 ${44 * s}px Georgia, serif`;
  ctx.fillStyle = INK;
  ctx.fillText(String(knots(p.speed)), 81 * s, h * 0.3 + 78 * s);
  ctx.font = `${15 * s}px Georgia, serif`;
  ctx.fillText("knots", 81 * s, h * 0.3 + 102 * s);
  bar(ctx, 40 * s, h * 0.3 + 122 * s, 82 * s, 12 * s, p.speed / 96, "#7fd4c1", s);
  ctx.font = `700 ${15 * s}px Georgia, serif`;
  ctx.fillStyle = AMBER;
  ctx.fillText("THROTTLE", 81 * s, h * 0.3 + 162 * s);
  bar(ctx, 40 * s, h * 0.3 + 174 * s, 82 * s, 12 * s, p.throttle, AMBER, s);
  ctx.fillStyle = INK;
  ctx.font = `${15 * s}px Georgia, serif`;
  ctx.fillText(`${Math.round(p.throttle * 100)}%`, 81 * s, h * 0.3 + 214 * s);

  // Altitude tape, right.
  const rx = w - 140 * s;
  panel(ctx, rx, h * 0.3, 118 * s, 250 * s, s);
  ctx.font = `700 ${16 * s}px Georgia, serif`;
  ctx.fillStyle = AMBER;
  ctx.fillText("ALTITUDE", rx + 59 * s, h * 0.3 + 28 * s);
  ctx.font = `700 ${40 * s}px Georgia, serif`;
  ctx.fillStyle = INK;
  ctx.fillText(String(feet(p.y)), rx + 59 * s, h * 0.3 + 78 * s);
  ctx.font = `${15 * s}px Georgia, serif`;
  ctx.fillText("feet", rx + 59 * s, h * 0.3 + 102 * s);
  const vs = Math.round(p.verticalSpeed * 196.85);
  ctx.font = `700 ${15 * s}px Georgia, serif`;
  ctx.fillStyle = AMBER;
  ctx.fillText("CLIMB", rx + 59 * s, h * 0.3 + 140 * s);
  ctx.font = `700 ${24 * s}px Georgia, serif`;
  ctx.fillStyle = vs < -700 ? "#ff8a70" : INK;
  ctx.fillText(`${vs > 0 ? "+" : ""}${vs}`, rx + 59 * s, h * 0.3 + 172 * s);
  ctx.font = `${13 * s}px Georgia, serif`;
  ctx.fillText("ft / min", rx + 59 * s, h * 0.3 + 194 * s);
  ctx.font = `700 ${15 * s}px Georgia, serif`;
  ctx.fillStyle = AMBER;
  ctx.fillText(`HDG ${String(headingDegrees(p.heading)).padStart(3, "0")}°`, rx + 59 * s, h * 0.3 + 228 * s);

  // Top-left sortie card: objective, rings, score, clock.
  panel(ctx, 22 * s, 16 * s, 348 * s, 118 * s, s);
  ctx.textAlign = "left";
  ctx.font = `700 ${15.5 * s}px Georgia, serif`;
  ctx.fillStyle = AMBER;
  ctx.fillText(game.objectiveLine(), 38 * s, 46 * s);
  ctx.font = `${16 * s}px Georgia, serif`;
  ctx.fillStyle = INK;
  ctx.fillText(`Rings  ${"●".repeat(game.ringsDone)}${"○".repeat(8 - game.ringsDone)}  ${game.ringsDone}/8`, 38 * s, 74 * s);
  const mins = Math.floor(game.elapsed / 60), secs = Math.floor(game.elapsed % 60);
  ctx.fillText(`Score ${game.score}    Time ${mins}:${String(secs).padStart(2, "0")}`, 38 * s, 100 * s);
  ctx.fillText(game.targetLine(), 38 * s, 124 * s);

  // Top-right: fuel and hull, the two decisions of every sortie.
  panel(ctx, w - 252 * s, 16 * s, 230 * s, 96 * s, s);
  ctx.font = `700 ${15 * s}px Georgia, serif`;
  ctx.fillStyle = AMBER;
  ctx.fillText("FUEL", w - 236 * s, 42 * s);
  bar(ctx, w - 176 * s, 30 * s, 138 * s, 13 * s, p.fuel / 100, p.fuel < 22 ? "#ff6a4d" : "#f2b544", s);
  ctx.fillText("HULL", w - 236 * s, 72 * s);
  bar(ctx, w - 176 * s, 60 * s, 138 * s, 13 * s, p.hull / 100, p.hull < 35 ? "#ff6a4d" : "#7fd4c1", s);
  ctx.font = `${14 * s}px Georgia, serif`;
  ctx.fillStyle = INK;
  ctx.fillText(game.view === "cockpit" ? "Cockpit view · C for chase" : "Chase view · C for cockpit", w - 236 * s, 98 * s);

  // Flight-path marker and the arrow that points at the next gate.
  const cx = w / 2, cy = h * 0.52;
  ctx.strokeStyle = "rgba(255,233,196,0.9)";
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, 15 * s, 0, Math.PI * 2);
  ctx.moveTo(cx - 34 * s, cy); ctx.lineTo(cx - 19 * s, cy);
  ctx.moveTo(cx + 19 * s, cy); ctx.lineTo(cx + 34 * s, cy);
  ctx.moveTo(cx, cy - 15 * s); ctx.lineTo(cx, cy - 26 * s);
  ctx.stroke();
  const rel = game.targetBearing() - p.heading;
  ctx.save();
  ctx.translate(cx, cy - 74 * s);
  ctx.rotate(clamp(Math.sin(rel), -1, 1) * 1.25);
  ctx.beginPath();
  ctx.moveTo(0, -17 * s);
  ctx.lineTo(11 * s, 10 * s);
  ctx.lineTo(0, 3 * s);
  ctx.lineTo(-11 * s, 10 * s);
  ctx.closePath();
  ctx.fillStyle = "#ffcf5e";
  ctx.shadowColor = "rgba(255,190,60,0.8)";
  ctx.shadowBlur = 10 * s;
  ctx.fill();
  ctx.restore();

  if (p.stalled && game.state === "flying") {
    ctx.font = `700 ${34 * s}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff6a4d";
    ctx.strokeStyle = "rgba(60,10,0,0.8)";
    ctx.lineWidth = 5 * s;
    ctx.strokeText("STALL — NOSE DOWN", cx, h * 0.24);
    ctx.fillText("STALL — NOSE DOWN", cx, h * 0.24);
  }
  if (game.banner && game.bannerUntil > game.elapsed) {
    ctx.font = `700 ${30 * s}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff2cf";
    ctx.strokeStyle = "rgba(70,40,0,0.8)";
    ctx.lineWidth = 5 * s;
    ctx.strokeText(game.banner, cx, h * 0.17);
    ctx.fillText(game.banner, cx, h * 0.17);
  }
  ctx.font = `${14.5 * s}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,242,207,0.92)";
  ctx.strokeStyle = "rgba(30,35,45,0.65)";
  ctx.lineWidth = 3.5 * s;
  const keys = "W/S pitch · A/D bank · Shift/Ctrl throttle · mouse steers · C view · P pause · M sound";
  ctx.strokeText(keys, cx, h - 16 * s);
  ctx.fillText(keys, cx, h - 16 * s);
}

function card(ctx, w, h, s, title, lines, button) {
  const bw = 660 * s, bh = (button ? 470 : 430) * s;
  const bx = w / 2 - bw / 2, by = h * 0.46 - bh / 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 22 * s);
  ctx.fillStyle = "rgba(18,26,40,0.86)";
  ctx.fill();
  ctx.strokeStyle = "#d8a94e";
  ctx.lineWidth = 2.5 * s;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = `700 ${52 * s}px Georgia, serif`;
  ctx.fillStyle = "#ffe9c4";
  ctx.fillText(title, w / 2, by + 78 * s);
  ctx.font = `${20.5 * s}px Georgia, serif`;
  ctx.fillStyle = "#f3dfba";
  lines.forEach((line, i) => ctx.fillText(line, w / 2, by + (128 + i * 32) * s));
  if (button) {
    const btnW = 320 * s, btnH = 58 * s;
    const btnX = w / 2 - btnW / 2, btnY = by + bh - 88 * s;
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 14 * s);
    ctx.fillStyle = "#c94a2e";
    ctx.fill();
    ctx.strokeStyle = "#ffd98a";
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    ctx.font = `700 ${24 * s}px Georgia, serif`;
    ctx.fillStyle = "#fff6e0";
    ctx.fillText(button, w / 2, btnY + 38 * s);
    return { x: btnX, y: btnY, w: btnW, h: btnH };
  }
  return null;
}

export function paintTitle(ctx, w, h) {
  const s = h / 720;
  return card(ctx, w, h, s, "EMBERWING", [
    "D A W N   C O U R I E R",
    "",
    "The valley's mail flies at first light. Thread all eight",
    "golden dawn rings, mind your fuel and hull, then bring",
    "Emberwing home to the strip before the sun is up.",
    "",
    "W/S or ↑/↓ pitch · A/D or ←/→ bank · Shift/Ctrl throttle",
    "Mouse steers too · C swaps chase / cockpit · P pauses",
  ], "Take off  (Enter)");
}

export function paintEnd(ctx, w, h, game) {
  const s = h / 720;
  const won = game.state === "won";
  return card(ctx, w, h, s, won ? "MAIL DELIVERED" : "SORTIE OVER", [
    won ? "Eight rings threaded and a gentle home landing." : game.endReason,
    "",
    `Rings threaded   ${game.ringsDone} / 8`,
    `Score   ${game.score}`,
    `Time aloft   ${Math.floor(game.elapsed / 60)}:${String(Math.floor(game.elapsed % 60)).padStart(2, "0")}`,
    `Fuel left   ${Math.round(game.plane.fuel)}%      Hull   ${Math.round(game.plane.hull)}%`,
    won ? game.gradeLine() : "The valley will still be there at dawn.",
  ], "Fly again  (Enter)");
}

export function paintPaused(ctx, w, h) {
  const s = h / 720;
  return card(ctx, w, h, s, "PAUSED", [
    "Emberwing holds her breath over the Vale.",
    "",
    "P or Enter to fly on · R to restart the sortie",
  ], null);
}
