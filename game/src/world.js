// The world: the ship, the belt's sites, salvage pods, asteroids and the
// expedition's clock. One fixed step moves everything; the step returns a
// bitmask of what happened so the loop can log it and the renderer can flash it.
import {
  ASTEROID_COUNT, ASTEROID_HIT_COOLDOWN, ASTEROID_HIT_DAMAGE, CORES_TO_WIN,
  CYCLE_SECONDS, POD_COUNT, POD_SALVAGE, SCAN, SHIP, SITES, START_FUEL,
  START_HULL, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { createLog } from './log.js';
import { createRandom } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_CORE = 2;
export const EVENT_POD = 4;
export const EVENT_HIT = 8;
export const EVENT_FUEL_LOW = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makeStars(random, count, width, height) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: random.range(0, width), y: random.range(0, height), size: random.range(0.6, 2.2), twinkle: random.range(0, Math.PI * 2) });
  }
  return stars;
}

function makePods(random) {
  const pods = [];
  for (let i = 0; i < POD_COUNT; i += 1) {
    let x = random.range(120, WORLD_WIDTH - 120);
    let y = random.range(120, WORLD_HEIGHT - 120);
    // Keep pods clear of the sites so each pickup is its own small detour.
    for (const site of SITES) {
      if (distance(x, y, site.x, site.y) < site.radius + 90) {
        x = (x + 700) % (WORLD_WIDTH - 240) + 120;
        y = (y + 500) % (WORLD_HEIGHT - 240) + 120;
      }
    }
    pods.push({ x, y, active: true, bob: random.range(0, Math.PI * 2) });
  }
  return pods;
}

function makeAsteroids(random) {
  const rocks = [];
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    rocks.push({
      x: random.range(150, WORLD_WIDTH - 150),
      y: random.range(150, WORLD_HEIGHT - 150),
      radius: random.range(12, 30),
      vx: random.range(-14, 14),
      vy: random.range(-14, 14),
      spin: random.range(-0.6, 0.6),
      angle: random.range(0, Math.PI * 2),
      crag: random.range(0, 100),
    });
  }
  return rocks;
}

/** The fresh state of one expedition: ship at Haven Gate, nothing charted yet. */
function buildState(seed) {
  const random = createRandom(seed);
  const state = {
    ship: { x: 420, y: 1420, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, braking: false },
    sites: SITES.map((site) => ({ ...site, scanned: false, coreTaken: false })),
    pods: makePods(random),
    asteroids: makeAsteroids(random),
    starsFar: makeStars(random, 520, WORLD_WIDTH, WORLD_HEIGHT),
    starsNear: makeStars(random, 260, WORLD_WIDTH, WORLD_HEIGHT),
    fuel: START_FUEL,
    hull: START_HULL,
    salvage: 0,
    cores: 0,
    elapsed: 0,
    cycle: 1,
    scan: { site: null, progress: 0 },
    nav: null,
    hitCooldown: 0,
    fuelLowWarned: false,
    won: false,
    over: false,
    overReason: '',
    log: createLog(),
    flash: '',
    flashUntil: 0,
  };
  state.log.add(1, 'Departed Haven Gate. Five relic cores lost in the Ashen Belt.');
  state.log.add(1, 'Survey the named sites. Scan with E. Bring every core home.');
  return state;
}

