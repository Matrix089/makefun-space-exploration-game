// Screenshot poses: deterministic scenes for the entry's screenshots, driven by
// ?shot=<name>&seed=<n>. Each pose builds a real game state through the same
// systems the player uses — no staged art, only staged play.

import { SHIP } from './config.js';

function placeBodies(world) {
  for (const b of world.bodies) {
    b.x = Math.cos(b.angle) * b.orbit;
    b.y = Math.sin(b.angle) * b.orbit;
  }
}

function setAngles(world, angles) {
  for (const b of world.bodies) {
    if (angles[b.id] !== undefined) b.angle = angles[b.id];
  }
  placeBodies(world);
}

function chartNamed(game, ids) {
  for (const id of ids) {
    const b = game.world.body(id);
    if (b) game.world.chart(b);
  }
}

function logEntries(game, list) {
  for (const [kind, text, time] of list) game.log.add(kind, text, time);
}

export function applyShot(game, name, seed) {
  const world = game.world;
  const ship = game.ship;
  world.time = 0;
  game.data = 0;
  game.phase = 'playing';
  game.started = true;

  if (name === 'cover') {
    world.time = 42;
    setAngles(world, { cinder: 3.6, tideglass: 4.5, harborlight: 1.1, relay: 0.3, hollowmere: 0.3, meridian: 2.5, vesper: 5.0, ashen: 4.0 });
    const cinder = world.body('cinder');
    ship.x = cinder.x + 130;
    ship.y = cinder.y - 90;
    ship.vx = 60;
    ship.vy = 25;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.fuel = 78;
    ship.hull = 92;
    chartNamed(game, ['cinder', 'tideglass']);
    game.data = 70;
    logEntries(game, [
      ['info', 'Launched from Harborlight. The Reach is open.', 2],
      ['discover', 'Charted Cinder — Volcanic vents bleed heat. +30', 18],
      ['discover', 'Charted Tideglass — Glass tides roll. +40', 38],
    ]);
    const harbor = world.body('harborlight');
    world.setNav(harbor.x, harbor.y, 'Harborlight');
  } else if (name === 'survey') {
    world.time = 95;
    setAngles(world, { cinder: 3.9, tideglass: 4.8, harborlight: 1.4, relay: 0.6, hollowmere: 6.0, meridian: 2.8, vesper: 5.3, ashen: 4.3 });
    const vesper = world.body('vesper');
    ship.x = vesper.x - 200;
    ship.y = vesper.y + 80;
    ship.vx = 30;
    ship.vy = -12;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.fuel = 55;
    ship.hull = 88;
    chartNamed(game, ['cinder', 'tideglass', 'hollowmere', 'relay']);
    game.data = 155;
    game.scan.active = true;
    game.scan.radius = 40; // just fired: the ring is mid-expansion in the shot
    game.scan.x = ship.x;
    game.scan.y = ship.y;
    logEntries(game, [
      ['info', 'Launched from Harborlight. The Reach is open.', 2],
      ['discover', 'Charted Cinder — Volcanic vents bleed heat. +30', 18],
      ['discover', 'Charted Hollowmere — Rings rich in volatiles. +50', 61],
      ['discover', 'Charted The Long Relay — A dead relay, still warm. +35', 84],
    ]);
  } else if (name === 'discovery') {
    world.time = 150;
    setAngles(world, { cinder: 4.2, tideglass: 5.1, harborlight: 1.7, relay: 0.9, hollowmere: 0.3, meridian: 3.1, vesper: 5.6, ashen: 4.6 });
    chartNamed(game, ['cinder', 'tideglass', 'hollowmere', 'relay', 'meridian', 'vesper']);
    const ashen = world.body('ashen');
    ashen.revealed = true;
    world.chart(ashen);
    ship.x = ashen.x - 100;
    ship.y = ashen.y + 45;
    ship.vx = 12;
    ship.vy = -8;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    ship.fuel = 40;
    ship.hull = 76;
    game.data = 300;
    game.renderer.banner = {
      title: 'DISCOVERED — ASHEN CHOIR',
      sub: 'An old beacon, singing to no one. +100 data',
      until: world.time + 999,
    };
    game.renderer.spawnSparkle(ashen.x, ashen.y, '#ffe9a8');
    logEntries(game, [
      ['info', 'Launched from Harborlight. The Reach is open.', 2],
      ['discover', 'Charted Hollowmere — Rings rich in volatiles. +50', 61],
      ['discover', 'Charted Wreck of the Meridian — A wrecked survey ship. +45', 112],
      ['info', 'New signal: Ashen Choir appears on the chart.', 114],
      ['discover', 'Charted Vesper — Storm cells crawl. +60', 138],
      ['discover', 'Charted Ashen Choir — An old beacon, singing. +100', 149],
    ]);
  } else if (name === 'dock') {
    world.time = 180;
    setAngles(world, { cinder: 4.5, tideglass: 5.4, harborlight: 2.0, relay: 1.2, hollowmere: 2.6, meridian: 3.4, vesper: 5.9, ashen: 4.9 });
    chartNamed(game, ['cinder', 'tideglass', 'hollowmere', 'relay', 'meridian']);
    game.data = 210;
    const harbor = world.body('harborlight');
    ship.x = harbor.x + 52;
    ship.y = harbor.y + 28;
    ship.vx = 0;
    ship.vy = 0;
    ship.docked = true;
    ship.fuel = SHIP.fuelMax;
    ship.hull = 90;
    logEntries(game, [
      ['info', 'Launched from Harborlight. The Reach is open.', 2],
      ['discover', 'Charted Cinder — Volcanic vents bleed heat. +30', 18],
      ['discover', 'Charted Tideglass — Glass tides roll. +40', 38],
      ['discover', 'Charted Hollowmere — Rings rich in volatiles. +50', 61],
      ['info', 'Docked at Harborlight — tanks full, hull patched.', 179],
    ]);
  } else {
    return false;
  }
  // Bring the flare cycle in line with the jumped clock, so a pose never
  // trips a warning, burn and all-clear in its first second.
  world.syncFlare();
  return true;
}
