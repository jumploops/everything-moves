import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { PLANETS, MOON, SUN, GALAXY, LG, TWO_PI } from './config.js';
import { glowTexture, starTexture, planetTexture, ringTexture } from './textures.js';

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _moonIncl = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(THREE.MathUtils.degToRad(MOON.incline), 0, 0)
);
const EARTH = PLANETS.find((p) => p.earth);

export function orbitPos(radius, periodYears, tYears, phase, out) {
  const a = phase + (TWO_PI * tYears) / periodYears;
  return out.set(Math.cos(a) * radius, 0, -Math.sin(a) * radius);
}

export function sunGalacticPos(tYears, out) {
  const a = -(TWO_PI * tYears) / GALAXY.vizPeriodYears;
  return out.set(Math.cos(a) * GALAXY.sunR, 0, Math.sin(a) * GALAXY.sunR);
}

// Stage-6 kinematics, all in Mly / Myr, converted to scene units on output.
// Median-model separation: accelerating infall to a grazing pass at passT,
// one bounced apocenter, then merger at mergeT.
const A_INFALL = (LG.d0 - LG.passD - LG.vApproach * LG.passT) / (LG.passT * LG.passT);
function lgSeparation(tMyr) {
  if (tMyr <= LG.passT) {
    return Math.max(LG.passD, LG.d0 - LG.vApproach * tMyr - A_INFALL * tMyr * tMyr);
  }
  if (tMyr >= LG.mergeT) return 0;
  const s = (tMyr - LG.passT) / (LG.mergeT - LG.passT);
  return (LG.passD + 0.5 * Math.sin(Math.PI * s)) * Math.pow(1 - s, 0.8);
}
// The alternative current data can't exclude: after the close pass, the
// galaxies separate again instead of falling back.
function lgSeparationMiss(tMyr) {
  if (tMyr <= LG.passT) return lgSeparation(tMyr);
  return LG.passD + LG.missRate * (tMyr - LG.passT);
}
function lgPos(tMyr, sep, side, out) {
  const closed = (LG.d0 - sep) / 2;
  return out
    .copy(LG.driftDir).multiplyScalar(LG.vDrift * tMyr)
    .addScaledVector(LG.andromedaDir, side ? LG.d0 - closed : closed)
    .multiplyScalar(LG.MLY);
}
export function milkyWayPos(tMyr, out) {
  return lgPos(tMyr, lgSeparation(tMyr), 0, out);
}
export function andromedaPos(tMyr, out) {
  return lgPos(tMyr, lgSeparation(tMyr), 1, out);
}
export function milkyWayMissPos(tMyr, out) {
  return lgPos(tMyr, lgSeparationMiss(tMyr), 0, out);
}
export function andromedaMissPos(tMyr, out) {
  return lgPos(tMyr, lgSeparationMiss(tMyr), 1, out);
}

function circleLine(radius, color, opacity, segments = 160) {
  const pts = new Float32Array((segments + 1) * 3);
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TWO_PI;
    pts[i * 3] = Math.cos(a) * radius;
    pts[i * 3 + 2] = -Math.sin(a) * radius;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
}

function gauss() {
  return Math.random() + Math.random() + Math.random() - 1.5;
}

function makeGalaxy({ count, radius, coreColor, armColor, arms = 4, thickness = 80, size = 6 }) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const core = new THREE.Color(coreColor);
  const arm = new THREE.Color(armColor);
  const tmp = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const r = radius * Math.pow(Math.random(), 1.6);
    const branch = ((i % arms) / arms) * TWO_PI;
    const spin = (r / radius) * 4.6;
    const spread = r * 0.16 + radius * 0.035; // baseline keeps the bulge round, not a spike
    const a = branch + spin;
    const x = Math.cos(a) * r + gauss() * spread;
    const z = Math.sin(a) * r + gauss() * spread;
    const y = gauss() * thickness * (0.35 + 0.85 * Math.exp(-r / (radius * 0.25)));
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    tmp.lerpColors(core, arm, Math.min(1, r / radius + gauss() * 0.15));
    const b = 0.6 + Math.random() * 0.4;
    col[i * 3] = tmp.r * b;
    col[i * 3 + 1] = tmp.g * b;
    col[i * 3 + 2] = tmp.b * b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size,
    sizeAttenuation: true,
    map: starTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
}

