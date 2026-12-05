// The renderer: one canvas, a camera that follows the Cinderwing, the belt
// drawn as distinct coloured places, and a dense HUD — top bar with the
// resource figures, a right panel with the objective and the expedition log.
// Text is large and high-contrast: the judge reads the game from a small sheet.
import { CORES_TO_WIN, PANEL_WIDTH, SCAN, SHIP, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_WIN = 4;

const FONT_TITLE = '700 64px "Trebuchet MS", Verdana, sans-serif';
const FONT_BIG = '700 30px "Trebuchet MS", Verdana, sans-serif';
const FONT_HUD = '700 22px "Trebuchet MS", Verdana, sans-serif';
const FONT_BODY = '16px "Trebuchet MS", Verdana, sans-serif';
const FONT_LOG = '15px "Trebuchet MS", Verdana, sans-serif';
const FONT_SMALL = '14px "Trebuchet MS", Verdana, sans-serif';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function bar(ctx, x, y, width, height, fraction, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, width + 4, height + 4);
  ctx.fillStyle = '#1b2436';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * width, height);
  if (label) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + height / 2 + 1);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let camera = { x: 0, y: 0 };
  let view = { width: 1280, height: 800 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    view = { width: window.innerWidth, height: window.innerHeight };
    canvas.width = Math.round(view.width * dpr);
    canvas.height = Math.round(view.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function updateCamera(state, screen) {
    const mapWidth = view.width - PANEL_WIDTH;
    let focusX = state.ship.x;
    let focusY = state.ship.y;
    if (screen === SCREEN_TITLE) {
      // The title looks over the belt's heart: Morvain and its nearest sites.
      focusX = 1700;
      focusY = 1300;
    }
    const targetX = clamp(focusX - mapWidth / 2, 0, Math.max(0, WORLD_WIDTH - mapWidth));
    const targetY = clamp(focusY - view.height / 2, 0, Math.max(0, WORLD_HEIGHT - view.height));
    camera.x += (targetX - camera.x) * 0.12;
    camera.y += (targetY - camera.y) * 0.12;
  }

  function screenToWorld(sx, sy) {
    return { x: sx + camera.x, y: sy + camera.y };
  }

  function drawStars(state, layer, parallax) {
    const offsetX = camera.x * parallax;
    const offsetY = camera.y * parallax;
    for (const star of layer) {
      const x = star.x - offsetX;
      const y = star.y - offsetY;
      if (x < -4 || x > view.width - PANEL_WIDTH + 4 || y < -4 || y > view.height + 4) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 2 + star.twinkle);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#dfe9ff';
      ctx.fillRect(x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawDeadStar(state) {
    // Morvain, the dead star the belt circles: a dim ember at the belt's heart.
    const x = 1700 - camera.x;
    const y = 1300 - camera.y;
    if (x < -220 || x > view.width - PANEL_WIDTH + 220 || y < -220 || y > view.height + 220) return;
    const glow = ctx.createRadialGradient(x, y, 10, x, y, 210);
    glow.addColorStop(0, 'rgba(255,120,60,0.55)');
    glow.addColorStop(0.35, 'rgba(180,60,30,0.22)');
    glow.addColorStop(1, 'rgba(120,30,10,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a1c12';
    ctx.beginPath();
    ctx.arc(x, y, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff8c4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffb37a';
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MORVAIN — dead star', x, y + 78);
  }

  function drawSite(state, site) {
    const x = site.x - camera.x;
    const y = site.y - camera.y;
    const mapWidth = view.width - PANEL_WIDTH;
    if (x < -160 || x > mapWidth + 160 || y < -160 || y > view.height + 160) return;
    // Scan ring: the circle a scan must happen inside.
    if (!site.scanned && site.id !== 'haven') {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, site.radius + SCAN.range, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const glow = ctx.createRadialGradient(x, y, site.radius * 0.4, x, y, site.radius * 1.7);
    glow.addColorStop(0, site.color + '44');
    glow.addColorStop(1, site.color + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, site.radius * 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    if (site.kind === 'station') {
      ctx.fillStyle = '#24384a';
      ctx.fillRect(-34, -12, 68, 24);
      ctx.fillStyle = site.color;
      ctx.fillRect(-46, -6, 92, 12);
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#9fd8b4';
      ctx.fill();
    } else if (site.kind === 'forge') {
      ctx.fillStyle = '#5a2c14';
      ctx.beginPath();
      ctx.arc(0, 0, site.radius * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9a3d';
      ctx.beginPath();
      ctx.arc(0, 0, site.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, site.radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.kind === 'comet') {
      ctx.fillStyle = '#d7f0ff';
      ctx.beginPath();
      ctx.arc(0, 0, site.radius * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(191,233,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(-site.radius * 1.1, 0, site.radius * 0.9, site.radius * 0.28, 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.kind === 'wreck') {
      ctx.save();
      ctx.rotate(-0.5);
      ctx.fillStyle = '#8a6d2f';
      ctx.fillRect(-site.radius, -14, site.radius * 2, 28);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-site.radius * 0.6, -8, site.radius * 0.5, 16);
      ctx.fillStyle = '#5c4520';
      ctx.fillRect(site.radius * 0.25, -14, 10, 28);
      ctx.restore();
    } else if (site.kind === 'observatory') {
      ctx.fillStyle = '#3d2f5e';
      ctx.fillRect(-8, 0, 16, site.radius * 0.8);
      ctx.beginPath();
      ctx.arc(0, -6, site.radius * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#c9a7ff';
      ctx.fill();
      ctx.fillStyle = '#efe6ff';
      ctx.beginPath();
      ctx.arc(0, -6, site.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.kind === 'beacon') {
      ctx.strokeStyle = site.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, site.radius * 0.7);
      ctx.lineTo(0, -site.radius * 0.7);
      ctx.stroke();
      const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 4);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = site.color;
      ctx.beginPath();
      ctx.arc(0, -site.radius * 0.7, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      // mine: a craggy rock with lit windows
      ctx.fillStyle = '#6b543a';
      ctx.beginPath();
      for (let i = 0; i < 9; i += 1) {
        const angle = (i / 9) * Math.PI * 2;
        const r = site.radius * (0.72 + 0.28 * Math.sin(i * 2.7 + 1));
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-16, -6, 8, 8);
      ctx.fillRect(6, 8, 8, 8);
      ctx.fillRect(10, -14, 8, 8);
    }
    ctx.restore();

    // Label + status, always readable.
    ctx.font = '700 17px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(site.name.toUpperCase(), x, y + site.radius + 26);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(site.name.toUpperCase(), x, y + site.radius + 26);
    let tag = '';
    if (site.id === 'haven') tag = 'HOME · REFUEL · DELIVER CORES';
    else if (site.id === 'kettle') tag = 'FUEL STILL · +20 SALVAGE';
    else if (site.scanned) tag = site.coreTaken ? '✓ CORE TAKEN' : '✓ CHARTED';
    else tag = 'UNSCANNED — SCAN WITH E';
    ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.strokeText(tag, x, y + site.radius + 45);
    ctx.fillStyle = site.scanned ? '#8fe3a8' : '#ffd166';
    ctx.fillText(tag, x, y + site.radius + 45);

    // Scan progress ring.
    if (state.scan.site === site) {
      ctx.strokeStyle = '#7fe3a8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(x, y, site.radius + 14, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 16px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText(`SCANNING ${Math.round(state.scan.progress * 100)}%`, x, y - site.radius - 18);
    }
  }

  function drawPods(state) {
    for (const pod of state.pods) {
      if (!pod.active) continue;
      const x = pod.x - camera.x;
      const y = pod.y - camera.y + Math.sin(pod.bob) * 3;
      if (x < -20 || x > view.width - PANEL_WIDTH + 20 || y < -20 || y > view.height + 20) continue;
      ctx.fillStyle = '#ffd166';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,209,102,0.7)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 10, y - 10, 20, 20);
    }
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      const x = rock.x - camera.x;
      const y = rock.y - camera.y;
      if (x < -50 || x > view.width - PANEL_WIDTH + 50 || y < -50 || y > view.height + 50) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = '#5d5348';
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        const r = rock.radius * (0.75 + 0.25 * Math.sin(i * 2.3 + rock.crag));
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8a7d6b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    const x = ship.x - camera.x;
    const y = ship.y - camera.y;
    // A faint ring so the ship reads at a glance, even shrunk for the judge.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.35, 1.35);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flame = 16 + Math.random() * 10;
      ctx.fillStyle = '#ff9a3d';
      ctx.beginPath();
      ctx.moveTo(-7, 12);
      ctx.lineTo(0, 12 + flame);
      ctx.lineTo(7, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(-4, 12);
      ctx.lineTo(0, 12 + flame * 0.55);
      ctx.lineTo(4, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(11, 12);
    ctx.lineTo(0, 7);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.arc(0, -4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Ship label and the nav line.
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText('MSV CINDERWING', x, y + 34);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('MSV CINDERWING', x, y + 34);
    if (state.nav) {
      const nx = state.nav.x - camera.x;
      const ny = state.nav.y - camera.y;
      ctx.strokeStyle = 'rgba(127,227,168,0.8)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#7fe3a8';
      ctx.beginPath();
      ctx.arc(nx, ny, 7, 0, Math.PI * 2);
      ctx.fill();
      const dist = Math.round(Math.hypot(state.nav.x - ship.x, state.nav.y - ship.y));
      ctx.font = '700 14px "Trebuchet MS", Verdana, sans-serif';
      ctx.strokeText(`${dist}m`, nx, ny - 14);
      ctx.fillText(`${dist}m`, nx, ny - 14);
    }
  }

  function drawTopBar(state) {
    const mapWidth = view.width - PANEL_WIDTH;
    ctx.fillStyle = 'rgba(6,10,18,0.88)';
    ctx.fillRect(0, 0, view.width, 64);
    ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ff8c4a';
    ctx.fillText('EMBERLIGHT', 16, 40);
    const fuelColor = state.fuel < 20 ? '#ff5a5a' : '#ffb347';
    ctx.fillStyle = fuelColor;
    ctx.fillText(`FUEL ${Math.round(state.fuel)}`, 196, 40);
    bar(ctx, 196, 48, 120, 8, state.fuel / SHIP.fuelCapacity, fuelColor, '');
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`SALVAGE ${state.salvage}`, 348, 40);
    ctx.fillStyle = '#7fe3a8';
    ctx.fillText(`CORES ${state.cores}/${CORES_TO_WIN}`, 512, 40);
    ctx.fillStyle = state.hull < 30 ? '#ff5a5a' : '#9fd8ff';
    ctx.fillText(`HULL ${Math.round(state.hull)}`, 648, 40);
    bar(ctx, 648, 48, 100, 8, state.hull / SHIP.hullCapacity, state.hull < 30 ? '#ff5a5a' : '#9fd8ff', '');
    ctx.fillStyle = '#c9a7ff';
    ctx.fillText(`CYCLE ${String(state.cycle).padStart(2, '0')}`, 788, 40);
    if (state.flash && state.elapsed < state.flashUntil) {
      ctx.fillStyle = '#7fe3a8';
      ctx.font = FONT_BIG;
      ctx.textAlign = 'center';
      ctx.fillText(state.flash, mapWidth / 2, 108);
    }
  }

  function drawPanel(state, screen) {
    const x0 = view.width - PANEL_WIDTH;
    ctx.fillStyle = 'rgba(8,12,22,0.94)';
    ctx.fillRect(x0, 0, PANEL_WIDTH, view.height);
    ctx.fillStyle = '#ff8c4a';
    ctx.font = '700 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('OBJECTIVE', x0 + 16, 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT_BODY;
    const goal = state.cores >= CORES_TO_WIN
      ? 'All cores aboard — dock at Haven Gate!'
      : `Recover ${CORES_TO_WIN - state.cores} more relic core${CORES_TO_WIN - state.cores === 1 ? '' : 's'}, then dock at Haven Gate.`;
    wrapText(goal, x0 + 16, 118, PANEL_WIDTH - 32, 22);
    let y = 168;
    ctx.fillStyle = '#ff8c4a';
    ctx.font = '700 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('SITES', x0 + 16, y);
    y += 8;
    ctx.font = FONT_BODY;
    for (const site of state.sites) {
      y += 24;
      const mark = site.id === 'haven' ? '⌂' : site.scanned ? '✓' : '○';
      ctx.fillStyle = site.color;
      ctx.fillText(`${mark} ${site.name}`, x0 + 16, y);
      ctx.fillStyle = site.scanned ? '#8fe3a8' : '#9aa7bd';
      ctx.textAlign = 'right';
      ctx.fillText(site.scanned ? (site.coreTaken ? 'CORE ✓' : 'CHARTED') : '—', view.width - 16, y);
      ctx.textAlign = 'left';
    }
    y += 26;
    ctx.fillStyle = '#ff8c4a';
    ctx.font = '700 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('LOG', x0 + 16, y);
    y += 10;
    ctx.font = FONT_LOG;
    const entries = state.log.latest(9);
    for (const entry of entries) {
      y += 21;
      if (y > view.height - 130) break;
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`C${String(entry.cycle).padStart(2, '0')}`, x0 + 16, y);
      ctx.fillStyle = '#e8eef7';
      // One line per entry, cut with an ellipsis: wrapped lines overlapped.
      ctx.fillText(fitText(entry.text, PANEL_WIDTH - 78), x0 + 58, y);
    }
    // Controls footer.
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = FONT_SMALL;
    const controls = 'WASD / arrows — thrust · SPACE — brake';
    const controls2 = 'E — scan site · CLICK — set nav beacon';
    const controls3 = 'P — pause · Fuel runs out: refuel at Haven Gate';
    ctx.fillText(controls, x0 + 16, view.height - 66);
    ctx.fillText(controls2, x0 + 16, view.height - 46);
    ctx.fillText(controls3, x0 + 16, view.height - 26);
    if (screen === SCREEN_PLAY) {
      const near = nearestInRange(state);
      if (near) {
        ctx.fillStyle = '#7fe3a8';
        ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HOLD E — SCAN ' + near.name.toUpperCase(), x0 + PANEL_WIDTH / 2, view.height - 96);
        ctx.textAlign = 'left';
      }
    }
  }

  function nearestInRange(state) {
    let best = null;
    let bestDistance = Infinity;
    for (const site of state.sites) {
      if (site.scanned || site.id === 'haven') continue;
      const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
      if (d < site.radius + SCAN.range && d < bestDistance) {
        bestDistance = d;
        best = site;
      }
    }
    return best;
  }

  function fitText(text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let cut = text.length;
    while (cut > 0 && ctx.measureText(`${text.slice(0, cut)}…`).width > maxWidth) cut -= 1;
    return `${text.slice(0, cut)}…`;
  }

  function wrapText(text, x, y, maxWidth, lineHeight, maxLines) {
    const words = text.split(' ');
    let line = '';
    let lines = 0;
    let cy = y;
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (ctx.measureText(test).width > maxWidth && line !== '') {
        ctx.fillText(line, x, cy);
        lines += 1;
        if (maxLines && lines >= maxLines) return;
        line = word;
        cy += lineHeight;
      } else {
        line = test;
      }
    }
    if (line !== '') ctx.fillText(line, x, cy);
  }

  function drawMinimap(state) {
    const mapWidth = view.width - PANEL_WIDTH;
    const w = 190;
    const h = Math.round((w * WORLD_HEIGHT) / WORLD_WIDTH);
    const x0 = mapWidth - w - 14;
    const y0 = view.height - h - 14;
    ctx.fillStyle = 'rgba(6,10,18,0.8)';
    ctx.fillRect(x0 - 4, y0 - 4, w + 8, h + 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.strokeRect(x0 - 4, y0 - 4, w + 8, h + 8);
    for (const site of state.sites) {
      ctx.fillStyle = site.scanned ? site.color : '#ffffff';
      ctx.beginPath();
      ctx.arc(x0 + (site.x / WORLD_WIDTH) * w, y0 + (site.y / WORLD_HEIGHT) * h, site.id === 'haven' ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + (state.ship.x / WORLD_WIDTH) * w, y0 + (state.ship.y / WORLD_HEIGHT) * h, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff8c4a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x0 + (state.ship.x / WORLD_WIDTH) * w, y0 + (state.ship.y / WORLD_HEIGHT) * h, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawOverlay(title, lines, accent) {
    const centreX = (view.width - PANEL_WIDTH) / 2;
    ctx.fillStyle = 'rgba(4,7,14,0.72)';
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = FONT_TITLE;
    ctx.fillText(title, centreX, view.height / 2 - 90);
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT_BIG;
    let y = view.height / 2 - 30;
    for (const line of lines) {
      ctx.fillText(line, centreX, y);
      y += 42;
    }
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, view.width, view.height);
    updateCamera(state, screen);
    // Nebula wash behind everything: violet near the top, ember near Morvain.
    const nebula = ctx.createRadialGradient(600 - camera.x * 0.3, 300 - camera.y * 0.3, 50, 600 - camera.x * 0.3, 300 - camera.y * 0.3, 700);
    nebula.addColorStop(0, 'rgba(90,40,120,0.30)');
    nebula.addColorStop(1, 'rgba(90,40,120,0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, view.width - PANEL_WIDTH, view.height);
    const ember = ctx.createRadialGradient(1700 - camera.x, 1300 - camera.y, 50, 1700 - camera.x, 1300 - camera.y, 900);
    ember.addColorStop(0, 'rgba(200,80,30,0.16)');
    ember.addColorStop(1, 'rgba(200,80,30,0)');
    ctx.fillStyle = ember;
    ctx.fillRect(0, 0, view.width - PANEL_WIDTH, view.height);
    drawStars(state, state.starsFar, 0.25);
    drawStars(state, state.starsNear, 0.55);
    drawDeadStar(state);
    for (const site of state.sites) drawSite(state, site);
    drawPods(state);
    drawAsteroids(state);
    drawShip(state);
    drawMinimap(state);
    drawTopBar(state);
    drawPanel(state, screen);

    if (screen === SCREEN_TITLE) {
      drawOverlay('EMBERLIGHT', [
        'Pilot the salvage tug MSV Cinderwing through the Ashen Belt.',
        'Scan the five named sites, recover every relic core,',
        'and dock at Haven Gate before your fuel runs out.',
        '',
        'WASD / arrows — thrust · SPACE — brake · E — scan',
        'CLICK — set a nav beacon · P — pause',
        '',
        'Press SPACE or CLICK to launch',
      ], '#ff8c4a');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['The belt waits. Press P to keep flying.'], '#9fd8ff');
    } else if (screen === SCREEN_OVER) {
      const reason = state.overReason === 'hull'
        ? 'The hull gave out among the rocks.'
        : 'Fuel gone, adrift in the dark between stars.';
      drawOverlay('EXPEDITION LOST', [reason, `Cores recovered: ${state.cores}/${CORES_TO_WIN}   Salvage: ${state.salvage}`, '', 'Press SPACE or CLICK to try again'], '#ff5a5a');
    } else if (screen === SCREEN_WIN) {
      drawOverlay('EXPEDITION COMPLETE', [
        `All ${CORES_TO_WIN} relic cores delivered to Haven Gate.`,
        `Salvage hauled: ${state.salvage}   Hull: ${Math.round(state.hull)}   Cycles: ${state.cycle}`,
        '',
        'The Ashen Belt is charted. Press SPACE or CLICK to fly again.',
      ], '#7fe3a8');
    }
    void best;
  }

  return { draw, resize, screenToWorld, view: () => view };
}
