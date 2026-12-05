// Ember Reach — the game loop: title, flight, scan, dock, and the end of the
// survey window. Wires input, world, ship, scan, log, sound and renderer together.

import { VIEW_W, VIEW_H, SOL_SECONDS, TOTAL_SOLS, SHIP } from './config.js';
import { World } from './world.js';
import { Ship } from './ship.js';
import { Scan } from './scan.js';
import { Log } from './log.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { applyShot } from './shots.js';
import { mulberry32, hashString } from './random.js';

export class Game {
  constructor(canvas, seed) {
    this.canvas = canvas;
    this.seed = seed;
    this.world = new World(seed);
    const harbor = this.world.body('harborlight');
    this.ship = new Ship(harbor.x + 60, harbor.y + 40);
    this.ship.angle = 0.6;
    this.scan = new Scan();
    this.log = new Log();
    this.sound = new Sound();
    this.input = new Input(canvas);
    this.renderer = new Renderer(canvas);
    this.phase = 'title';
    this.data = 0;
    this.started = false;
    this.lastFlarePhase = 'quiet';
    this.shotMode = false;
    // Debug handle for play-testing: the state the smoke test reads.
    window.__game = this;
  }

  reset(seed) {
    const nextSeed = seed === undefined ? (Math.random() * 0xffffffff) >>> 0 : seed;
    this.seed = nextSeed;
    this.world = new World(nextSeed);
    const harbor = this.world.body('harborlight');
    this.ship = new Ship(harbor.x + 60, harbor.y + 40);
    this.ship.angle = 0.6;
    this.scan = new Scan();
    this.log = new Log();
    this.data = 0;
    this.phase = 'title';
    this.started = false;
    this.lastFlarePhase = 'quiet';
    this.renderer.banner = null;
    this.renderer.particles = [];
  }

  launch() {
    if (this.phase !== 'title') return;
    this.phase = 'playing';
    this.started = true;
    this.sound.unlock();
    this.log.add('info', 'Launched from Harborlight. The Reach is open.', 0);
  }

  finish(complete) {
    this.phase = complete ? 'complete' : 'lost';
    this.sound.setThrust(0);
    if (complete) {
      this.log.add('info', `Survey closed — ${this.data} data gathered.`, this.world.time);
    } else {
      this.log.add('warn', 'The Lantern is lost.', this.world.time);
    }
  }

  onChart(body, revealed) {
    this.data += body.data;
    this.log.add('discover', `Charted ${body.name} — ${body.blurb} +${body.data}`, this.world.time);
    this.renderer.showBanner(`DISCOVERED — ${body.name.toUpperCase()}`, `${body.blurb} +${body.data} data`, 3.2, this.world.time);
    this.renderer.spawnSparkle(body.x, body.y, '#ffe9a8');
    this.sound.discoveryChime();
    for (const next of revealed) {
      this.log.add('info', `New signal: ${next.name} appears on the chart.`, this.world.time);
    }
  }

  update(dt) {
    const { input, world, ship, scan } = this;

    if (this.phase === 'title') {
      world.update(dt);
      if (input.wasPressed('Enter') || input.mouse.clicked) this.launch();
      input.endFrame();
      return;
    }
    if (this.phase === 'complete' || this.phase === 'lost') {
      if (input.wasPressed('KeyR') || input.mouse.clicked) this.reset();
      input.endFrame();
      return;
    }

    // Restart.
    if (input.wasPressed('KeyR')) {
      this.reset();
      input.endFrame();
      return;
    }

    if (input.anyGesture) this.sound.unlock();

    // Thrust.
    const thrust = input.thrustVector();
    ship.update(dt, thrust, world, this.sound);
    if (!ship.thrusting && !ship.docked && ship.fuel < SHIP.fuelMax) {
      // Solar trickle: panels recharge slowly, so a stranded ship recovers —
      // but the clock never stops, so waiting is itself the cost.
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 0.5 * dt);
    }

    // Scan.
    if (input.wasPressed('KeyE')) {
      if (scan.fire(ship)) {
        this.sound.scanPing();
      }
    }
    scan.update(dt, world, (b, revealed) => this.onChart(b, revealed));

    // Docking at Harborlight.
    const harbor = world.body('harborlight');
    if (input.wasPressed('KeyD')) {
      if (ship.docked) {
        ship.undock(harbor.angle);
        this.log.add('info', 'Undocked from Harborlight.', world.time);
      } else if (harbor.revealed && ship.near(harbor, 10)) {
        ship.dock();
        this.sound.dockClunk();
        this.log.add('info', 'Docked at Harborlight — tanks full, hull patched.', world.time);
        if (world.chartedCount() === world.chartableCount()) {
          this.finish(true);
        }
      }
    }

    // Nav marker: click a body to navigate to it, or empty space for a waypoint.
    if (input.mouse.clicked) {
      const cam = this.renderer.camera(this);
      const wx = (input.mouse.clickX - cam.ox) / cam.zoom;
      const wy = (input.mouse.clickY - cam.oy) / cam.zoom;
      let best = null;
      let bestD = 60;
      for (const b of world.bodies) {
        if (!b.revealed) continue;
        const d = Math.hypot(wx - b.x, wy - b.y);
        if (d < bestD) {
          best = b;
          bestD = d;
        }
      }
      if (best) world.setNav(best.x, best.y, best.name);
      else world.setNav(wx, wy, 'Waypoint');
    }

    // The world turns: orbits, belt, flare.
    world.update(dt);

    // Flare warnings, logged once per change.
    if (world.flare.phase !== this.lastFlarePhase) {
      if (world.flare.phase === 'warn') {
        this.log.add('warn', 'Solar flare incoming — shelter near a planet.', world.time);
        this.sound.alarm();
      } else if (world.flare.phase === 'burn') {
        this.log.add('warn', 'Solar flare burning — open space hurts.', world.time);
      } else if (world.flare.phase === 'quiet' && this.lastFlarePhase === 'burn') {
        this.log.add('info', 'Flare passed. The Reach is quiet again.', world.time);
      }
      this.lastFlarePhase = world.flare.phase;
    }

    // End conditions.
    if (ship.hull <= 0) {
      this.finish(false);
    } else if (world.time >= TOTAL_SOLS * SOL_SECONDS) {
      this.finish(true);
    }

    this.renderer.updateParticles(dt);
    input.endFrame();
  }

  frame(now) {
    const dt = Math.min(0.05, (now - (this.lastNow ?? now)) / 1000);
    this.lastNow = now;
    this.update(dt);
    this.renderer.draw(this);
  }

  start() {
    const loop = (now) => {
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

function boot() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const params = new URLSearchParams(location.search);
  const seedParam = params.get('seed');
  const seed = seedParam ? parseInt(seedParam, 10) >>> 0 : (hashString('ember-reach') ^ 0x51ab);
  const game = new Game(canvas, seed);
  const shot = params.get('shot');
  if (shot) {
    game.shotMode = applyShot(game, shot, seed);
  }
  game.start();
}

boot();
