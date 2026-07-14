import * as THREE from 'three';

export const TWO_PI = Math.PI * 2;

// Scene units are stylized. Within the solar system: Earth's orbit = 60 units.
// Orbital *periods* are true ratios; distances and body sizes are compressed
// so everything stays visible. Galactic/extragalactic scales are compressed
// further and flagged as such in the UI.

export const PLANETS = [
  { name: 'Mercury', color: 0x9c8e82, radius: 0.55, orbit: 25,  period: 0.2408, bands: null },
  { name: 'Venus',   color: 0xe6c98a, radius: 1.05, orbit: 40,  period: 0.6152, bands: ['#e6c98a', '#d9b978', '#efd9a4'] },
  { name: 'Earth',   color: 0x4d86f0, radius: 1.15, orbit: 60,  period: 1.0,    earth: true },
  { name: 'Mars',    color: 0xd1683f, radius: 0.8,  orbit: 78,  period: 1.8809, caps: true },
  { name: 'Jupiter', color: 0xd8b48a, radius: 3.1,  orbit: 128, period: 11.862, bands: ['#d8b48a', '#c49a72', '#e8d2b0', '#b98a63', '#dfc09a'] },
  { name: 'Saturn',  color: 0xe8d29b, radius: 2.7,  orbit: 172, period: 29.457, bands: ['#e8d29b', '#dcc48a', '#f0e0b4'], ring: [3.7, 6.0] },
  { name: 'Uranus',  color: 0x9fd6e2, radius: 1.9,  orbit: 216, period: 84.02,  bands: ['#9fd6e2', '#8fc8d8'] },
  { name: 'Neptune', color: 0x4f7bd9, radius: 1.85, orbit: 258, period: 164.8,  bands: ['#4f7bd9', '#3f68c4', '#6a92e4'] },
];

export const MOON = { radius: 0.32, orbit: 7, period: 27.322 / 365.25, incline: 5.1 };
export const SUN = { radius: 5 };

// Stage-2 moon compression. The Moon's heliocentric path is convex only when
// a·ω² < R·Ω² (orbit radius × angular-rate² vs. Earth's around the Sun). With
// the orbit enlarged for visibility, keeping the true 13.4 laps/year would
// force retrograde loops that don't exist — so stage 2 shrinks the orbit to
// 3 units and slows the Moon to ~4 laps/year (a·ω²/R·Ω² = 0.8 < 1, close in
// character to the real 0.46). Stage 1 keeps the true rate.
export const MOON_SCALE = [1, 3 / 7, 3 / 7, 3 / 7, 3 / 7, 3 / 7];
export const MOON_RATE = [1, 0.299, 0.299, 0.299, 0.299, 0.299];

// Sun's orbit around the galactic center. Real period ≈ 230 Myr; the sim uses a
// compressed "visualization period" so the helical motion of the planets is
// visible at human-friendly timescales (documented in the stage 4 caveat).
export const GALAXY = {
  sunR: 1300,             // scene units (≈ 26,000 ly at 20 ly/unit)
  vizPeriodYears: 6000,   // compressed from ~230,000,000 years
  radius: 2600,
};

// Local Group, stage 6. 1 Mly = 50,000 scene units.
// The MW–Andromeda outcome is genuinely unsettled (see the stage copy): the
// animated trajectory follows the latest median model — close passage near
// 4.2 Gyr, one bounced apocenter, merger near 6.5 Gyr — while a fainter fork
// shows the near-miss alternative current measurements can't exclude.
export const LG = {
  MLY: 50000,
  andromedaDir: new THREE.Vector3(0.72, 0.3, -0.62).normalize(),
  d0: 2.5,                 // Mly, current MW–Andromeda separation
  vApproach: 0.000112,     // Mly/Myr  (~110 km/s)
  passT: 4200,             // Myr, first close passage (median model)
  passD: 0.06,             // Mly, grazing pericenter separation
  mergeT: 6500,            // Myr, median merger time in the 2026 analysis
  missRate: 0.00025,       // Mly/Myr, how fast the near-miss fork separates
  driftDir: new THREE.Vector3(-0.55, -0.18, -0.81).normalize(),
  vDrift: 0.000614,        // Mly/Myr  (~600 km/s relative to the CMB)
  pathEnd: 8000,           // Myr, how far the trajectory lines extend
};

const HOUR = 1 / (24 * 365.25);
const DAY = 1 / 365.25;

