# Everything Moves — a relative-motion space simulator

An educational WebGL (Three.js) simulation making one point viscerally clear:
**nothing in the universe stands still — "still" is just a choice of reference frame.**

Users step outward through six nested reference frames, each with its own
timescale slider, with smooth animated camera transitions between them:

| Stage | Frame | What moves | Default timescale |
|---|---|---|---|
| 1 | Earth | The Moon orbits Earth (27.3 d); Earth spins | 12 hours/sec |
| 2 | Sun | Earth sweeps around the Sun at 30 km/s; the Moon's heliocentric path is drawn live — always convex toward the Sun, never looping | 8 days/sec |
| 3 | Sun | All eight planets, periods in true ratio | 3 months/sec |
| 4 | Milky Way | The Sun orbits the galactic center; planets trace helices behind it | 4 years/sec |
| 5 | Local Group | The whole Milky Way spins (~230 Myr/rev) while drifting along its trajectory; a spark marks the Sun's place | 20 Myr/sec |
| 6 | CMB | Milky Way + Andromeda fall toward each other (merger ~4.5 Gyr) while the Local Group streams toward the Great Attractor | 40 Myr/sec |

## Run it

```bash
npm install
npm run dev     # → http://localhost:5173
npm run build   # production build in dist/
```

Controls: drag to orbit, scroll to zoom, `←`/`→` to change stage, `space` to pause.
Each stage remembers its own slider setting (logarithmic range).

## What's real and what's stylized

- **Real:** all orbital *periods* within the solar system (true ratios), the Moon's
  sidereal month, axial tilts, tidal locking, the direction conventions, the
  galactic-year concept, Andromeda's approach speed and merger epoch (extrapolated),
  the Local Group's ~600 km/s motion relative to the CMB.
- **Stylized (and flagged in the per-stage caveats):** body sizes and orbital
  spacing are compressed for visibility; the Sun's galactic period is compressed
  ~40,000× relative to the planet orbits so the helical motion is visible at
  human-friendly speeds; the Great Attractor marker shows direction, not distance.
- In stage 4, above ~150 years/sec the planets deliberately fade into the Sun's
  point of light — their orbital motion would alias at those frame rates, and at
  galactic scale the solar system *is* a point of light.
- In stage 2 the Moon's orbit is shrunk and slowed to ~4 laps/year: the Moon's
  heliocentric path is convex only when `a·ω² < R·Ω²`, and with the orbit
  enlarged for visibility, the true 13.4 laps/year would force retrograde loops
  that don't exist in reality. The compromise keeps the path's true character
  (the sim runs at 0.8 of the convexity limit; reality is at 0.46). Stage 1
  keeps the true 27.3-day rate; the Moon's phase accumulates continuously so
  the rate change is seamless across the transition.

## Architecture

- `src/config.js` — stage definitions (camera, timescale ranges, copy), orbital
  data, per-stage fade/scale tables.
- `src/universe.js` — scene graph: solar system nested inside the Milky Way group
  nested in Local Group space. Planet positions are **closed-form** functions of
  simulation time, so the helix trails are regenerated analytically each frame and
  never alias. Fade groups let stages cross-dissolve.
- `src/main.js` — render loop, per-stage clocks (years vs. Myr), camera rig with
  log-distance interpolated transitions and moving-anchor follow.
- `src/ui.js` — stage stepper, log sliders, formatted readouts.
- `src/textures.js` — procedural canvas textures (planets, glows, Saturn's ring).

No assets, no network calls — everything is generated at load.
