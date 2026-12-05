// The survey scan: a pulse rings out from the ship, and every uncharted body
// it touches is charted, logged, and worth its data. A scan answers.

import { SCAN, SHIP } from './config.js';

export class Scan {
  constructor() {
    this.active = false;
    this.radius = 0;
    this.x = 0;
    this.y = 0;
    this.cooldown = 0;
    this.justCharted = []; // bodies charted by the latest pulse, for the banner
  }

  ready() {
    return this.cooldown <= 0 && !this.active;
  }

  fire(ship) {
    if (!this.ready() || ship.fuel < SCAN.cost) return false;
    ship.fuel = Math.max(0, ship.fuel - SCAN.cost);
    this.active = true;
    this.radius = 0;
    this.x = ship.x;
    this.y = ship.y;
    this.cooldown = SCAN.cooldown;
    this.justCharted = [];
    return true;
  }

  update(dt, world, onChart) {
    if (this.cooldown > 0) this.cooldown -= dt;
    if (!this.active) return;
    this.radius += SCAN.speed * dt;
    for (const b of world.bodies) {
      if (!b.revealed || b.charted || b.data <= 0) continue;
      const d = Math.hypot(b.x - this.x, b.y - this.y);
      if (d <= this.radius) {
        const revealed = world.chart(b);
        this.justCharted.push(b);
        if (onChart) onChart(b, revealed);
      }
    }
    if (this.radius >= SCAN.radius) this.active = false;
  }

  // Progress of the current pulse, 0..1, for the ring's fade.
  progress() {
    return Math.min(1, this.radius / SCAN.radius);
  }
}