export const STAGES = [
  {
    key: 'moon',
    short: 'Moon ⟲ Earth',
    kicker: 'Stage 1 of 6 · relative to Earth',
    title: 'The Moon orbits Earth',
    body: 'The Moon circles Earth once every 27.3 days while Earth spins daily beneath it. Sunlight from the distant Sun carves both into phases. In this frame Earth feels like the still center of everything — hold that thought.',
    facts: [
      'Sidereal orbital period: 27.3 days',
      'Average distance: 384,400 km — about 30 Earth-diameters',
      'Tidally locked: the same face always points at Earth',
      'The Moon drifts away from Earth ~3.8 cm every year',
    ],
    caveat: 'Sizes and distances are compressed for visibility — at true scale the Moon would be a speck 30 Earth-widths away.',
    anchor: 'earth',
    camera: { dist: 26, polar: 65, azim: 40, min: 4, max: 400 },
    clock: 'years',
    time: { min: HOUR, max: 6 * DAY, def: 12 * HOUR },
  },
  {
    key: 'earth-sun',
    short: 'Earth ⟲ Sun',
    kicker: 'Stage 2 of 6 · relative to the Sun',
    title: 'Earth orbits the Sun',
    body: 'Step back, and the “still” Earth of stage 1 is sweeping through space at 30 km/s, dragging the Moon along with it. Watch the Moon\'s silver path: it weaves across Earth\'s orbit but always bends toward the Sun — it never loops backward. The Sun pulls the Moon about twice as hard as Earth does, so in a real sense the Moon orbits the Sun, with Earth shepherding it.',
    facts: [
      'Orbital speed: 29.8 km/s; one lap = 365.25 days',
      'The Sun\'s pull on the Moon is ~2.2× stronger than Earth\'s',
      'The Moon\'s path around the Sun is everywhere convex — no loops, no backward curls',
      'The Moon crosses Earth\'s orbit twice a month — inside, then outside',
    ],
    caveat: 'To make its shape visible, the Moon\'s orbit is enlarged and slowed here (≈4 laps/year instead of 13.4). At true scale the weave would be thinner than the orbit line itself — but the shape is right: always falling around the Sun, never curving back toward Earth.',
    anchor: 'sun',
    camera: { dist: 175, polar: 50, azim: 55, min: 30, max: 2000 },
    clock: 'years',
    time: { min: DAY, max: 60 * DAY, def: 8 * DAY },
  },
  {
    key: 'solar-system',
    short: 'Solar System',
    kicker: 'Stage 3 of 6 · relative to the Sun',
    title: 'The heliocentric solar system',
    body: 'All eight planets wheel around the Sun in the same flat disk, a relic of the spinning nebula they condensed from. The Sun sits motionless at the center — but only because we chose it as our reference frame.',
    facts: [
      'Orbital periods run from 88 days (Mercury) to 165 years (Neptune)',
      'Periods in this sim are true to scale — watch Mercury lap everyone',
      'Jupiter holds more mass than all other planets combined',
      'Everything orbits counterclockwise seen from above Earth\'s north pole',
    ],
    caveat: 'Orbital spacing is compressed (Neptune is really 30× farther out than Earth); the relative periods are accurate.',
    anchor: 'sun',
    // aligned near the ecliptic pole (the solar disk is tilted ~60° to the galactic plane)
    camera: { dist: 680, polar: 40, azim: 20, min: 60, max: 5000 },
    clock: 'years',
    time: { min: 10 * DAY, max: 2, def: 0.25 },
  },
  {
    key: 'galaxy',
    short: 'Sun ⟲ Galaxy',
    kicker: 'Stage 4 of 6 · relative to the Milky Way',
    title: 'The Sun orbits the Milky Way',
    body: 'The Sun is not still either. It races around the galactic center at ~230 km/s, 26,000 light-years out, and the planets spiral along behind it like streamers — “following” the Sun through the galaxy. One lap is a galactic year.',
    facts: [
      'Galactic orbital speed: ~230 km/s',
      'One galactic year ≈ 230 million Earth years',
      'The Sun has completed roughly 20 laps since it formed',
      'The solar system bobs up and down through the galactic disk as it goes',
    ],
    caveat: 'The Sun\'s galactic motion is sped up ~40,000× relative to the planets so the helix is visible — the real spiral is far more stretched. Past ~150 yr/s the planets blur into the Sun\'s point of light.',
    anchor: 'sun',
    camera: { dist: 24, polar: 75, azim: 60, min: 2, max: 3200 },
    clock: 'years',
    time: { min: 0.5, max: 500, def: 4 },
  },
  {
    key: 'milky-way',
    short: 'Milky Way',
    kicker: 'Stage 5 of 6 · relative to the Local Group',
    title: 'The Milky Way spins through space',
    body: 'Step outside the galaxy, and the disk you were just riding through becomes a spinning wheel of several hundred billion stars — itself sliding through intergalactic space along the dashed path. The Sun is a single invisible spark on the marked ring, 26,000 light-years from the center.',
    facts: [
      'Over 100,000 light-years across; several hundred billion stars',
      'The disk turns once every ~230 million years at the Sun\'s radius',
      'The whole galaxy drifts at hundreds of km/s through the Local Group',
      'Its dark-matter halo outweighs the visible disk several times over',
    ],
    caveat: 'The disk is shown rotating roughly rigidly — the real galaxy rotates differentially. Its drift path is an extrapolation from today\'s measured velocity.',
    anchor: 'mwCenter',
    camera: { dist: 8200, polar: 52, azim: 30, min: 1200, max: 60000 },
    clock: 'myr',
    time: { min: 1, max: 200, def: 20 },  // Myr per second
  },
  {
    key: 'local-group',
    short: 'Galaxy ⟲ …?',
    kicker: 'Stage 6 of 6 · relative to the cosmic microwave background',
    title: 'The Milky Way is moving too',
    body: 'Zoom all the way out and the galaxy itself is falling through space. Andromeda is unquestionably approaching at ~110 km/s — but whether the encounter ends in a merger is genuinely unsettled: the newest models say “more likely than not,” not “inevitable.” The bright path is one possible future; the faint fork is the near-miss the data can\'t yet rule out. Meanwhile the whole Local Group streams at ~600 km/s toward the Great Attractor, relative to the afterglow of the Big Bang itself. There is no absolute rest — every “still,” and every forecast, is a choice of frame and a work in progress.',
    facts: [
      'Andromeda: 2.5 million ly away, closing at ~110 km/s',
      'Merger forecasts have swung: near-certain by ~6 Gyr (2012, Hubble) → ~50–50 within 10 Gyr (2025, +Gaia, M33 & LMC) → ~90%, median ~6.5 Gyr (2026) — still inconclusive',
      'The decisive unknown is Andromeda\'s sideways drift: a few microarcseconds per year — the apparent size of a coin on the Moon',
      'Local Group velocity vs. the CMB: ~620 km/s toward the Great Attractor / Shapley',
    ],
    caveat: 'The animated trajectory follows the latest median model — a grazing pass near 4.2 Gyr, then a merger near 6.5 Gyr. The fainter fork shows the not-yet-excluded near-miss. The Great Attractor\'s direction is right; its distance is not to scale.',
    anchor: 'lgCenter',
    camera: { dist: 260000, polar: 62, azim: 25, min: 30000, max: 2200000 },
    clock: 'myr',
    time: { min: 2, max: 500, def: 60 },  // Myr per second
  },
];

