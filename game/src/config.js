// Ember Reach — configuration: the system, its bodies, and the mission's numbers.
// Every name, place and figure here is original to this game.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Mission clock: one sol is 25 seconds of play; the survey window is 8 sols.
export const SOL_SECONDS = 25;
export const TOTAL_SOLS = 8;

// Ship numbers.
export const SHIP = {
  accel: 150, // thrust acceleration, world units per second squared
  maxSpeed: 270,
  drag: 0.12, // gentle velocity damping per second, so drift settles
  fuelMax: 100,
  fuelStart: 100,
  thrustBurn: 5, // fuel per second at full thrust
  scanCost: 2, // fuel per scan
  hullMax: 100,
  radius: 11,
};

// Scan: a pulse that charts every uncharted site it touches.
export const SCAN = {
  radius: 280,
  speed: 420, // ring expansion, units per second
  cooldown: 2.5, // seconds between scans
};

// The star Ember sits at the centre of the world; everything orbits it.
export const STAR = { name: 'Ember', radius: 70, color: '#ff7a3c', glow: '#ff9d5c' };

// Planets and sites. `orbit` is distance from the star, `period` the time for one
// full orbit in seconds. `data` is the survey value of charting the body.
// `hidden` bodies are not on the map until another discovery reveals them.
export const BODIES = [
  {
    id: 'cinder', kind: 'planet', name: 'Cinder', orbit: 270, period: 240, size: 26,
    color: '#c65a2e', dark: '#7a2f16', detail: 'vents',
    blurb: 'Volcanic vents bleed heat.',
    data: 30, fuel: 0,
  },
  {
    id: 'tideglass', kind: 'planet', name: 'Tideglass', orbit: 430, period: 340, size: 34,
    color: '#3fa7c7', dark: '#175a75', detail: 'seas',
    blurb: 'Glass tides roll.',
    data: 40, fuel: 0,
  },
  {
    id: 'harborlight', kind: 'station', name: 'Harborlight', orbit: 560, period: 420, size: 22,
    color: '#e8b64c', dark: '#8a6a24', detail: 'station',
    blurb: 'Home station. Dock here to refuel and repair.',
    data: 0, fuel: 0,
  },
  {
    id: 'relay', kind: 'site', name: 'The Long Relay', orbit: 640, period: 470, size: 12,
    color: '#9fb4c8', dark: '#4c6274', detail: 'relay',
    blurb: 'A dead relay, still warm.',
    data: 35, fuel: 0,
  },
  {
    id: 'hollowmere', kind: 'planet', name: 'Hollowmere', orbit: 780, period: 560, size: 44,
    color: '#b08ae0', dark: '#5d3f8f', detail: 'rings',
    blurb: 'Rings rich in volatiles — scoop fuel here.',
    data: 50, fuel: 8, // fuel per second scooped while inside the rings
  },
  {
    id: 'meridian', kind: 'site', name: 'Wreck of the Meridian', orbit: 900, period: 640, size: 12,
    color: '#d8d3c3', dark: '#6e6a5e', detail: 'wreck',
    blurb: 'A wrecked survey ship.',
    data: 45, fuel: 0,
  },
  {
    id: 'vesper', kind: 'planet', name: 'Vesper', orbit: 1010, period: 720, size: 30,
    color: '#5ec98a', dark: '#256b45', detail: 'storm',
    blurb: 'Storm cells crawl.',
    data: 60, fuel: 0,
  },
  {
    id: 'ashen', kind: 'planet', name: 'Ashen Choir', orbit: 1260, period: 900, size: 24,
    color: '#e6e1f2', dark: '#7d7396', detail: 'beacon',
    blurb: 'An old beacon, singing.',
    data: 100, fuel: 0, hidden: true,
  },
];

// The asteroid belt sits between the Relay and Hollowmere.
export const BELT = { inner: 690, outer: 740, count: 46 };

// Solar flares: a warning, then a burn. Open space hurts; a planet's shadow shelters.
export const FLARE = {
  firstAt: 55, // seconds into the mission
  every: 55, // seconds between flares
  warn: 8, // seconds of warning before the burn
  burn: 10, // seconds of burning
  hullPerSecond: 1.6,
  shelterRadius: 130, // within this of any planet, you are sheltered
};

// Discovery chains: charting one body can reveal another or change the map.
export const REVEALS = {
  meridian: 'ashen', // the wreck's nav cache reveals Ashen Choir
};

// Grades for a finished survey, by data gathered.
export const GRADES = [
  { min: 320, grade: 'S', line: 'A flawless chart. The Reach is yours.' },
  { min: 260, grade: 'A', line: 'A fine survey, captain.' },
  { min: 180, grade: 'B', line: 'A solid chart, gaps and all.' },
  { min: 0, grade: 'C', line: 'A partial chart. The Reach keeps its secrets.' },
];

export const TOTAL_DATA = BODIES.reduce((s, b) => s + b.data, 0);
