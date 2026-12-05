// Everything the player sees: the starfield, the Reach, the Lantern, and the
// survey interface — drawn on one canvas, so a screenshot is the game itself.

import { VIEW_W, VIEW_H, STAR, SCAN, SHIP, SOL_SECONDS, TOTAL_SOLS, TOTAL_DATA, GRADES } from './config.js';
import { Log } from './log.js';

const AMBER = '#ffb454';
const CYAN = '#6ee7ff';
const PANEL = 'rgba(8, 14, 28, 0.82)';
const PANEL_LINE = 'rgba(110, 231, 255, 0.25)';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.banner = null; // {title, sub, until}
  }

  showBanner(title, sub, seconds, now) {
    this.banner = { title, sub, until: now + seconds };
  }

  spawnExhaust(x, y, angle) {
    for (let i = 0; i < 2; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle + Math.PI + (Math.random() - 0.5) * 0.7) * 90,
        vy: Math.sin(angle + Math.PI + (Math.random() - 0.5) * 0.7) * 90,
        life: 0.35 + Math.random() * 0.25,
        max: 0.6,
        size: 2 + Math.random() * 2.5,
        color: Math.random() < 0.5 ? '#ffb454' : '#ff7a3c',
      });
    }
  }

  spawnSparkle(x, y, color) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 30 + Math.random() * 90;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.7 + Math.random() * 0.6, max: 1.3,
        size: 1.5 + Math.random() * 2,
        color: color || '#ffe9a8',
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.banner && this.banner.until < 0) this.banner = null;
  }

  draw(game) {
    const ctx = this.ctx;
    const { world, ship, scan, log } = game;
    const now = world.time;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);

    if (game.phase === 'title') {
      this.drawSpace(game, 0);
      this.drawTitle(game);
      return;
    }

    this.drawSpace(game, now);
    this.drawWorld(game);
    this.drawShipAndEffects(game);
    this.drawHud(game);
    if (game.phase === 'complete') this.drawEnd(game, false);
    if (game.phase === 'lost') this.drawEnd(game, true);
  }

  // Camera: follows the ship at a fixed zoom.
  camera(game) {
    const zoom = 0.62;
    return {
      zoom,
      ox: VIEW_W / 2 - game.ship.x * zoom,
      oy: VIEW_H / 2 - game.ship.y * zoom,
    };
  }

  toScreen(cam, x, y) {
    return { x: x * cam.zoom + cam.ox, y: y * cam.zoom + cam.oy };
  }

  drawSpace(game, now) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#04060f');
    grad.addColorStop(0.6, '#070d1d');
    grad.addColorStop(1, '#0a1024');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Nebula washes, fixed to the screen for depth.
    this.nebula(240, 150, 420, 'rgba(64, 48, 120, 0.20)');
    this.nebula(1050, 560, 380, 'rgba(24, 90, 110, 0.16)');
    this.nebula(700, 80, 300, 'rgba(120, 52, 40, 0.12)');
    // Parallax starfield.
    const cam = this.camera(game);
    for (const layer of game.world.stars) {
      for (const s of layer.stars) {
        const px = (((s.x * VIEW_W * 2 - cam.ox * layer.depth) % (VIEW_W + 40)) + VIEW_W + 40) % (VIEW_W + 40) - 20;
        const py = (((s.y * VIEW_H * 2 - cam.oy * layer.depth) % (VIEW_H + 40)) + VIEW_H + 40) % (VIEW_H + 40) - 20;
        const tw = 0.55 + 0.45 * Math.sin(now * 1.4 + s.tw);
        ctx.globalAlpha = tw * (0.5 + layer.depth);
        ctx.fillStyle = '#dfe9ff';
        ctx.fillRect(px, py, s.size, s.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  nebula(x, y, r, color) {
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  drawWorld(game) {
    const ctx = this.ctx;
    const { world, ship, scan } = game;
    const cam = this.camera(game);
    const now = world.time;

    // Orbit paths.
    ctx.lineWidth = 1;
    for (const b of world.bodies) {
      if (!b.revealed) continue;
      ctx.strokeStyle = 'rgba(140, 170, 220, 0.14)';
      ctx.beginPath();
      ctx.arc(cam.ox, cam.oy, b.orbit * cam.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }

    // The star Ember.
    const star = this.toScreen(cam, 0, 0);
    const glow = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, STAR.radius * cam.zoom * 3.2);
    glow.addColorStop(0, 'rgba(255, 122, 60, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 122, 60, 0.14)');
    glow.addColorStop(1, 'rgba(255, 122, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(star.x - 260, star.y - 260, 520, 520);
    const body = ctx.createRadialGradient(star.x - 8, star.y - 10, 4, star.x, star.y, STAR.radius * cam.zoom);
    body.addColorStop(0, '#ffd9a0');
    body.addColorStop(0.55, '#ff8a3c');
    body.addColorStop(1, '#c23c12');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(star.x, star.y, STAR.radius * cam.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9c4';
    ctx.font = '600 13px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER', star.x, star.y + STAR.radius * cam.zoom + 18);

    // Asteroid belt.
    for (const a of world.asteroids) {
      const p = this.toScreen(cam, a.x, a.y);
      if (p.x < -20 || p.x > VIEW_W + 20 || p.y < -20 || p.y > VIEW_H + 20) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a.rot);
      ctx.fillStyle = `rgba(150, 150, 160, ${a.shade})`;
      ctx.beginPath();
      const r = a.radius * cam.zoom;
      ctx.moveTo(-r, -r * 0.4);
      ctx.lineTo(-r * 0.3, -r);
      ctx.lineTo(r * 0.7, -r * 0.6);
      ctx.lineTo(r, r * 0.3);
      ctx.lineTo(r * 0.2, r);
      ctx.lineTo(-r * 0.7, r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Bodies.
    for (const b of world.bodies) {
      if (!b.revealed) continue;
      this.drawBody(game, cam, b, now);
    }

    // Nav marker: dashed line from the ship to the target.
    if (world.nav) {
      const from = this.toScreen(cam, ship.x, ship.y);
      const to = this.toScreen(cam, world.nav.x, world.nav.y);
      ctx.strokeStyle = 'rgba(255, 180, 84, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = AMBER;
      ctx.beginPath();
      ctx.arc(to.x, to.y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = AMBER;
      ctx.font = '600 12px "Courier New", monospace';
      ctx.textAlign = 'left';
      const dist = Math.round(Math.hypot(world.nav.x - ship.x, world.nav.y - ship.y));
      ctx.fillText(`${world.nav.label} · ${dist}`, to.x + 13, to.y + 4);
    }

    // Scan pulse.
    if (scan.active) {
      const c = this.toScreen(cam, scan.x, scan.y);
      const r = scan.radius * cam.zoom;
      const fade = 1 - scan.progress();
      ctx.strokeStyle = `rgba(110, 231, 255, ${0.85 * fade})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(110, 231, 255, ${0.3 * fade})`;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 0.96, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Particles.
    for (const p of this.particles) {
      const s = this.toScreen(cam, p.x, p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(s.x - p.size / 2, s.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawBody(game, cam, b, now) {
    const ctx = this.ctx;
    const p = this.toScreen(cam, b.x, b.y);
    const r = Math.max(3, b.size * cam.zoom);
    if (p.x < -80 || p.x > VIEW_W + 80 || p.y < -80 || p.y > VIEW_H + 80) return;

    // Rings for Hollowmere.
    if (b.detail === 'rings') {
      ctx.strokeStyle = 'rgba(176, 138, 224, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.9, r * 0.55, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(176, 138, 224, 0.25)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 2.25, r * 0.68, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }

    const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    g.addColorStop(0, b.color);
    g.addColorStop(1, b.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Surface detail, per body.
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.clip();
    if (b.detail === 'vents') {
      ctx.fillStyle = 'rgba(255, 190, 90, 0.85)';
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + 0.4;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r * 0.45, p.y + Math.sin(a) * r * 0.4, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(40, 10, 5, 0.5)';
      ctx.fillRect(p.x - r, p.y + r * 0.25, r * 2, r * 0.75);
    } else if (b.detail === 'seas') {
      ctx.fillStyle = 'rgba(220, 245, 255, 0.35)';
      ctx.fillRect(p.x - r, p.y - r * 0.3, r * 2, r * 0.22);
      ctx.fillRect(p.x - r, p.y + r * 0.15, r * 2, r * 0.18);
      ctx.fillStyle = 'rgba(20, 60, 90, 0.4)';
      ctx.beginPath();
      ctx.arc(p.x + r * 0.3, p.y - r * 0.3, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.detail === 'storm') {
      ctx.strokeStyle = 'rgba(230, 255, 240, 0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(p.x + (i - 1) * r * 0.4, p.y + (i % 2 ? -r * 0.2 : r * 0.25), r * 0.32, 0.3, Math.PI * 1.2);
        ctx.stroke();
      }
    } else if (b.detail === 'beacon') {
      const pulse = 0.5 + 0.5 * Math.sin(now * 2.4);
      ctx.strokeStyle = `rgba(255, 233, 168, ${0.4 + 0.5 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * (1.3 + 0.3 * pulse), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.detail === 'station') {
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.85, p.y);
      ctx.lineTo(p.x + r * 0.85, p.y);
      ctx.moveTo(p.x, p.y - r * 0.85);
      ctx.lineTo(p.x, p.y + r * 0.85);
      ctx.stroke();
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.detail === 'relay' || b.detail === 'wreck') {
      ctx.fillStyle = '#e8e4d8';
      ctx.fillRect(p.x - r * 0.5, p.y - r * 0.18, r, r * 0.36);
      ctx.fillStyle = '#8a8578';
      ctx.fillRect(p.x - r * 0.9, p.y + r * 0.3, r * 0.5, r * 0.14);
      ctx.fillRect(p.x + r * 0.4, p.y - r * 0.5, r * 0.5, r * 0.14);
    }
    ctx.restore();

    // Charted tick.
    if (b.charted && b.data > 0) {
      ctx.fillStyle = '#7dff9a';
      ctx.font = '700 15px "Courier New", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('✓', p.x + r + 4, p.y - r - 2);
    }

    // Label: name and distance from the ship.
    const dist = Math.round(Math.hypot(b.x - game.ship.x, b.y - game.ship.y));
    ctx.fillStyle = b.charted ? '#cfe3ff' : '#ffffff';
    ctx.font = '600 13px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(b.name.toUpperCase(), p.x, p.y + r + 17);
    ctx.fillStyle = 'rgba(207, 227, 255, 0.75)';
    ctx.font = '11px "Courier New", monospace';
    ctx.fillText(`${dist} · ${b.data > 0 ? `+${b.data} data` : b.kind === 'station' ? 'dock · refuel' : 'site'}`, p.x, p.y + r + 32);
  }

  drawShipAndEffects(game) {
    const ctx = this.ctx;
    const { ship } = game;
    const cam = this.camera(game);
    const p = this.toScreen(cam, ship.x, ship.y);

    if (ship.thrusting) {
      const back = ship.angle + Math.PI;
      const bx = ship.x + Math.cos(back) * 14;
      const by = ship.y + Math.sin(back) * 14;
      this.spawnExhaust(bx, by, ship.angle);
      // Flame.
      const fp = this.toScreen(cam, bx, by);
      const flick = 14 + Math.sin(game.world.time * 31) * 5;
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.rotate(ship.angle);
      const fg = ctx.createLinearGradient(0, 0, flick + 12, 0);
      fg.addColorStop(0, '#ffe9a8');
      fg.addColorStop(0.5, '#ff9d3c');
      fg.addColorStop(1, 'rgba(255, 80, 30, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(flick + 12, 0);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // The Lantern: a dart with solar wings — a silhouette you know at a glance.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, -8);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b6cb0';
    ctx.fillRect(-11, -13, 7, 5);
    ctx.fillRect(-11, 8, 7, 5);
    ctx.fillStyle = '#6ee7ff';
    ctx.beginPath();
    ctx.arc(4, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Scoop shimmer.
    if (ship.scooping) {
      ctx.strokeStyle = 'rgba(176, 138, 224, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20 + Math.sin(game.world.time * 5) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawHud(game) {
    const ctx = this.ctx;
    const { world, ship, log } = game;
    const now = world.time;
    const sol = Math.min(TOTAL_SOLS, Math.floor(now / SOL_SECONDS) + 1);
    const solLeft = Math.max(0, TOTAL_SOLS * SOL_SECONDS - now);

    // Top bar.
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, VIEW_W, 46);
    ctx.strokeStyle = PANEL_LINE;
    ctx.beginPath();
    ctx.moveTo(0, 46.5);
    ctx.lineTo(VIEW_W, 46.5);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = AMBER;
    ctx.font = '700 17px "Courier New", monospace';
    ctx.fillText('EMBER REACH', 14, 29);
    ctx.fillStyle = 'rgba(207, 227, 255, 0.8)';
    ctx.font = '12px "Courier New", monospace';
    ctx.fillText('Survey of the Veil', 138, 29);

    // Fuel and hull bars.
    this.bar(300, 13, 150, 12, ship.fuel / SHIP.fuelMax, ship.fuel < 20 ? '#ff5a4e' : AMBER, 'FUEL');
    this.bar(500, 13, 110, 12, ship.hull / SHIP.hullMax, ship.hull < 30 ? '#ff5a4e' : '#7dff9a', 'HULL');
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 14px "Courier New", monospace';
    ctx.fillText(`DATA ${game.data} / ${TOTAL_DATA}`, 640, 29);
    ctx.fillStyle = CYAN;
    ctx.fillText(`SOL ${sol}/${TOTAL_SOLS}`, 800, 29);
    ctx.fillStyle = 'rgba(207, 227, 255, 0.9)';
    ctx.font = '12px "Courier New", monospace';
    ctx.fillText(`T-${Math.floor(solLeft / 60)}:${String(Math.floor(solLeft % 60)).padStart(2, '0')}`, 890, 29);
    ctx.fillStyle = AMBER;
    ctx.font = '700 13px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`CHART ${world.chartedCount()}/${world.chartableCount()}  ·  RETURN TO HARBORLIGHT`, VIEW_W - 14, 29);
    ctx.textAlign = 'left';

    // Flare banner.
    if (world.flare.phase === 'warn') {
      const left = Math.max(0, world.flare.nextAt - now);
      this.centerBanner(`SOLAR FLARE IN ${left.toFixed(0)}s — SHELTER NEAR A PLANET`, '#ffb454');
    } else if (world.flare.phase === 'burn') {
      this.centerBanner('SOLAR FLARE — OPEN SPACE BURNS THE HULL', now % 1 < 0.5 ? '#ff5a4e' : '#ffb454');
    }

    // Discovery banner.
    if (this.banner && now < this.banner.until) {
      const alpha = Math.min(1, (this.banner.until - now) / 0.8);
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '700 30px "Courier New", monospace';
      ctx.fillText(this.banner.title, VIEW_W / 2, 120);
      ctx.fillStyle = '#ffffff';
      ctx.font = '15px "Courier New", monospace';
      ctx.fillText(this.banner.sub, VIEW_W / 2, 146);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    // Dock prompt.
    const harbor = world.body('harborlight');
    if (!ship.docked && harbor && harbor.revealed && ship.near(harbor, 10)) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dff9a';
      ctx.font = '700 16px "Courier New", monospace';
      ctx.fillText('PRESS D TO DOCK — REFUEL & REPAIR', VIEW_W / 2, VIEW_H - 56);
      ctx.textAlign = 'left';
    }
    if (ship.docked) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dff9a';
      ctx.font = '700 16px "Courier New", monospace';
      ctx.fillText('DOCKED AT HARBORLIGHT — PRESS D TO UNDOCK', VIEW_W / 2, VIEW_H - 56);
      ctx.textAlign = 'left';
    }
    if (ship.fuel < 20 && !ship.docked) {
      ctx.textAlign = 'center';
      ctx.fillStyle = now % 1 < 0.5 ? '#ff5a4e' : '#ffb454';
      ctx.font = '700 15px "Courier New", monospace';
      ctx.fillText('LOW FUEL — SCOOP AT HOLLOWMERE OR DOCK AT HARBORLIGHT', VIEW_W / 2, VIEW_H - 80);
      ctx.textAlign = 'left';
    }

    // Right panel: mission log + sites. Layout is computed first so the log
    // can never run over the sites list, however many entries arrive.
    const px = VIEW_W - 262;
    const entries = log.recent(5).map((e) => ({
      kind: e.kind,
      time: Log.formatTime(e.time),
      lines: this.wrap(e.text, 30).slice(0, 2),
    }));
    let panelBottom = 56 + 22 + 8;
    for (const e of entries) panelBottom += 15 + e.lines.length * 15 + 6;
    const sitesY = panelBottom + 14;
    const siteRows = world.bodies.filter((b) => b.data > 0).length;
    panelBottom = sitesY + 20 + siteRows * 17 + 12;
    ctx.fillStyle = PANEL;
    ctx.fillRect(px, 56, 248, panelBottom - 56);
    ctx.strokeStyle = PANEL_LINE;
    ctx.strokeRect(px + 0.5, 56.5, 248, panelBottom - 56);
    ctx.fillStyle = CYAN;
    ctx.font = '700 13px "Courier New", monospace';
    ctx.fillText('MISSION LOG', px + 12, 78);
    ctx.font = '12px "Courier New", monospace';
    let y = 100;
    for (const e of entries) {
      ctx.fillStyle = e.kind === 'discover' ? '#ffe9a8' : e.kind === 'warn' ? '#ffb454' : 'rgba(207, 227, 255, 0.9)';
      ctx.fillText(e.time, px + 12, y);
      y += 15;
      for (const line of e.lines) {
        ctx.fillText(line, px + 12, y);
        y += 15;
      }
      y += 6;
    }
    // Sites checklist.
    ctx.fillStyle = CYAN;
    ctx.font = '700 13px "Courier New", monospace';
    ctx.fillText('SITES TO CHART', px + 12, sitesY);
    ctx.font = '12px "Courier New", monospace';
    let yy = sitesY + 20;
    for (const b of world.bodies) {
      if (b.data <= 0) continue;
      if (!b.revealed) {
        ctx.fillStyle = 'rgba(207, 227, 255, 0.45)';
        ctx.fillText('?  Unknown signal', px + 12, yy);
      } else {
        ctx.fillStyle = b.charted ? '#7dff9a' : '#ffffff';
        ctx.fillText(`${b.charted ? '✓' : '○'}  ${b.name}  +${b.data}`, px + 12, yy);
      }
      yy += 17;
    }

    // Minimap.
    this.drawMinimap(game);

    // Controls hint.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(207, 227, 255, 0.65)';
    ctx.font = '12px "Courier New", monospace';
    ctx.fillText('WASD / ARROWS thrust   ·   E scan   ·   D dock   ·   CLICK set nav marker   ·   R restart', VIEW_W / 2, VIEW_H - 14);
    ctx.textAlign = 'left';
  }

  bar(x, y, w, h, frac, color, label) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px "Courier New", monospace';
    ctx.fillText(label, x, y + h + 12);
    ctx.fillText(`${Math.round(frac * 100)}`, x + w + 6, y + h - 1);
  }

  centerBanner(text, color) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = '700 15px "Courier New", monospace';
    ctx.fillText(text, VIEW_W / 2, 68);
    ctx.textAlign = 'left';
  }

  wrap(text, width) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      if ((line + ' ' + w).trim().length > width) {
        lines.push(line.trim());
        line = w;
      } else {
        line += ' ' + w;
      }
    }
    if (line.trim()) lines.push(line.trim());
    return lines;
  }

  drawMinimap(game) {
    const ctx = this.ctx;
    const { world, ship } = game;
    const mx = 16;
    const my = VIEW_H - 216;
    const size = 200;
    const scale = size / 2 / 1350;
    ctx.fillStyle = PANEL;
    ctx.fillRect(mx, my, size, size);
    ctx.strokeStyle = PANEL_LINE;
    ctx.strokeRect(mx + 0.5, my + 0.5, size, size);
    ctx.fillStyle = CYAN;
    ctx.font = '700 11px "Courier New", monospace';
    ctx.fillText('THE REACH', mx + 8, my + 16);
    const cx = mx + size / 2;
    const cy = my + size / 2;
    ctx.fillStyle = '#ff8a3c';
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const b of world.bodies) {
      if (!b.revealed) continue;
      const bx = cx + b.x * scale;
      const by = cy + b.y * scale;
      ctx.fillStyle = b.charted ? '#7dff9a' : b.color;
      ctx.beginPath();
      ctx.arc(bx, by, b.kind === 'station' ? 3.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 180, 84, 0.6)';
    ctx.beginPath();
    ctx.arc(cx, cy, 690 * scale, 0, Math.PI * 2);
    ctx.stroke();
    const sx = cx + ship.x * scale;
    const sy = cy + ship.y * scale;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawTitle(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4, 6, 15, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = AMBER;
    ctx.font = '700 54px "Courier New", monospace';
    ctx.fillText('EMBER REACH', VIEW_W / 2, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px "Courier New", monospace';
    ctx.fillText('Survey of the Veil — chart the Reach before the window closes', VIEW_W / 2, 258);
    ctx.fillStyle = 'rgba(207, 227, 255, 0.95)';
    ctx.font = '15px "Courier New", monospace';
    const lines = [
      'Pilot the survey skiff Lantern across an uncharted system.',
      'Thrust costs fuel. Scans cost fuel. The window is 8 sols.',
      'Chart every site — Cinder, Tideglass, Hollowmere, Vesper and more —',
      'then bring the chart home to Harborlight.',
      '',
      'WASD / ARROWS thrust   ·   E scan   ·   D dock   ·   CLICK set nav marker',
      '',
      'Press ENTER or click to launch.',
    ];
    let y = 320;
    for (const line of lines) {
      ctx.fillText(line, VIEW_W / 2, y);
      y += 26;
    }
    ctx.textAlign = 'left';
  }

  drawEnd(game, lost) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4, 6, 15, 0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    if (lost) {
      ctx.fillStyle = '#ff5a4e';
      ctx.font = '700 44px "Courier New", monospace';
      ctx.fillText('SHIP LOST', VIEW_W / 2, 230);
      ctx.fillStyle = '#ffffff';
      ctx.font = '17px "Courier New", monospace';
      ctx.fillText('The Lantern is gone, but her chart survives.', VIEW_W / 2, 268);
    } else {
      ctx.fillStyle = AMBER;
      ctx.font = '700 44px "Courier New", monospace';
      ctx.fillText('SURVEY COMPLETE', VIEW_W / 2, 230);
      const grade = GRADES.find((g) => game.data >= g.min);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '700 64px "Courier New", monospace';
      ctx.fillText(`GRADE ${grade.grade}`, VIEW_W / 2, 310);
      ctx.fillStyle = '#ffffff';
      ctx.font = '17px "Courier New", monospace';
      ctx.fillText(grade.line, VIEW_W / 2, 344);
    }
    ctx.fillStyle = 'rgba(207, 227, 255, 0.95)';
    ctx.font = '16px "Courier New", monospace';
    const world = game.world;
    const sols = Math.floor(world.time / SOL_SECONDS) + 1;
    const lines = [
      `Sites charted: ${world.chartedCount()} / ${world.chartableCount()}`,
      `Data gathered: ${game.data} / ${TOTAL_DATA}`,
      `Sols used: ${Math.min(sols, TOTAL_SOLS)} / ${TOTAL_SOLS}`,
      `Fuel remaining: ${Math.round(game.ship.fuel)}   ·   Hull: ${Math.round(game.ship.hull)}`,
    ];
    let y = 400;
    for (const line of lines) {
      ctx.fillText(line, VIEW_W / 2, y);
      y += 28;
    }
    ctx.fillStyle = CYAN;
    ctx.font = '700 16px "Courier New", monospace';
    ctx.fillText('Press R to fly again', VIEW_W / 2, y + 20);
    ctx.textAlign = 'left';
  }
}