// Per-stage target opacities for each fade group, indexed [stage0..stage5].
export const FADES = {
  moon:            [1, 1, 0.55, 0, 0, 0],
  moonOrbit:       [1, 0.3, 0, 0, 0, 0],
  moonPath:        [0, 1, 0, 0, 0, 0],
  earthOrbit:      [0, 1, 1, 0, 0, 0],
  otherOrbits:     [0, 0.08, 1, 0, 0, 0],
  planets:         [1, 1, 1, 1, 0, 0],
  sun:             [1, 1, 1, 1, 0, 0],
  galaxy:          [0, 0, 0, 1, 1, 1],
  galOrbit:        [0, 0, 0, 0.5, 0.25, 0],
  helix:           [0, 0, 0, 1, 0, 0],
  sunSpark:        [0, 0, 0, 0, 1, 0],
  paths:           [0, 0, 0, 0, 0.8, 1],
  distantGalaxies: [0, 0, 0, 0, 0.8, 1],
  localGroup:      [0, 0, 0, 0, 0, 1],
};

export const LABEL_FADES = {
  earth:      [1, 1, 1, 0, 0, 0],
  moon:       [1, 0.6, 0, 0, 0, 0],
  sun:        [0, 1, 1, 1, 0, 0],
  planets:    [0, 0, 1, 0, 0, 0],
  galCenter:  [0, 0, 0, 1, 0.7, 0],
  sunSpark:   [0, 0, 0, 0, 0.9, 0],
  localGroup: [0, 0, 0, 0, 0, 1],
};

// The solar system shrinks in the galactic stages so planet orbits read as a
// tight helix around the Sun's galactic path; body meshes get compensating
// upscales so they stay visible.
export const SOLAR_SCALE = [1, 1, 1, 0.02, 0.02, 0.02];
export const MESH_COMP  = [1, 1, 1, 4, 4, 4];
export const SUN_COMP   = [1, 1, 1, 8, 8, 8];
