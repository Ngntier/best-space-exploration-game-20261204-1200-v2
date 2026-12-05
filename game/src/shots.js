// The screenshot scenes behind ?shot=start|play|win. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by an autopilot
// that flies to the nearest unscanned site, scans it, refuels when low, and
// brings the cores home — so every frame is what a real game looks like and
// the same seed always gives the same frame.
import { SCAN, SHIP, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 12;
const PLAY_SECONDS = 24;
const WIN_LIMIT_SECONDS = 420;
const SAMPLE = 1 / 30;

/** Steer toward a point: desired velocity capped, thrust in the error's direction. */
export function steerToward(state, targetX, targetY, maxSpeed) {
  const ship = state.ship;
  const dx = targetX - ship.x;
  const dy = targetY - ship.y;
  const distance = Math.hypot(dx, dy);
  const arrive = Math.min(maxSpeed, distance * 1.2);
  const desiredVx = distance > 1 ? (dx / distance) * arrive : 0;
  const desiredVy = distance > 1 ? (dy / distance) * arrive : 0;
  const errorX = desiredVx - ship.vx;
  const errorY = desiredVy - ship.vy;
  const error = Math.hypot(errorX, errorY);
  return {
    up: errorY < -24,
    down: errorY > 24,
    left: errorX < -24,
    right: errorX > 24,
    brake: distance < 60 && Math.hypot(ship.vx, ship.vy) > 90,
    scan: false,
    error,
  };
}

/** The autopilot's next move: refuel when low, scan when in range, else fly on. */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  // Hold still and scan when a site is in range and unscanned.
  const near = world.nearestSite(ship.x, ship.y);
  if (near.site && near.site.id !== 'haven' && !near.site.scanned && near.distance < near.site.radius + SCAN.range - 10) {
    const hold = steerToward(state, near.site.x, near.site.y, 40);
    hold.scan = true;
    return hold;
  }
  // Fuel low: head for the nearest refuel point.
  if (state.fuel < 38) {
    const haven = state.sites[0];
    const kettle = state.sites.find((site) => site.id === 'kettle');
    const toHaven = Math.hypot(haven.x - ship.x, haven.y - ship.y);
    const toKettle = Math.hypot(kettle.x - ship.x, kettle.y - ship.y);
    const depot = toHaven < toKettle ? haven : kettle;
    return steerToward(state, depot.x, depot.y, 300);
  }
  // All cores aboard: go home.
  if (state.cores >= 5) {
    const haven = state.sites[0];
    return steerToward(state, haven.x, haven.y, 300);
  }
  // Otherwise fly to the nearest unscanned core site.
  const target = world.nearestUnscanned(ship.x, ship.y);
  if (target) return steerToward(state, target.x, target.y, 300);
  return steerToward(state, state.sites[0].x, state.sites[0].y, 300);
}

/**
 * Set `world` to the named scene (start, play or win; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'win') {
    // Title: the Cinderwing circles Morvain, so the frame shows the ship flying.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      const angle = world.state.elapsed * 0.12;
      const targetX = 1700 + Math.cos(angle) * 320;
      const targetY = 1300 + Math.sin(angle) * 320;
      world.step(STEP, steerToward(world.state, targetX, targetY, 150), false);
    }
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'win' ? WIN_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world), false);
    if (world.state.won || world.state.over) break;
    void events;
  }
  if (world.state.won) return { screen: SCREEN_WIN };
  if (world.state.over) return { screen: SCREEN_OVER };
  return { screen: SCREEN_PLAY };
}

export { SAMPLE, SHIP };