// A polyline regenerated each frame from closed-form positions, so it never
// aliases regardless of the timescale. Vertex colors fade tail → head, which
// with additive blending reads as a fading trail.
class Trail {
  constructor(color, points, window, opacity = 0.9) {
    this.n = points;
    this.window = window;
    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(points * 3), 3);
    const colors = new Float32Array(points * 3);
    const c = new THREE.Color(color);
    for (let i = 0; i < points; i++) {
      const f = Math.pow(i / (points - 1), 1.6);
      colors[i * 3] = c.r * f;
      colors[i * 3 + 1] = c.g * f;
      colors[i * 3 + 2] = c.b * f;
    }
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.line.frustumCulled = false;
  }

  update(tNow, fn) {
    const a = this.posAttr.array;
    for (let i = 0; i < this.n; i++) {
      const t = tNow - this.window * (1 - i / (this.n - 1));
      fn(t, _v);
      a[i * 3] = _v.x;
      a[i * 3 + 1] = _v.y;
      a[i * 3 + 2] = _v.z;
    }
    this.posAttr.needsUpdate = true;
  }
}

export class Universe {
  constructor(scene) {
    this.scene = scene;
    this.fadeSets = {};
    this.labelSets = {};
    this.anchors = {};
    this.merged = false;
    this._build();
  }

  _reg(key, obj) {
    if (!this.fadeSets[key]) this.fadeSets[key] = [];
    const mats = [];
    obj.traverse((o) => {
      if (o.material) {
        o.material.transparent = true;
        mats.push({ m: o.material, base: o.material.opacity });
      }
    });
    this.fadeSets[key].push({ obj, mats });
    return obj;
  }

  _label(key, text, parent, y = 0, cls = 'lbl3d') {
    const el = document.createElement('div');
    el.className = cls;
    el.textContent = text;
    const lo = new CSS2DObject(el);
    lo.position.set(0, y, 0);
    parent.add(lo);
    if (!this.labelSets[key]) this.labelSets[key] = [];
    this.labelSets[key].push({ el, lo });
    return { el, lo };
  }