/** A world from a seed: the same seed always builds the same belt. */
export function createWorld(seed) {
  const state = buildState(seed);

  function nearestSite(x, y) {
    let best = null;
    let bestDistance = Infinity;
    for (const site of state.sites) {
      const d = distance(x, y, site.x, site.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    return { site: best, distance: bestDistance };
  }

  function nearestUnscanned(x, y) {
    let best = null;
    let bestDistance = Infinity;
    for (const site of state.sites) {
      if (site.scanned || site.id === 'haven' || site.id === 'kettle') continue;
      const d = distance(x, y, site.x, site.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    return best;
  }

  function dockedAtHaven() {
    const haven = state.sites[0];
    return distance(state.ship.x, state.ship.y, haven.x, haven.y) < haven.radius + 55;
  }

  function dockedAtDepot() {
    const kettle = state.sites.find((site) => site.id === 'kettle');
    return distance(state.ship.x, state.ship.y, kettle.x, kettle.y) < kettle.radius + 55;
  }

  function finishScan(site) {
    site.scanned = true;
    state.salvage += site.salvage;
    let events = EVENT_SCAN;
    if (site.salvage > 0) state.log.add(state.cycle, `Scanned ${site.name}: +${site.salvage} salvage. ${site.blurb}`);
    else state.log.add(state.cycle, `Scanned ${site.name}. ${site.blurb}`);
    if (site.core && !site.coreTaken) {
      site.coreTaken = true;
      state.cores += 1;
      events |= EVENT_CORE;
      state.log.add(state.cycle, `RELIC CORE recovered at ${site.name} (${state.cores}/${CORES_TO_WIN}).`);
      state.flash = `RELIC CORE ${state.cores}/${CORES_TO_WIN}`;
      state.flashUntil = state.elapsed + 2.5;
    }
    return events;
  }

  function step(dt, input, attract) {
    const ship = state.ship;
    let events = 0;
    state.elapsed += dt;
    state.cycle = Math.floor(state.elapsed / CYCLE_SECONDS) + 1;
    if (state.hitCooldown > 0) state.hitCooldown -= dt;

    // Thrust: WASD / arrows push the ship, Space brakes, everything drifts.
    const thrustX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const thrustY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const thrusting = (thrustX !== 0 || thrustY !== 0) && state.fuel > 0 && !attract;
    const braking = input.brake && state.fuel > 0 && !attract;
    ship.thrusting = thrusting;
    ship.braking = braking;
    if (thrusting) {
      const len = Math.hypot(thrustX, thrustY);
      ship.vx += (thrustX / len) * SHIP.thrust * dt;
      ship.vy += (thrustY / len) * SHIP.thrust * dt;
      ship.angle = Math.atan2(thrustY, thrustX);
      state.fuel = Math.max(0, state.fuel - SHIP.fuelPerSecondThrust * dt);
    }
    if (braking) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 1) {
        const cut = Math.min(speed, SHIP.brake * dt);
        ship.vx -= (ship.vx / speed) * cut;
        ship.vy -= (ship.vy / speed) * cut;
      }
      state.fuel = Math.max(0, state.fuel - SHIP.fuelPerSecondBrake * dt);
    }
    state.fuel = Math.max(0, state.fuel - SHIP.fuelIdleDrain * dt);
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x = Math.min(WORLD_WIDTH - 20, Math.max(20, ship.x + ship.vx * dt));
    ship.y = Math.min(WORLD_HEIGHT - 20, Math.max(20, ship.y + ship.vy * dt));
    if (ship.x <= 20 || ship.x >= WORLD_WIDTH - 20) ship.vx *= -0.4;
    if (ship.y <= 20 || ship.y >= WORLD_HEIGHT - 20) ship.vy *= -0.4;

    // Refuel at Haven Gate or the Kettle Rock still.
    if ((dockedAtHaven() || dockedAtDepot()) && state.fuel < SHIP.fuelCapacity) {
      const rate = dockedAtHaven() ? 55 : 30;
      state.fuel = Math.min(SHIP.fuelCapacity, state.fuel + rate * dt);
    }
    if (state.fuel < 20 && !state.fuelLowWarned) {
      state.fuelLowWarned = true;
      events |= EVENT_FUEL_LOW;
      state.log.add(state.cycle, 'WARNING: fuel below 20. Reach Haven Gate or Kettle Rock.');
    }
    if (state.fuel >= 25) state.fuelLowWarned = false;

    // Scanning: hold E (or the SCAN button) inside a site's ring.
    const near = nearestSite(ship.x, ship.y);
    const inScanRange = near.site !== null && near.distance < near.site.radius + SCAN.range;
    if (!attract && input.scan && inScanRange && !near.site.scanned && near.site.id !== 'haven') {
      if (state.scan.site !== near.site) state.scan = { site: near.site, progress: 0 };
      state.scan.progress += dt / SCAN.duration;
      if (state.scan.progress >= 1) {
        events |= finishScan(near.site);
        state.scan = { site: null, progress: 0 };
      }
    } else if (state.scan.site !== null && (!input.scan || !inScanRange)) {
      state.scan = { site: null, progress: 0 };
    }

    // Salvage pods: fly over one to scoop it up.
    for (const pod of state.pods) {
      if (!pod.active) continue;
      pod.bob += dt * 2;
      if (distance(ship.x, ship.y, pod.x, pod.y) < SHIP.radius + 16) {
        pod.active = false;
        state.salvage += POD_SALVAGE;
        events |= EVENT_POD;
        state.log.add(state.cycle, `Salvaged a drifting pod: +${POD_SALVAGE} salvage.`);
      }
    }

    // Asteroids drift and bruise the hull on impact.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < 30 || rock.x > WORLD_WIDTH - 30) rock.vx *= -1;
      if (rock.y < 30 || rock.y > WORLD_HEIGHT - 30) rock.vy *= -1;
      if (state.hitCooldown <= 0 && distance(ship.x, ship.y, rock.x, rock.y) < SHIP.radius + rock.radius - 4) {
        state.hull = Math.max(0, state.hull - ASTEROID_HIT_DAMAGE);
        state.hitCooldown = ASTEROID_HIT_COOLDOWN;
        events |= EVENT_HIT;
        const push = Math.hypot(ship.vx, ship.vy) + 120;
        const away = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx = Math.cos(away) * push;
        ship.vy = Math.sin(away) * push;
        state.log.add(state.cycle, `Hull struck by an asteroid: -${ASTEROID_HIT_DAMAGE} hull.`);
      }
    }

    // Win: every core aboard and docked at Haven Gate. Lose: hull gone, or
    // fuel gone and the ship dead in the water.
    if (!state.won && state.cores >= CORES_TO_WIN && dockedAtHaven()) {
      state.won = true;
      events |= EVENT_WIN;
      state.log.add(state.cycle, `All ${CORES_TO_WIN} relic cores delivered to Haven Gate. Expedition complete.`);
    }
    if (!state.won && !state.over) {
      if (state.hull <= 0) {
        state.over = true;
        state.overReason = 'hull';
        events |= EVENT_OVER;
        state.log.add(state.cycle, 'Hull breached. The Cinderwing is lost.');
      } else if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 12) {
        state.over = true;
        state.overReason = 'stranded';
        events |= EVENT_OVER;
        state.log.add(state.cycle, 'Fuel exhausted, adrift in the dark. The expedition ends here.');
      }
    }
    return events;
  }

  function reset() {
    // Rebuild the same belt in place so the renderer keeps its state reference.
    Object.assign(state, buildState(seed));
  }

  return { state, step, reset, nearestSite, nearestUnscanned, dockedAtHaven };
}
