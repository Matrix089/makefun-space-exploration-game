// The survey skiff Lantern: thrust, drift, fuel, hull, docking and scooping.
// Physics are simple Newtonian: thrust accelerates, nothing stops you but drag.

import { SHIP, FLARE } from './config.js';

export class Ship {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2; // nose points along velocity
    this.fuel = SHIP.fuelStart;
    this.hull = SHIP.hullMax;
    this.thrusting = false;
    this.thrustAmount = 0;
    this.docked = false;
    this.scooping = false;
    this.invuln = 0; // brief grace after a collision
  }

  update(dt, thrust, world, sound) {
    if (this.docked) {
      this.vx = 0;
      this.vy = 0;
      this.thrusting = false;
      this.thrustAmount = 0;
      return;
    }
    const mag = Math.hypot(thrust.x, thrust.y);
    this.thrusting = mag > 0 && this.fuel > 0;
    this.thrustAmount = this.thrusting ? mag : 0;
    if (this.thrusting) {
      this.vx += thrust.x * SHIP.accel * dt;
      this.vy += thrust.y * SHIP.accel * dt;
      this.fuel = Math.max(0, this.fuel - SHIP.thrustBurn * mag * dt);
    }
    // Gentle drag so drift settles instead of carrying forever.
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    this.vx *= drag;
    this.vy *= drag;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > SHIP.maxSpeed) {
      this.vx = (this.vx / speed) * SHIP.maxSpeed;
      this.vy = (this.vy / speed) * SHIP.maxSpeed;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (speed > 12) {
      const target = Math.atan2(this.vy, this.vx);
      let diff = target - this.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.angle += diff * Math.min(1, dt * 6);
    }
    if (this.invuln > 0) this.invuln -= dt;

    // Scooping: inside Hollowmere's rings, volatiles refill the tanks.
    this.scooping = false;
    const hollow = world.body('hollowmere');
    if (hollow && hollow.revealed) {
      const d = Math.hypot(this.x - hollow.x, this.y - hollow.y);
      if (d > hollow.size + 14 && d < hollow.size + 78) {
        this.scooping = true;
        this.fuel = Math.min(SHIP.fuelMax, this.fuel + hollow.fuel * dt);
      }
    }

    // Flare burn in open space.
    if (world.flare.phase === 'burn' && !world.sheltered(this.x, this.y)) {
      this.hull = Math.max(0, this.hull - FLARE.hullPerSecond * dt);
    }

    // Collisions: planets are solid, asteroids hurt.
    for (const b of world.bodies) {
      if (!b.revealed) continue;
      const d = Math.hypot(this.x - b.x, this.y - b.y);
      const min = b.size + SHIP.radius;
      if (d < min && d > 0.01) {
        const nx = (this.x - b.x) / d;
        const ny = (this.y - b.y) / d;
        this.x = b.x + nx * min;
        this.y = b.y + ny * min;
        const into = this.vx * nx + this.vy * ny;
        if (into < 0) {
          this.vx -= 1.6 * into * nx;
          this.vy -= 1.6 * into * ny;
        }
        if (this.invuln <= 0 && speed > 90) {
          this.hull = Math.max(0, this.hull - 6);
          this.invuln = 1;
          if (sound) sound.thud();
        }
      }
    }
    for (const a of world.asteroids) {
      const d = Math.hypot(this.x - a.x, this.y - a.y);
      const min = a.radius + SHIP.radius;
      if (d < min && d > 0.01 && this.invuln <= 0) {
        const nx = (this.x - a.x) / d;
        const ny = (this.y - a.y) / d;
        this.vx = nx * 120 + a.vx;
        this.vy = ny * 120 + a.vy;
        this.hull = Math.max(0, this.hull - 8);
        this.invuln = 1;
        if (sound) sound.thud();
      }
    }

    if (sound) sound.setThrust(this.thrustAmount);
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  near(body, margin) {
    return Math.hypot(this.x - body.x, this.y - body.y) < body.size + SHIP.radius + (margin || 26);
  }

  dock() {
    this.docked = true;
    this.vx = 0;
    this.vy = 0;
    this.fuel = SHIP.fuelMax;
    this.hull = Math.min(SHIP.hullMax, this.hull + 40);
  }

  undock(angle) {
    this.docked = false;
    this.x += Math.cos(angle) * 60;
    this.y += Math.sin(angle) * 60;
  }
}