  _build() {
    const scene = this.scene;

    scene.add(new THREE.AmbientLight(0x405070, 0.5));

    // --- starfield (follows the camera; pure backdrop) ---
    {
      const N = 5200;
      const pos = new Float32Array(N * 3);
      const col = new Float32Array(N * 3);
      const c = new THREE.Color();
      for (let i = 0; i < N; i++) {
        _v.randomDirection().multiplyScalar(820000 * (0.55 + Math.random() * 0.45));
        pos.set([_v.x, _v.y, _v.z], i * 3);
        c.setHSL(0.55 + Math.random() * 0.12, Math.random() * 0.5, 0.65 + Math.random() * 0.35);
        col.set([c.r, c.g, c.b], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      this.starfield = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          size: 2.2,
          sizeAttenuation: false,
          map: starTexture(),
          vertexColors: true,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      this.starfield.frustumCulled = false;
      scene.add(this.starfield);
    }

    // --- Milky Way ---
    this.milkyWay = new THREE.Group();
    scene.add(this.milkyWay);

    this.galaxyPoints = makeGalaxy({
      count: 24000,
      radius: GALAXY.radius,
      coreColor: 0xffe0b8,
      armColor: 0x9cb7ff,
    });
    this._reg('galaxy', this.galaxyPoints);
    this.milkyWay.add(this.galaxyPoints);

    const coreGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('255,226,190'),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    coreGlow.scale.setScalar(1100);
    coreGlow.material.opacity = 0.7;
    this._reg('galaxy', coreGlow);
    this.milkyWay.add(coreGlow);

    const galOrbit = circleLine(GALAXY.sunR, 0x88aaff, 0.35, 256);
    this._reg('galOrbit', galOrbit);
    this.milkyWay.add(galOrbit);

    const gc = new THREE.Object3D();
    this.milkyWay.add(gc);
    this._label('galCenter', 'Galactic center · Sgr A*', gc, 120);
    this.anchors.mwCenter = this.milkyWay;

    // "you are here" marker for the whole-galaxy stage
    this.sunSpark = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('255,224,170'),
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sunSpark.scale.setScalar(260);
    this._reg('sunSpark', this.sunSpark);
    this.milkyWay.add(this.sunSpark);
    this._label('sunSpark', 'Sun — you are here', this.sunSpark, 180);
    const mwTag = new THREE.Object3D();
    mwTag.position.set(0, 900, 0);
    this.milkyWay.add(mwTag);
    this._label('localGroup', 'MILKY WAY', mwTag, 0, 'lbl3d big');
    this.mwLabel = this.labelSets.localGroup[0];

    // --- solar system ---
    this.solar = new THREE.Group();
    // Real tilt of the ecliptic vs. the galactic plane is ~60°.
    this.solarTilt = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(THREE.MathUtils.degToRad(60), 0, THREE.MathUtils.degToRad(15))
    );
    this.solar.quaternion.copy(this.solarTilt);
    this.milkyWay.add(this.solar);

    // sun
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(SUN.radius, 48, 24),
      new THREE.MeshBasicMaterial({ color: 0xffdf9a })
    );
    const sunGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('255,214,150'),
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    sunGlow.scale.setScalar(SUN.radius * 4.2);
    this.sunMesh.add(sunGlow);
    this.sunGlow = sunGlow;
    this._reg('sun', this.sunMesh);
    this.solar.add(this.sunMesh);
    this._label('sun', 'Sun', this.sunMesh, SUN.radius * 1.8, 'lbl3d warm');

    const sunLight = new THREE.PointLight(0xfff2dd, 2.4, 0, 0);
    this.solar.add(sunLight);

    this.anchors.sun = this.sunMesh;

    // planets
    this.planets = [];
    let planetIdx = 0;
    for (const p of PLANETS) {
      // spread starting positions with the golden angle so they don't line up
      const phase = planetIdx++ * 2.39996;
      const mat = new THREE.MeshPhongMaterial({
        map: planetTexture(p),
        shininess: 6,
        emissive: 0x0a0f1c,
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(p.radius, 40, 22), mat);

      if (p.ring) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(p.ring[0], p.ring[1], 80),
          new THREE.MeshBasicMaterial({
            map: ringTexture(),
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        ring.rotation.x = THREE.MathUtils.degToRad(75);
        mesh.add(ring);
      }

      const orbitLine = circleLine(p.orbit, p.earth ? 0x6f9dff : 0x51678f, p.earth ? 0.55 : 0.4);
      this._reg(p.earth ? 'earthOrbit' : 'otherOrbits', orbitLine);
      this.solar.add(orbitLine);

      if (p.earth) {
        // Earth gets a pivot group so the Moon can orbit it.
        this.earthSystem = new THREE.Group();
        const tiltGroup = new THREE.Group();
        tiltGroup.rotation.z = THREE.MathUtils.degToRad(23.4);
        tiltGroup.add(mesh);
        this.earthSystem.add(tiltGroup);
        this.earthTiltGroup = tiltGroup;
        this.earthMesh = mesh;
        this.solar.add(this.earthSystem);
        this.anchors.earth = this.earthSystem;
        this._reg('planets', mesh);
        this._label('earth', 'Earth', this.earthSystem, p.radius * 2.6);

        // moon
        this.moonOrbitGroup = new THREE.Group();
        this.moonOrbitGroup.rotation.x = THREE.MathUtils.degToRad(MOON.incline);
        this.earthSystem.add(this.moonOrbitGroup);
        this.moonMesh = new THREE.Mesh(
          new THREE.SphereGeometry(MOON.radius, 28, 16),
          new THREE.MeshPhongMaterial({
            map: planetTexture({ color: 0x9a9a98, craters: true }),
            shininess: 2,
          })
        );
        this._reg('moon', this.moonMesh);
        this.moonOrbitGroup.add(this.moonMesh);
        this._label('moon', 'Moon', this.moonMesh, MOON.radius * 3.5);

        const moonRing = circleLine(MOON.orbit, 0x9db4dd, 0.4);
        this._reg('moonOrbit', moonRing);
        this.moonOrbitGroup.add(moonRing);

        this.planets.push({ ...p, phase: 0, mesh, system: this.earthSystem });
      } else {
        this.solar.add(mesh);
        this._reg('planets', mesh);
        this._label('planets', p.name, mesh, p.radius * 2.4);
        this.planets.push({ ...p, phase, mesh, system: mesh });
      }
    }

    // --- helix trails (galactic frame) ---
    this.trails = [];
    for (const p of this.planets) {
      const window = THREE.MathUtils.clamp(p.period * 3, 1.5, 8);
      const trail = new Trail(p.color, 320, window, 0.85);
      this._reg('helix', trail.line);
      this.milkyWay.add(trail.line);
      this.trails.push({ trail, planet: p });
    }
    this.sunTrail = new Trail(0xffcf9a, 360, 12, 0.95);
    this._reg('helix', this.sunTrail.line);
    this.milkyWay.add(this.sunTrail.line);

    // heliocentric moon path for stage 2 — the always-convex weave
    this.moonPathTrail = new Trail(0xe8ecf5, 480, 0.85, 1.0);
    this._reg('moonPath', this.moonPathTrail.line);
    this.solar.add(this.moonPathTrail.line);

    // --- Local Group (stage 5) ---
    this.andromeda = new THREE.Group();
    const andPoints = makeGalaxy({
      count: 13000,
      radius: GALAXY.radius * 1.25,
      coreColor: 0xffe4c9,
      armColor: 0xb9c8ff,
      size: 7,
    });
    const andTilt = new THREE.Group();
    andTilt.rotation.set(0.9, 0.4, 0.3);
    andTilt.add(andPoints);
    this.andPoints = andPoints;
    this._reg('localGroup', andPoints);
    this.andromeda.add(andTilt);
    const andGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('255,228,200'),
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    andGlow.scale.setScalar(9000);
    this._reg('localGroup', andGlow);
    this.andromeda.add(andGlow);
    const andTag = new THREE.Object3D();
    andTag.position.set(0, 3600, 0);
    this.andromeda.add(andTag);
    this._label('localGroup', 'ANDROMEDA (M31)', andTag, 0, 'lbl3d big');
    this.andLabel = this.labelSets.localGroup[this.labelSets.localGroup.length - 1];
    scene.add(this.andromeda);

    // glow marking the MW's position at this zoom level
    const mwGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('230,236,255'),
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    mwGlow.scale.setScalar(8000);
    this._reg('localGroup', mwGlow);
    this.milkyWay.add(mwGlow);

    // trajectory lines (closed-form, computed once)
    const mkPath = (fn, color, t0 = 0, t1 = LG.pathEnd, opacity = 0.5) => {
      const N = 260;
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        fn(t0 + (i / (N - 1)) * (t1 - t0), _v);
        pos.set([_v.x, _v.y, _v.z], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const line = new THREE.Line(
        geo,
        new THREE.LineDashedMaterial({
          color,
          transparent: true,
          opacity,
          dashSize: 3600,
          gapSize: 2400,
          depthWrite: false,
        })
      );
      line.computeLineDistances();
      line.frustumCulled = false;
      this._reg('paths', line);
      scene.add(line);
      return line;
    };
    // median model: infall, grazing pass, merger
    mkPath(milkyWayPos, 0x9cb7ff);
    mkPath(andromedaPos, 0xffd9a0);
    // the unsettled alternative — a near-miss fork branching at the close pass
    mkPath(milkyWayMissPos, 0x9cb7ff, LG.passT, LG.pathEnd, 0.18);
    mkPath(andromedaMissPos, 0xffd9a0, LG.passT, LG.pathEnd, 0.18);
    const forkTag = new THREE.Object3D();
    andromedaMissPos(LG.pathEnd, forkTag.position);
    scene.add(forkTag);
    this._label('localGroup', '…or a near-miss? — not yet ruled out', forkTag, 20000);

    // Great Attractor marker — direction is real, distance very compressed.
    const gaDist = 18 * LG.MLY;
    const ga = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture('255,170,150'),
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    ga.position.copy(LG.driftDir).multiplyScalar(gaDist);
    ga.scale.setScalar(70000);
    this._reg('localGroup', ga);
    scene.add(ga);
    const gaTag = new THREE.Object3D();
    gaTag.position.copy(ga.position);
    scene.add(gaTag);
    this._label('localGroup', '→ GREAT ATTRACTOR (direction only)', gaTag, 42000, 'lbl3d warm');

    // faint background galaxies for depth
    for (let i = 0; i < 16; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture(Math.random() > 0.5 ? '210,220,255' : '255,235,210'),
          transparent: true,
          opacity: 0.12 + Math.random() * 0.16,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      s.position.copy(_v.randomDirection().multiplyScalar(380000 + Math.random() * 850000));
      s.scale.setScalar(7000 + Math.random() * 20000);
      this._reg('distantGalaxies', s);
      scene.add(s);
    }

    // camera anchor for stage 5: midpoint of the pair
    this.anchors.lgCenter = new THREE.Object3D();
    scene.add(this.anchors.lgCenter);
  }

  setFade(key, f) {
    const set = this.fadeSets[key];
    if (!set) return;
    for (const e of set) {
      e.obj.visible = f > 0.012;
      for (const { m, base } of e.mats) m.opacity = base * f;
    }
  }

  setLabelFade(key, f) {
    const set = this.labelSets[key];
    if (!set) return;
    for (const e of set) {
      e.el.style.opacity = f.toFixed(3);
      e.lo.visible = f > 0.02;
    }
  }

  update(state) {
    const {
      tYears, tMyr, solarScale, meshComp, sunComp, helixVisible,
      moonPhase, moonScale, moonRate, moonPathVisible,
    } = state;

    // solar system position on its galactic orbit + internal scale
    sunGalacticPos(tYears, _v);
    this.solar.position.copy(_v);
    this.solar.scale.setScalar(solarScale);
    this.sunMesh.scale.setScalar(sunComp);
    // glow grows slower than the core upscale so it doesn't swallow the inner helices
    this.sunGlow.scale.setScalar((SUN.radius * 4.2) / Math.sqrt(sunComp));

    // planets
    for (const p of this.planets) {
      orbitPos(p.orbit, p.period, tYears, p.phase, _v);
      p.system.position.copy(_v);
      if (!p.earth) {
        p.mesh.scale.setScalar(meshComp);
        p.mesh.rotation.y = (TWO_PI * tYears * 365.25) / (p.period * 40 + 1);
      }
    }
    this.earthTiltGroup.scale.setScalar(meshComp);
    this.earthMesh.rotation.y = TWO_PI * tYears * 365.25;
    // moon runs on an accumulated phase (its rate is stage-dependent); the
    // orbit group scales while the mesh counter-scales to keep its world size
    this.moonOrbitGroup.scale.setScalar(moonScale);
    this.moonMesh.scale.setScalar(1 / moonScale);
    this.moonMesh.position.set(
      Math.cos(moonPhase) * MOON.orbit,
      0,
      -Math.sin(moonPhase) * MOON.orbit
    );
    // tidally locked: same face toward Earth
    this.moonMesh.rotation.y = moonPhase;

    if (moonPathVisible) {
      const wMoon = (TWO_PI / MOON.period) * moonRate;
      const aMoon = MOON.orbit * moonScale;
      this.moonPathTrail.update(tYears, (t, out) => {
        const ph = moonPhase - wMoon * (tYears - t);
        _v2.set(Math.cos(ph) * aMoon, 0, -Math.sin(ph) * aMoon).applyQuaternion(_moonIncl);
        orbitPos(EARTH.orbit, EARTH.period, t, 0, out);
        out.add(_v2);
      });
    }

    // disk spin: compressed-time term for stage 4, real ~230 Myr/rev term for
    // the whole-galaxy and Local Group stages
    this.galaxyPoints.rotation.y =
      -TWO_PI * ((tYears * 0.7) / GALAXY.vizPeriodYears + tMyr / 230);
    this.andPoints.rotation.y = (-TWO_PI * tMyr) / 250;
    // the Sun co-rotates with the disk on the Myr clock (one lap ≈ one disk turn)
    this.sunSpark.position
      .copy(this.solar.position)
      .applyAxisAngle(_up, (-TWO_PI * tMyr) / 230);

    // helix trails
    if (helixVisible) {
      const q = this.solarTilt;
      for (const { trail, planet } of this.trails) {
        trail.update(tYears, (t, out) => {
          orbitPos(planet.orbit, planet.period, t, planet.phase, out);
          out.multiplyScalar(solarScale).applyQuaternion(q);
          sunGalacticPos(t, _v2);
          out.add(_v2);
        });
      }
      this.sunTrail.update(tYears, (t, out) => sunGalacticPos(t, out));
    }

    // stage 5: the galaxies themselves move
    milkyWayPos(tMyr, _v);
    this.milkyWay.position.copy(_v);
    andromedaPos(tMyr, _v2);
    this.andromeda.position.copy(_v2);
    this.anchors.lgCenter.position.lerpVectors(_v, _v2, 0.5);

    const merged = tMyr >= LG.mergeT;
    if (merged !== this.merged) {
      this.merged = merged;
      this.mwLabel.el.textContent = merged ? 'MILKOMEDA — one possible future' : 'MILKY WAY';
      // CSS2DRenderer rewrites style.display each frame; visibility survives
      this.andLabel.el.style.visibility = merged ? 'hidden' : '';
    }
  }
}
