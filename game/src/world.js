// The Ember Reach itself: the star, the bodies on their orbits, the asteroid
// belt, the solar flare cycle, and the nav marker the player sets with a click.

import { BODIES, BELT, FLARE, REVEALS } from './config.js';
import { mulberry32, range } from './random.js';

export class World {
  constructor(seed) {
    this.seed = seed;
    this.time = 0;
    this.bodies = BODIES.map((b, i) => ({
      ...b,
      angle: (i / BODIES.length) * Math.PI * 2 + 0.6,
      x: 0,
      y: 0,
      charted: false,
      revealed: !b.hidden,
    }));
    // Place every body on its orbit at once, so the ship can start beside one.
    for (const b of this.bodies) {
      b.x = Math.cos(b.angle) * b.orbit;
      b.y = Math.sin(b.angle) * b.orbit;
    }
    this.asteroids = [];
    const rng = mulberry32(seed ^ 0x9e3779b9);
    for (let n = 0; n < BELT.count; n++) {
      const a = range(rng, 0, Math.PI * 2);
      const r = range(rng, BELT.inner, BELT.outer);
      this.asteroids.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        radius: range(rng, 4, 11),
        spin: range(rng, -1.2, 1.2),
        rot: range(rng, 0, Math.PI * 2),
        vx: range(rng, -6, 6),
        vy: range(rng, -6, 6),
        shade: range(rng, 0.25, 0.6),
      });
    }
    // Flare cycle: warning, then burn, then quiet.
    this.flare = { nextAt: FLARE.firstAt, phase: 'quiet', until: 0 };
    this.nav = null; // {x, y, label} set by clicking the map
    this.stars = this.makeStars(rng);
  }

  makeStars(rng) {
    const layers = [];
    for (let layer = 0; layer < 3; layer++) {
      const stars = [];
      const count = 90 - layer * 25;
      for (let i = 0; i < count; i++) {
        stars.push({
          x: rng(), y: rng(),
          size: 0.6 + rng() * (1.6 - layer * 0.4),
          tw: rng() * Math.PI * 2,
        });
      }
      layers.push({ depth: 0.12 + layer * 0.14, stars });
    }
    return layers;
  }

  body(id) {
    return this.bodies.find((b) => b.id === id);
  }

  chartedCount() {
    return this.bodies.filter((b) => b.charted && b.data > 0).length;
  }

  chartableCount() {
    return this.bodies.filter((b) => b.data > 0).length;
  }

  update(dt) {
    this.time += dt;
    for (const b of this.bodies) {
      b.angle += (dt * Math.PI * 2) / b.period;
      b.x = Math.cos(b.angle) * b.orbit;
      b.y = Math.sin(b.angle) * b.orbit;
    }
    for (const a of this.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.spin * dt;
      const r = Math.hypot(a.x, a.y);
      if (r < BELT.inner - 40 || r > BELT.outer + 40) {
        // Drifted out of the belt: fold it back to the far side.
        const ang = Math.atan2(a.y, a.x) + Math.PI;
        a.x = Math.cos(ang) * ((BELT.inner + BELT.outer) / 2);
        a.y = Math.sin(ang) * ((BELT.inner + BELT.outer) / 2);
      }
    }
    // Flare cycle.
    const f = this.flare;
    if (f.phase === 'quiet' && this.time >= f.nextAt - FLARE.warn) {
      f.phase = 'warn';
      f.until = f.nextAt;
    } else if (f.phase === 'warn' && this.time >= f.nextAt) {
      f.phase = 'burn';
      f.until = f.nextAt + FLARE.burn;
    } else if (f.phase === 'burn' && this.time >= f.until) {
      f.phase = 'quiet';
      f.nextAt = this.time + FLARE.every;
    }
  }

  // Derive the flare cycle from the current time (used by screenshot poses,
  // which jump the clock): flares burn at [55+55k, 65+55k), warned 8s before.
  syncFlare() {
    const t = this.time;
    if (t < FLARE.firstAt - FLARE.warn) {
      this.flare = { nextAt: FLARE.firstAt, phase: 'quiet', until: 0 };
      return;
    }
    const k = Math.max(0, Math.floor((t - FLARE.firstAt) / FLARE.every));
    const burnStart = FLARE.firstAt + FLARE.every * k;
    const burnEnd = burnStart + FLARE.burn;
    if (t < burnStart - FLARE.warn) {
      this.flare = { nextAt: burnStart, phase: 'quiet', until: 0 };
    } else if (t < burnStart) {
      this.flare = { nextAt: burnStart, phase: 'warn', until: burnStart };
    } else if (t < burnEnd) {
      this.flare = { nextAt: burnStart, phase: 'burn', until: burnEnd };
    } else {
      this.flare = { nextAt: burnStart + FLARE.every, phase: 'quiet', until: 0 };
    }
  }

  // Is a point sheltered from a flare by a nearby planet's shadow?
  sheltered(x, y) {
    for (const b of this.bodies) {
      if (b.kind !== 'planet') continue;
      if (Math.hypot(x - b.x, y - b.y) < FLARE.shelterRadius + b.size) return b;
    }
    return null;
  }

  // Chart a body: mark it, and apply what its discovery unlocks.
  // Returns the list of bodies revealed by this charting.
  chart(body) {
    if (body.charted) return [];
    body.charted = true;
    const revealed = [];
    const nextId = REVEALS[body.id];
    if (nextId) {
      const next = this.body(nextId);
      if (next && !next.revealed) {
        next.revealed = true;
        revealed.push(next);
      }
    }
    return revealed;
  }

  setNav(x, y, label) {
    this.nav = { x, y, label };
  }

  clearNav() {
    this.nav = null;
  }
}
