// EMBERLIGHT — constants for the Ashen Belt expedition.
// One place for every number the world, the renderer and the screenshots share.
export const STEP = 1 / 60;
export const WORLD_WIDTH = 3400;
export const WORLD_HEIGHT = 2600;
export const PANEL_WIDTH = 330;
export const CYCLE_SECONDS = 60;

export const SHIP = {
  radius: 14,
  thrust: 300,
  brake: 420,
  maxSpeed: 430,
  drag: 0.10,
  fuelPerSecondThrust: 1.8,
  fuelPerSecondBrake: 0.7,
  fuelIdleDrain: 0.12,
  fuelCapacity: 100,
  hullCapacity: 100,
};

export const SCAN = {
  range: 130,
  duration: 1.4,
};

export const CORES_TO_WIN = 5;
export const START_FUEL = 100;
export const START_HULL = 100;

export const SITES = [
  { id: 'haven', name: 'Haven Gate', kind: 'station', x: 420, y: 1300, color: '#7fe3a8', radius: 46, salvage: 0, core: false, refuel: 55, blurb: 'Home station. Refuel and deliver cores here.' },
  { id: 'foundry', name: 'Vermilion Foundry', kind: 'forge', x: 1150, y: 520, color: '#ff7a45', radius: 52, salvage: 40, core: true, refuel: 0, blurb: 'A dead forge station, still warm inside.' },
  { id: 'choir', name: 'Pale Choir', kind: 'comet', x: 2350, y: 430, color: '#bfe9ff', radius: 44, salvage: 30, core: true, refuel: 0, blurb: 'An ice comet singing on the long band.' },
  { id: 'wreck', name: 'The Gilded Wreck', kind: 'wreck', x: 2950, y: 1350, color: '#ffd166', radius: 58, salvage: 50, core: true, refuel: 0, blurb: 'A luxury liner, split open like a purse.' },
  { id: 'observatory', name: 'Sable Observatory', kind: 'observatory', x: 2150, y: 2150, color: '#c9a7ff', radius: 48, salvage: 35, core: true, refuel: 0, blurb: 'An observatory that watched Morvain die.' },
  { id: 'beacon', name: 'Threnody Beacon', kind: 'beacon', x: 900, y: 2200, color: '#ff6b9d', radius: 40, salvage: 25, core: true, refuel: 0, blurb: 'A mourning beacon, still broadcasting.' },
  { id: 'kettle', name: 'Kettle Rock', kind: 'mine', x: 1650, y: 1350, color: '#d8b58a', radius: 50, salvage: 20, core: false, refuel: 30, blurb: 'An asteroid mine with a fuel still.' },
];

export const POD_COUNT = 16;
export const POD_SALVAGE = 8;
export const ASTEROID_COUNT = 26;
export const ASTEROID_HIT_DAMAGE = 12;
export const ASTEROID_HIT_COOLDOWN = 0.8;
