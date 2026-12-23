import {
  CANVAS_H,
  CANVAS_W,
  FONT_BOLD,
  FONT_SMALL,
  FONT_TITLE,
  FOES,
  MAPS,
  RENDER_SCALE,
  TILE_SIZE,
  buildInventoryEntries,
  formatPlayTime,
  getPlayerDef,
  getQuestLabel,
  getSideQuestLabel,
  getXpForNextLevel,
} from './data';
import type { EntityState, FoeKey, GameState } from './types';
import { getShakeOffset, renderVfx } from './vfx';

function hash2d(x: number, y: number): number {
  return Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
}

function roundRectPath(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

export function drawWin(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  g.save();
  // Soft drop shadow
  g.fillStyle = 'rgba(6, 8, 22, 0.42)';
  roundRectPath(g, x + 1, y + 2, w, h, 5);
  g.fill();

  // Classic royal-blue vertical gradient
  const grad = g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#2e48c8');
  grad.addColorStop(0.55, '#192a8e');
  grad.addColorStop(1, '#0c165c');
  g.fillStyle = grad;
  roundRectPath(g, x, y, w, h, 5);
  g.fill();

  // Subtle top glossy sheen
  const sheen = g.createLinearGradient(0, y, 0, y + 14);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = sheen;
  roundRectPath(g, x + 1, y + 1, w - 2, Math.min(14, h - 2), 4);
  g.fill();

  // Crisp double border
  g.strokeStyle = '#edf1ff';
  g.lineWidth = 1.4;
  roundRectPath(g, x + 0.8, y + 0.8, w - 1.6, h - 1.6, 5);
  g.stroke();

  g.strokeStyle = '#7385e6';
  g.lineWidth = 0.8;
  roundRectPath(g, x + 2.8, y + 2.8, w - 5.6, h - 5.6, 3.5);
  g.stroke();
  g.restore();
}

function drawText(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  color = '#fff'
): void {
  g.fillStyle = 'rgba(0, 0, 0, 0.72)';
  g.fillText(s, x + 0.8, y + 0.9);
  g.fillStyle = color;
  g.fillText(s, x, y);
}

function wrapText(
  g: CanvasRenderingContext2D,
  s: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of s.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (g.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawBar(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  fill: string
): void {
  const r = h / 2;
  g.fillStyle = 'rgba(8, 10, 26, 0.85)';
  roundRectPath(g, x, y, w, h, r);
  g.fill();

  const innerW = Math.max(0, Math.min(1, ratio)) * (w - 2);
  if (innerW > 0.5) {
    g.fillStyle = fill;
    roundRectPath(g, x + 1, y + 1, innerW, h - 2, Math.max(1, r - 1));
    g.fill();

    // Subtle top highlight
    g.fillStyle = 'rgba(255, 255, 255, 0.28)';
    g.fillRect(x + 2, y + 1.4, Math.max(0, innerW - 2), Math.max(1, (h - 2) * 0.35));
  }
  g.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  g.lineWidth = 0.6;
  roundRectPath(g, x, y, w, h, r);
  g.stroke();
}

function drawTile(
  g: CanvasRenderingContext2D,
  c: string,
  x: number,
  y: number,
  t: number
): void {
  const X = x * TILE_SIZE;
  const Y = y * TILE_SIZE;
  const h = hash2d(x, y);

  if (c === 'X' || c === 'S') {
    // Dimensional carved basalt cave wall
    const wg = g.createLinearGradient(0, Y, 0, Y + 16);
    wg.addColorStop(0, '#443c4f');
    wg.addColorStop(0.3, '#332c3c');
    wg.addColorStop(1, '#231d2a');
    g.fillStyle = wg;
    g.fillRect(X, Y, 16, 16);

    // Beveled stone facets
    g.fillStyle = 'rgba(255,255,255,0.06)';
    roundRectPath(g, X + 1.2, Y + 1.2, 6.4, 5.8, 1.4);
    g.fill();
    roundRectPath(g, X + 8.5, Y + 8.2, 6.2, 6.2, 1.4);
    g.fill();

    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(X, Y + 14.2, 16, 1.8);

    if (c === 'S') {
      // Subtle weathered diagonal fissure hinting at secret passage
      g.strokeStyle = '#15111a';
      g.lineWidth = 1.1;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(X + 9.2, Y + 2.4);
      g.lineTo(X + 6.8, Y + 6.6);
      g.lineTo(X + 8.8, Y + 10.2);
      g.lineTo(X + 6.5, Y + 13.8);
      g.stroke();
      g.strokeStyle = 'rgba(200, 185, 220, 0.16)';
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(X + 9.8, Y + 2.8);
      g.lineTo(X + 7.4, Y + 7.0);
      g.stroke();
    }
    return;
  }

  if (c === 'f' || c === 'U') {
    const fg = g.createLinearGradient(0, Y, 0, Y + 16);
    fg.addColorStop(0, '#726962');
    fg.addColorStop(1, '#5e5650');
    g.fillStyle = fg;
    g.fillRect(X, Y, 16, 16);

    // Subtle organic pebbles
    g.fillStyle = 'rgba(255,245,230,0.1)';
    g.beginPath();
    g.ellipse(X + 4 + h * 4, Y + 5, 2.2, 1.3, 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.beginPath();
    g.ellipse(X + 10, Y + 11 - h * 2, 2.4, 1.4, -0.2, 0, Math.PI * 2);
    g.fill();

    if (c === 'U') {
      g.fillStyle = '#0e0b12';
      roundRectPath(g, X + 1.5, Y + 1, 13, 14, 2);
      g.fill();
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i === 0 ? '#d8b454' : '#6c625c';
        g.fillRect(X + 2.5, Y + 2.2 + i * 3.2, 11, 1.5);
      }
      g.strokeStyle = 'rgba(255,220,140,0.35)';
      g.lineWidth = 0.8;
      roundRectPath(g, X + 1.5, Y + 1, 13, 14, 2);
      g.stroke();
    }
    return;
  }

  if (c === 'W') {
    const wg = g.createLinearGradient(0, Y, 0, Y + 16);
    wg.addColorStop(0, '#364f5e');
    wg.addColorStop(1, '#1d2d36');
    g.fillStyle = wg;
    g.fillRect(X, Y, 16, 16);

    g.strokeStyle = '#16232a';
    g.lineWidth = 0.9;
    g.strokeRect(X + 0.5, Y + 0.5, 15, 7);
    g.strokeRect(X + 8, Y + 7.5, 7.5, 8);
    g.strokeRect(X + 0.5, Y + 7.5, 7.5, 8);

    // Highlight top edge
    g.fillStyle = 'rgba(170, 235, 225, 0.08)';
    g.fillRect(X + 1, Y + 1, 14, 1.4);

    // Draping moss vines
    if ((x + y * 3) % 3 === 0) {
      g.fillStyle = '#3f845e';
      g.beginPath();
      g.ellipse(X + 4, Y + 2.5, 3, 1.8, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#53a877';
      g.beginPath();
      g.ellipse(X + 3.2, Y + 5.2, 1.2, 2.2, 0.2, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }

  if (c === 'r' || c === 'E') {
    const rg = g.createLinearGradient(0, Y, 0, Y + 16);
    rg.addColorStop(0, '#4f606b');
    rg.addColorStop(1, '#3e4c56');
    g.fillStyle = rg;
    g.fillRect(X, Y, 16, 16);

    g.strokeStyle = 'rgba(20,30,36,0.35)';
    g.lineWidth = 0.7;
    g.strokeRect(X + 0.5, Y + 0.5, 15, 15);

    if ((x * 5 + y * 7) % 4 === 0) {
      g.fillStyle = '#40825f';
      g.beginPath();
      g.ellipse(X + 11.5, Y + 3.2, 2.1, 1.3, 0.2, 0, Math.PI * 2);
      g.fill();
    }
    if (c === 'E') {
      g.fillStyle = '#0c171d';
      roundRectPath(g, X + 1.5, Y + 1, 13, 14, 2);
      g.fill();
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i === 0 ? '#5eead4' : '#4f6978';
        g.fillRect(X + 2.5, Y + 2.2 + i * 3.2, 11, 1.5);
      }
      g.strokeStyle = 'rgba(94,234,212,0.5)';
      g.lineWidth = 0.8;
      roundRectPath(g, X + 1.5, Y + 1, 13, 14, 2);
      g.stroke();
    }
    return;
  }

  if (c === 'p') {
    // Ornate royal teal carpet with gold trim
    const pg = g.createLinearGradient(X, Y, X + 16, Y);
    pg.addColorStop(0, '#274d56');
    pg.addColorStop(0.5, '#3b6d77');
    pg.addColorStop(1, '#274d56');
    g.fillStyle = pg;
    g.fillRect(X, Y, 16, 16);
    g.fillStyle = '#d4af52';
    g.fillRect(X + 0.5, Y, 1.2, 16);
    g.fillRect(X + 14.3, Y, 1.2, 16);
    if ((x + y) % 2 === 0) {
      g.fillStyle = 'rgba(110, 240, 220, 0.5)';
      g.beginPath();
      g.moveTo(X + 8, Y + 5.8);
      g.lineTo(X + 10.2, Y + 8);
      g.lineTo(X + 8, Y + 10.2);
      g.lineTo(X + 5.8, Y + 8);
      g.closePath();
      g.fill();
    }
    return;
  }

  if (c === '~') {
    // Smooth rippling cerulean water
    const wg = g.createLinearGradient(0, Y, 0, Y + 16);
    wg.addColorStop(0, '#2f68c9');
    wg.addColorStop(1, '#4482e0');
    g.fillStyle = wg;
    g.fillRect(X, Y, 16, 16);

    const waveShift = Math.sin(t / 460 + x * 0.9 + y * 0.7) * 2.2;
    g.strokeStyle = 'rgba(185, 225, 255, 0.55)';
    g.lineWidth = 1.1;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(X + 2.5 + waveShift, Y + 5.5);
    g.quadraticCurveTo(X + 6 + waveShift, Y + 4.1, X + 9.5 + waveShift, Y + 5.5);
    g.moveTo(X + 5 - waveShift * 0.6, Y + 11.5);
    g.quadraticCurveTo(X + 8.5 - waveShift * 0.6, Y + 10.2, X + 12 - waveShift * 0.6, Y + 11.5);
    g.stroke();
    return;
  }

  if (c === '=') {
    // Warm beveled sandstone cobblestones
    const sg = g.createLinearGradient(0, Y, 0, Y + 16);
    sg.addColorStop(0, '#d6b67d');
    sg.addColorStop(1, '#be985d');
    g.fillStyle = sg;
    g.fillRect(X, Y, 16, 16);
    g.fillStyle = 'rgba(255,245,220,0.28)';
    roundRectPath(g, X + 1.2, Y + 1.5, 6.2, 5.4, 1.8);
    g.fill();
    roundRectPath(g, X + 8.4, Y + 8.2, 6.2, 5.8, 1.8);
    g.fill();
    g.fillStyle = 'rgba(95,65,25,0.18)';
    roundRectPath(g, X + 8.6, Y + 1.8, 5.8, 4.8, 1.5);
    g.fill();
    roundRectPath(g, X + 1.6, Y + 8.6, 5.4, 5.2, 1.5);
    g.fill();
    return;
  }

  if (c === '^') {
    // Pitched shingled terracotta roof with overhang shadow
    const rg = g.createLinearGradient(0, Y, 0, Y + 16);
    rg.addColorStop(0, '#cb4a3d');
    rg.addColorStop(0.65, '#ad3128');
    rg.addColorStop(1, '#7c2019');
    g.fillStyle = rg;
    g.fillRect(X, Y, 16, 16);
    g.strokeStyle = 'rgba(70, 14, 10, 0.35)';
    g.lineWidth = 0.8;
    for (let row = 4; row < 16; row += 4) {
      g.beginPath();
      g.moveTo(X, Y + row);
      g.lineTo(X + 16, Y + row);
      g.stroke();
      for (let col = (row % 8 === 0 ? 4 : 0); col < 16; col += 8) {
        g.beginPath();
        g.moveTo(X + col, Y + row - 4);
        g.lineTo(X + col, Y + row);
        g.stroke();
      }
    }
    // Roof ridge sheen
    g.fillStyle = 'rgba(255,215,190,0.2)';
    g.fillRect(X, Y, 16, 1.6);
    return;
  }

  if (c === '#' || c === 'D') {
    // Warm timber-framed cottage walls
    const wg = g.createLinearGradient(0, Y, 0, Y + 16);
    wg.addColorStop(0, '#e3d5b7');
    wg.addColorStop(1, '#cdbca0');
    g.fillStyle = wg;
    g.fillRect(X, Y, 16, 16);

    // Timber crossbeams
    g.fillStyle = '#8b6a44';
    g.fillRect(X, Y + 14.2, 16, 1.8);
    g.fillStyle = 'rgba(120, 90, 50, 0.16)';
    g.fillRect(X, Y, 16, 2);

    if (c === 'D') {
      // Arched wooden door with warm brass knob & hinges
      g.fillStyle = '#4a2b13';
      roundRectPath(g, X + 2.5, Y + 1.5, 11, 14.5, 4.5);
      g.fill();
      const dg = g.createLinearGradient(X + 3, Y, X + 13, Y);
      dg.addColorStop(0, '#7c4b23');
      dg.addColorStop(0.5, '#683b18');
      dg.addColorStop(1, '#522c10');
      g.fillStyle = dg;
      roundRectPath(g, X + 3.4, Y + 2.4, 9.2, 13.6, 3.6);
      g.fill();
      g.fillStyle = '#f8d054';
      g.beginPath();
      g.arc(X + 10.6, Y + 9.8, 1.1, 0, Math.PI * 2);
      g.fill();
    } else if ((x + y) % 2) {
      // Soft glowing cottage window
      g.fillStyle = '#6c4928';
      roundRectPath(g, X + 4.2, Y + 3, 7.6, 6.8, 1.2);
      g.fill();
      const gl = g.createLinearGradient(0, Y + 3.5, 0, Y + 9);
      gl.addColorStop(0, '#8cc4f2');
      gl.addColorStop(1, '#4b7eb8');
      g.fillStyle = gl;
      roundRectPath(g, X + 5, Y + 3.8, 6, 5.2, 0.7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.fillRect(X + 5.6, Y + 4.3, 1.6, 2.2);
      g.fillStyle = '#6c4928';
      g.fillRect(X + 7.7, Y + 3.8, 0.6, 5.2);
      g.fillRect(X + 5, Y + 6.1, 6, 0.6);
    }
    return;
  }

  // Lush soft meadow grass
  const gg = g.createLinearGradient(0, Y, 0, Y + 16);
  gg.addColorStop(0, c === 'C' || c === 'R' ? '#49733d' : '#58a842');
  gg.addColorStop(1, c === 'C' || c === 'R' ? '#3d6133' : '#4a9436');
  g.fillStyle = gg;
  g.fillRect(X, Y, 16, 16);

  // Subtle grass tufts & tiny wildflowers
  if (h > 0.35 && c === '.') {
    g.strokeStyle = 'rgba(130, 215, 95, 0.55)';
    g.lineWidth = 0.8;
    const tx = X + 3 + (x * 5) % 9;
    const ty = Y + 4 + (y * 7) % 8;
    g.beginPath();
    g.moveTo(tx, ty + 2.5);
    g.lineTo(tx - 1, ty);
    g.moveTo(tx + 1.5, ty + 2.5);
    g.lineTo(tx + 2.5, ty + 0.3);
    g.stroke();
    if (h > 0.84) {
      g.fillStyle = x % 2 === 0 ? '#fff5c2' : '#ffd2e5';
      g.beginPath();
      g.arc(X + 11, Y + 11, 1.1, 0, Math.PI * 2);
      g.fill();
    }
  }

  if (c === 'C') {
    // Detailed cave entrance arch with warm torch glow
    g.fillStyle = '#535157';
    roundRectPath(g, X + 0.5, Y + 1, 15, 15, 6);
    g.fill();
    g.fillStyle = '#6c6872';
    roundRectPath(g, X + 1.5, Y + 1.8, 13, 6, 4);
    g.fill();
    g.fillStyle = '#0e0b12';
    roundRectPath(g, X + 3, Y + 4.8, 10, 11.2, 4);
    g.fill();

    // Flickering torch halo
    const flick = 0.85 + Math.sin(t / 130) * 0.15;
    const tg = g.createRadialGradient(X + 2.2, Y + 8.5, 0.5, X + 2.2, Y + 8.5, 7 * flick);
    tg.addColorStop(0, 'rgba(255, 220, 100, 0.72)');
    tg.addColorStop(1, 'rgba(255, 120, 30, 0)');
    g.fillStyle = tg;
    g.fillRect(X - 5, Y + 1, 15, 15);
    g.fillStyle = '#5b3616';
    g.fillRect(X + 1.4, Y + 9.2, 1.6, 5);
    g.fillStyle = '#ffcf54';
    g.beginPath();
    g.arc(X + 2.2, Y + 8.5, 1.5, 0, Math.PI * 2);
    g.fill();
  }

  if (c === 'R') {
    // Ancient mossy stone archway with soft teal rune glow
    const pulse = 0.75 + Math.sin(t / 280) * 0.25;
    const ag = g.createRadialGradient(X + 8, Y + 9, 1, X + 8, Y + 9, 10);
    ag.addColorStop(0, `rgba(94, 234, 212, ${(0.34 * pulse).toFixed(2)})`);
    ag.addColorStop(1, 'rgba(45, 212, 191, 0)');
    g.fillStyle = ag;
    g.fillRect(X - 2, Y - 1, 20, 18);

    g.fillStyle = '#385260';
    roundRectPath(g, X + 0.5, Y + 0.8, 15, 15.2, 4.5);
    g.fill();
    g.fillStyle = '#4f7282';
    roundRectPath(g, X + 1.5, Y + 1.5, 13, 3.6, 2);
    g.fill();
    g.fillStyle = '#0c1d24';
    roundRectPath(g, X + 3, Y + 4.4, 10, 11.6, 3.5);
    g.fill();

    // Glowing teal runes
    g.fillStyle = `rgba(120, 250, 230, ${pulse.toFixed(2)})`;
    g.fillRect(X + 1.2, Y + 6.4, 1.1, 3.2);
    g.fillRect(X + 13.7, Y + 6.4, 1.1, 3.2);
    g.beginPath();
    g.arc(X + 8, Y + 2.8, 1.2, 0, Math.PI * 2);
    g.fill();
  }

  if (c === 'T') {
    // Soft grounded shadow
    g.fillStyle = 'rgba(18, 38, 14, 0.35)';
    g.beginPath();
    g.ellipse(X + 8.5, Y + 13.8, 6.2, 2.5, 0, 0, Math.PI * 2);
    g.fill();

    // Bark trunk
    g.fillStyle = '#5c3b1e';
    roundRectPath(g, X + 6.2, Y + 9.2, 3.6, 5.6, 1.2);
    g.fill();

    // Layered lush canopy
    g.fillStyle = '#1d5d2b';
    g.beginPath();
    g.arc(X + 8, Y + 7.6, 6.8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2e853c';
    g.beginPath();
    g.arc(X + 7.2, Y + 6.2, 5.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4bb356';
    g.beginPath();
    g.arc(X + 5.8, Y + 4.4, 3.1, 0, Math.PI * 2);
    g.fill();
  }
}

function drawHouseSigns(g: CanvasRenderingContext2D): void {
  const drawBoard = (x: number, y: number, bg: string, fg: string, letter: string) => {
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.3)';
    roundRectPath(g, x + 0.6, y + 0.9, 12, 11, 2.6);
    g.fill();

    g.fillStyle = bg;
    roundRectPath(g, x, y, 12, 11, 2.6);
    g.fill();
    g.strokeStyle = '#e8c25a';
    g.lineWidth = 0.9;
    roundRectPath(g, x, y, 12, 11, 2.6);
    g.stroke();

    g.font = '800 7.5px "Plus Jakarta Sans", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = fg;
    g.fillText(letter, x + 6, y + 5.8);
    g.restore();
  };

  drawBoard(66, 51, '#543013', '#ffe066', 'P');
  drawBoard(194, 51, '#1c4d3a', '#7dffb2', 'L');
}

function drawSprite(
  g: CanvasRenderingContext2D,
  px: number,
  py: number,
  c1: string,
  c2: string,
  facing: number,
  walkFrame: number,
  hasCape = false
): void {
  const step = walkFrame ? 1 : 0;

  // Soft elliptical drop shadow
  g.fillStyle = 'rgba(0, 0, 0, 0.28)';
  g.beginPath();
  g.ellipse(px + 8, py + 14.3, 5.2, 2.1, 0, 0, Math.PI * 2);
  g.fill();

  // Optional shaded fluttering leather cape
  if (hasCape) {
    const cg = g.createLinearGradient(0, py + 6.5, 0, py + 14.5);
    cg.addColorStop(0, '#a86f3e');
    cg.addColorStop(1, '#6c401d');
    g.fillStyle = cg;
    g.beginPath();
    g.moveTo(px + 3.6, py + 7.2);
    g.lineTo(px + 12.4, py + 7.2);
    g.lineTo(px + 13.8, py + 13.2 + step * 0.7);
    g.lineTo(px + 2.2, py + 13.2 + (1 - step) * 0.5);
    g.closePath();
    g.fill();
  }

  // Boots
  g.fillStyle = '#3a2515';
  roundRectPath(g, px + 4.3, py + 11.4, 3.1, 3.2 - step * 0.6, 1.2);
  g.fill();
  roundRectPath(g, px + 8.6, py + 11.4, 3.1, 2.6 + step * 0.6, 1.2);
  g.fill();

  // Tunic body with soft vertical shading & belt
  g.fillStyle = c1;
  roundRectPath(g, px + 3.8, py + 6.8, 8.4, 5.8, 2.4);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.16)';
  roundRectPath(g, px + 4.4, py + 7.2, 3.2, 4.2, 1.2);
  g.fill();
  g.fillStyle = '#4a3219';
  g.fillRect(px + 3.9, py + 10.2, 8.2, 1.3);
  g.fillStyle = '#e8c25a';
  g.fillRect(px + 7.1, py + 10.1, 1.8, 1.5);

  // Rounded head
  g.fillStyle = '#f2c9a0';
  g.beginPath();
  g.arc(px + 8, py + 4.4, 4.1, 0, Math.PI * 2);
  g.fill();

  // Hair cap with highlight
  g.fillStyle = c2;
  g.beginPath();
  if (facing === 3) {
    g.arc(px + 8, py + 3.8, 4.3, 0, Math.PI * 2);
  } else {
    g.arc(px + 8, py + 3.4, 4.3, Math.PI * 0.92, Math.PI * 2.08);
  }
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath();
  g.ellipse(px + 6.8, py + 1.8, 2.1, 1, -0.3, 0, Math.PI * 2);
  g.fill();

  // Expressive eyes with glints
  if (facing !== 3) {
    const drawEye = (ex: number, ey: number) => {
      g.fillStyle = '#14141c';
      g.beginPath();
      g.ellipse(ex, ey, 0.85, 1.1, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.fillRect(ex - 0.35, ey - 0.65, 0.55, 0.55);
    };
    if (facing === 0) {
      drawEye(px + 6.3, py + 5.1);
      drawEye(px + 9.7, py + 5.1);
    } else if (facing === 1) {
      drawEye(px + 5.3, py + 5.1);
    } else if (facing === 2) {
      drawEye(px + 10.7, py + 5.1);
    }
  }
}

function drawEntity(
  g: CanvasRenderingContext2D,
  e: EntityState,
  t: number
): void {
  const X = e.x * TILE_SIZE;
  const Y = e.y * TILE_SIZE;

  if (e.k === 'n') {
    drawSprite(g, X, Y, e.c ?? '#888', e.h ?? '#444', e.f ?? 0, 0);
  } else if (e.k === 'c') {
    // Rounded domed treasure chest with iron bands & gold clasp
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    g.ellipse(X + 8, Y + 14.3, 6, 2, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#75441b';
    roundRectPath(g, X + 2, Y + 6, 12, 8.2, 2);
    g.fill();
    g.fillStyle = e.open ? '#2a180d' : '#a8692c';
    roundRectPath(g, X + 2, Y + (e.open ? 2.5 : 4.2), 12, 4.4, 2.2);
    g.fill();
    if (!e.open) {
      g.fillStyle = '#e0a943';
      g.fillRect(X + 4, Y + 4.4, 1.3, 9.6);
      g.fillRect(X + 10.7, Y + 4.4, 1.3, 9.6);
      g.fillStyle = '#ffe066';
      roundRectPath(g, X + 6.7, Y + 8.1, 2.6, 3.2, 0.8);
      g.fill();
    }
  } else if (e.k === 'h') {
    // Glowing multi-faceted Healing Crystal pedestal
    const bob = Math.sin(t / 260) * 1.6;
    const aura = g.createRadialGradient(X + 8, Y + 6 + bob, 1, X + 8, Y + 6 + bob, 10);
    aura.addColorStop(0, 'rgba(110, 250, 230, 0.55)');
    aura.addColorStop(1, 'rgba(45, 212, 191, 0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(X + 8, Y + 6 + bob, 10, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#334855';
    roundRectPath(g, X + 3, Y + 11, 10, 3.8, 1.5);
    g.fill();
    g.fillStyle = '#628394';
    roundRectPath(g, X + 4, Y + 10, 8, 2, 1);
    g.fill();

    // Faceted crystal diamond
    g.fillStyle = '#2dd4bf';
    g.beginPath();
    g.moveTo(X + 8, Y + 1.5 + bob);
    g.lineTo(X + 11.4, Y + 6 + bob);
    g.lineTo(X + 8, Y + 10.5 + bob);
    g.lineTo(X + 4.6, Y + 6 + bob);
    g.closePath();
    g.fill();
    g.fillStyle = '#a8fff3';
    g.beginPath();
    g.moveTo(X + 8, Y + 1.5 + bob);
    g.lineTo(X + 9.4, Y + 6 + bob);
    g.lineTo(X + 8, Y + 8.6 + bob);
    g.lineTo(X + 5.8, Y + 6 + bob);
    g.closePath();
    g.fill();
  } else if (e.foe === 'G') {
    const pulse = 0.7 + Math.sin(t / 280) * 0.3;
    g.fillStyle = 'rgba(0,0,0,0.34)';
    g.beginPath();
    g.ellipse(X + 8, Y + 14.3, 6.5, 2.2, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#475660';
    roundRectPath(g, X + 1.8, Y + 2.2, 12.4, 11.8, 3);
    g.fill();
    g.fillStyle = '#687b87';
    roundRectPath(g, X + 3, Y + 1.2, 10, 5.2, 2.2);
    g.fill();
    g.fillStyle = `rgba(94, 234, 212, ${pulse.toFixed(2)})`;
    g.beginPath();
    g.arc(X + 5.8, Y + 3.8, 1.1, 0, Math.PI * 2);
    g.arc(X + 10.2, Y + 3.8, 1.1, 0, Math.PI * 2);
    g.arc(X + 8, Y + 9.4, 2.1, 0, Math.PI * 2);
    g.fill();
  } else {
    // Map Rei Slime boss
    g.fillStyle = 'rgba(0,0,0,0.32)';
    g.beginPath();
    g.ellipse(X + 8, Y + 14.2, 7.2, 2.5, 0, 0, Math.PI * 2);
    g.fill();

    const sg = g.createRadialGradient(X + 5.5, Y + 6, 1, X + 8, Y + 9, 9);
    sg.addColorStop(0, '#c084fc');
    sg.addColorStop(1, '#6b21a8');
    g.fillStyle = sg;
    g.beginPath();
    g.ellipse(X + 8, Y + 9.4, 7.8, 6.2, 0, 0, Math.PI * 2);
    g.fill();

    // Mini gold crown
    g.fillStyle = '#f8d04a';
    g.beginPath();
    g.moveTo(X + 3.8, Y + 3.4);
    g.lineTo(X + 4.8, Y + 0.2);
    g.lineTo(X + 6.8, Y + 2.6);
    g.lineTo(X + 8, Y - 0.5);
    g.lineTo(X + 9.2, Y + 2.6);
    g.lineTo(X + 11.2, Y + 0.2);
    g.lineTo(X + 12.2, Y + 3.4);
    g.closePath();
    g.fill();

    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(X + 5.6, Y + 8.6, 1.5, 1.8, 0, 0, Math.PI * 2);
    g.ellipse(X + 10.4, Y + 8.6, 1.5, 1.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#111';
    g.beginPath();
    g.arc(X + 5.8, Y + 9, 0.85, 0, Math.PI * 2);
    g.arc(X + 10.2, Y + 9, 0.85, 0, Math.PI * 2);
    g.fill();
  }
}

function drawFoeSprite(
  g: CanvasRenderingContext2D,
  k: FoeKey,
  t: number,
  lungeProgress: number,
  dissolveProgress: number
): void {
  const bob = Math.sin(t / 300) * 3;
  const lungeY = lungeProgress > 0 ? Math.sin(lungeProgress * Math.PI) * 20 : 0;
  const lungeScale =
    lungeProgress > 0 ? 1 + Math.sin(lungeProgress * Math.PI) * 0.14 : 1;

  g.save();
  // Grounded battle shadow under monster
  if (dissolveProgress < 0.85) {
    g.fillStyle = `rgba(0, 0, 0, ${(0.34 * (1 - dissolveProgress)).toFixed(2)})`;
    const sr = k === 'K' || k === 'G' ? 50 : 32;
    g.beginPath();
    g.ellipse(160, 130, sr, 10, 0, 0, Math.PI * 2);
    g.fill();
  }

  g.translate(160, 88 + bob + lungeY);
  if (dissolveProgress > 0) {
    g.globalAlpha = Math.max(0, 1 - dissolveProgress);
    const shrink = 1 - dissolveProgress * 0.35;
    g.scale(shrink, 1 + dissolveProgress * 0.25);
  } else {
    g.scale(lungeScale, lungeScale);
  }

  if (k === 's' || k === 'K') {
    const isKing = k === 'K';
    if (isKing) g.scale(1.48, 1.48);
    const squash = 1 + Math.sin(t / 240) * 0.04;
    g.scale(squash, 2 - squash);

    const bodyGrad = g.createRadialGradient(-10, -8, 3, 0, 8, 34);
    if (isKing) {
      bodyGrad.addColorStop(0, '#d8a6ff');
      bodyGrad.addColorStop(0.55, '#8a4ad0');
      bodyGrad.addColorStop(1, '#4c1d95');
    } else {
      bodyGrad.addColorStop(0, '#9bf5d4');
      bodyGrad.addColorStop(0.55, '#3cc497');
      bodyGrad.addColorStop(1, '#1b7a5e');
    }
    g.fillStyle = bodyGrad;
    g.beginPath();
    g.moveTo(-31, 14);
    g.bezierCurveTo(-34, -18, 34, -18, 31, 14);
    g.quadraticCurveTo(0, 32, -31, 14);
    g.closePath();
    g.fill();

    // Soft glossy jelly highlight
    g.fillStyle = 'rgba(255, 255, 255, 0.42)';
    g.beginPath();
    g.ellipse(-12, -5, 9, 5, -0.45, 0, Math.PI * 2);
    g.fill();

    // Expressive shaded eyes
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(-10, 4, 6.2, 7.2, 0, 0, Math.PI * 2);
    g.ellipse(10, 4, 6.2, 7.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#181420';
    g.beginPath();
    g.ellipse(-9, 5.5, 3.2, 4.1, 0, 0, Math.PI * 2);
    g.ellipse(11, 5.5, 3.2, 4.1, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(-10.2, 3.6, 1.3, 0, Math.PI * 2);
    g.arc(9.8, 3.6, 1.3, 0, Math.PI * 2);
    g.fill();

    // Happy/royal smile
    g.strokeStyle = isKing ? '#2c104f' : '#0f4738';
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, 11, 7, 0.25, Math.PI - 0.25);
    g.stroke();

    if (isKing) {
      const cg = g.createLinearGradient(-14, -30, 14, -12);
      cg.addColorStop(0, '#fff29c');
      cg.addColorStop(0.5, '#f5c518');
      cg.addColorStop(1, '#c48a0c');
      g.fillStyle = cg;
      g.beginPath();
      g.moveTo(-15, -13);
      g.lineTo(-12, -29);
      g.lineTo(-5, -16);
      g.lineTo(0, -33);
      g.lineTo(5, -16);
      g.lineTo(12, -29);
      g.lineTo(15, -13);
      g.closePath();
      g.fill();
      g.strokeStyle = '#8c5a04';
      g.lineWidth = 1;
      g.stroke();

      // Crown jewels
      g.fillStyle = '#e63946';
      g.beginPath();
      g.arc(0, -18, 2.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2dd4bf';
      g.beginPath();
      g.arc(-7.5, -16.5, 1.5, 0, Math.PI * 2);
      g.arc(7.5, -16.5, 1.5, 0, Math.PI * 2);
      g.fill();
    }
  } else if (k === 'b') {
    const w = Math.sin(t / 95) * 11;
    // Silky curved wings
    const wingGrad = g.createLinearGradient(0, -18, 0, 16);
    wingGrad.addColorStop(0, '#4a366e');
    wingGrad.addColorStop(1, '#1e1530');
    g.fillStyle = wingGrad;
    [-1, 1].forEach((dir) => {
      g.beginPath();
      g.moveTo(dir * 8, -2);
      g.quadraticCurveTo(dir * 28, -22 + w, dir * 48, -12 + w);
      g.quadraticCurveTo(dir * 38, 12, dir * 24, 8);
      g.quadraticCurveTo(dir * 16, 16, dir * 8, 10);
      g.closePath();
      g.fill();
      g.strokeStyle = '#181028';
      g.lineWidth = 1;
      g.stroke();
    });

    // Fuzzy bat body & ears
    const bg = g.createRadialGradient(-4, -4, 2, 0, 4, 20);
    bg.addColorStop(0, '#5a4482');
    bg.addColorStop(1, '#261b3a');
    g.fillStyle = bg;
    g.beginPath();
    g.ellipse(0, 2, 15, 17, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(-10, -11);
    g.lineTo(-14, -26);
    g.lineTo(-3, -15);
    g.moveTo(10, -11);
    g.lineTo(14, -26);
    g.lineTo(3, -15);
    g.fill();

    g.fillStyle = '#ff4757';
    g.beginPath();
    g.ellipse(-5.5, -2, 3, 2.8, 0, 0, Math.PI * 2);
    g.ellipse(5.5, -2, 3, 2.8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(-6, -2.8, 1, 0, Math.PI * 2);
    g.arc(5, -2.8, 1, 0, Math.PI * 2);
    g.fill();
  } else if (k === 'k') {
    // Shaded ivory Esqueleto warrior
    const boneGrad = g.createRadialGradient(-5, -20, 2, 0, -16, 22);
    boneGrad.addColorStop(0, '#f5f0e6');
    boneGrad.addColorStop(1, '#b8b0a0');

    // Steel blade
    const sg = g.createLinearGradient(18, -28, 25, 14);
    sg.addColorStop(0, '#e2e8f0');
    sg.addColorStop(1, '#64748b');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(21, -30);
    g.lineTo(25, -20);
    g.lineTo(24, 14);
    g.lineTo(18, 14);
    g.lineTo(18, -20);
    g.closePath();
    g.fill();
    g.fillStyle = '#785020';
    roundRectPath(g, 14, 12, 14, 4.5, 2);
    g.fill();

    // Ribcage
    g.fillStyle = boneGrad;
    roundRectPath(g, -3.5, -2, 7, 34, 3);
    g.fill();
    for (let i = 0; i < 3; i++) {
      roundRectPath(g, -15 + i * 1.5, 4 + i * 8, 30 - i * 3, 5, 2.5);
      g.fill();
    }

    // Sculpted skull
    g.beginPath();
    g.arc(0, -18, 15, 0, Math.PI * 2);
    g.fill();
    roundRectPath(g, -9.5, -10, 19, 10, 3);
    g.fill();
    g.fillStyle = '#18141c';
    g.beginPath();
    g.ellipse(-5.5, -17, 4, 4.6, 0.1, 0, Math.PI * 2);
    g.ellipse(5.5, -17, 4, 4.6, -0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5eead4';
    g.beginPath();
    g.arc(-5.5, -17, 1.3, 0, Math.PI * 2);
    g.arc(5.5, -17, 1.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a222c';
    g.beginPath();
    g.moveTo(0, -13);
    g.lineTo(-2.5, -9);
    g.lineTo(2.5, -9);
    g.closePath();
    g.fill();
  } else if (k === 'f') {
    // Ethereal wispy Fantasma
    const sway = Math.sin(t / 220) * 6;
    g.translate(sway, 0);

    const aura = g.createRadialGradient(0, -4, 4, 0, -4, 42);
    aura.addColorStop(0, 'rgba(130, 230, 255, 0.35)');
    aura.addColorStop(1, 'rgba(80, 140, 220, 0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(0, -4, 42, 0, Math.PI * 2);
    g.fill();

    const gg = g.createLinearGradient(0, -34, 0, 26);
    gg.addColorStop(0, 'rgba(185, 240, 255, 0.92)');
    gg.addColorStop(0.55, 'rgba(92, 134, 189, 0.85)');
    gg.addColorStop(1, 'rgba(42, 68, 118, 0.1)');
    g.fillStyle = gg;
    g.beginPath();
    g.moveTo(-22, 24);
    g.quadraticCurveTo(-28, -4, -18, -22);
    g.quadraticCurveTo(0, -42, 18, -22);
    g.quadraticCurveTo(28, -4, 22, 24);
    g.quadraticCurveTo(10, 12, 0, 26);
    g.quadraticCurveTo(-10, 12, -22, 24);
    g.closePath();
    g.fill();

    g.fillStyle = '#0e1a36';
    g.beginPath();
    g.ellipse(-7, -14, 4.5, 5.8, 0.15, 0, Math.PI * 2);
    g.ellipse(7, -14, 4.5, 5.8, -0.15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#9ff5ff';
    g.beginPath();
    g.arc(-6.5, -15, 1.8, 0, Math.PI * 2);
    g.arc(6.5, -15, 1.8, 0, Math.PI * 2);
    g.fill();
  } else if (k === 'G') {
    // Monumental Guardião de Pedra
    const pulse = 0.65 + Math.sin(t / 220) * 0.35;
    const runeColor = `rgba(110, 252, 232, ${pulse.toFixed(2)})`;

    const coreAura = g.createRadialGradient(0, 2, 2, 0, 2, 42);
    coreAura.addColorStop(0, `rgba(94, 234, 212, ${(0.38 * pulse).toFixed(2)})`);
    coreAura.addColorStop(1, 'rgba(45, 212, 191, 0)');
    g.fillStyle = coreAura;
    g.beginPath();
    g.arc(0, 2, 42, 0, Math.PI * 2);
    g.fill();

    const stGrad = g.createLinearGradient(0, -48, 0, 34);
    stGrad.addColorStop(0, '#6a7f8c');
    stGrad.addColorStop(0.5, '#4b5c67');
    stGrad.addColorStop(1, '#2c3840');

    // Armored gauntlets
    g.fillStyle = stGrad;
    roundRectPath(g, -46, -18, 19, 48, 6);
    g.fill();
    roundRectPath(g, 27, -18, 19, 48, 6);
    g.fill();

    // Torso
    roundRectPath(g, -29, -27, 58, 60, 8);
    g.fill();
    g.strokeStyle = '#253138';
    g.lineWidth = 1.4;
    g.stroke();

    // Sculpted head & horns
    roundRectPath(g, -18, -46, 36, 24, 6);
    g.fill();
    g.fillStyle = '#384751';
    g.beginPath();
    g.moveTo(-16, -42);
    g.lineTo(-24, -55);
    g.lineTo(-9, -45);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(16, -42);
    g.lineTo(24, -55);
    g.lineTo(9, -45);
    g.closePath();
    g.fill();

    // Golden runic bands
    g.fillStyle = '#dcb553';
    roundRectPath(g, -25, 18, 50, 4.5, 2);
    g.fill();
    roundRectPath(g, -45, 18, 17, 4, 1.5);
    g.fill();
    roundRectPath(g, 28, 18, 17, 4, 1.5);
    g.fill();

    // Glowing rune eyes & chest core
    g.fillStyle = runeColor;
    roundRectPath(g, -12, -37, 8, 4.2, 2);
    g.fill();
    roundRectPath(g, 4, -37, 8, 4.2, 2);
    g.fill();
    g.beginPath();
    g.arc(0, 1, 9.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ebfffc';
    g.beginPath();
    g.arc(0, 1, 4.8, 0, Math.PI * 2);
    g.fill();
  } else {
    // Shaded Goblin warrior
    // Wooden club
    const cg = g.createLinearGradient(22, -14, 30, 32);
    cg.addColorStop(0, '#8c5d30');
    cg.addColorStop(1, '#4a2e14');
    g.fillStyle = cg;
    roundRectPath(g, 22, -12, 8.5, 42, 4);
    g.fill();

    // Leather armor body
    const lg = g.createLinearGradient(0, -2, 0, 34);
    lg.addColorStop(0, '#8c6638');
    lg.addColorStop(1, '#543b1e');
    g.fillStyle = lg;
    roundRectPath(g, -19, -2, 38, 36, 7);
    g.fill();

    // Head & pointed ears
    const skin = g.createRadialGradient(-6, -20, 2, 0, -14, 22);
    skin.addColorStop(0, '#82c95a');
    skin.addColorStop(1, '#3f7827');
    g.fillStyle = skin;
    g.beginPath();
    g.moveTo(-14, -20);
    g.lineTo(-32, -26);
    g.lineTo(-14, -8);
    g.moveTo(14, -20);
    g.lineTo(32, -26);
    g.lineTo(14, -8);
    g.fill();
    roundRectPath(g, -17, -29, 34, 29, 9);
    g.fill();

    g.fillStyle = '#ffe066';
    g.beginPath();
    g.ellipse(-7, -17, 3.6, 3.2, 0, 0, Math.PI * 2);
    g.ellipse(7, -17, 3.6, 3.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#18141c';
    g.beginPath();
    g.arc(-6.5, -17, 1.5, 0, Math.PI * 2);
    g.arc(6.5, -17, 1.5, 0, Math.PI * 2);
    g.fill();

    // Grin & tusks
    g.fillStyle = '#2d1e12';
    roundRectPath(g, -9, -8.5, 18, 4.2, 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(-6, -8.5);
    g.lineTo(-4.2, -5.2);
    g.lineTo(-2.4, -8.5);
    g.moveTo(2.4, -8.5);
    g.lineTo(4.2, -5.2);
    g.lineTo(6, -8.5);
    g.fill();
  }

  g.restore();
}

export function drawMap(g: CanvasRenderingContext2D, state: GameState): void {
  const m = MAPS[state.P.m];
  const oy = Math.floor((CANVAS_H - m.r.length * TILE_SIZE) / 2);

  g.fillStyle = '#08090f';
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);

  g.save();
  g.translate(0, oy);
  m.r.forEach((row, y) => {
    [...row].forEach((c, x) => drawTile(g, c, x, y, state.t));
  });

  if (state.P.m === 0) {
    drawHouseSigns(g);
  }

  state.E[state.P.m]
    .filter((e) => !e.gone)
    .forEach((e) => drawEntity(g, e, state.t));

  drawSprite(
    g,
    state.P.x * TILE_SIZE,
    state.P.y * TILE_SIZE,
    '#2f5fd0',
    '#5a3a1a',
    state.P.f,
    state.fr,
    state.P.eqCape === 'leather'
  );
  g.restore();

  // Compact translucent-rimmed HUD
  drawWin(g, 3, 3, 146, 28);
  g.font = FONT_SMALL;
  drawText(g, `Nv ${state.P.lv}   PV ${state.P.hp}/${state.P.mhp}`, 10, 7);
  drawText(g, `PM ${state.P.mp}/${state.P.mmp}   ${state.P.gold}g`, 10, 18, '#ffe066');

  if (state.sub === 'free') {
    drawWin(g, 250, 3, 66, 20);
    g.textAlign = 'center';
    drawText(g, 'B: Menu', 283, 8, '#ffe066');
    g.textAlign = 'left';
  }
}

function drawPauseOverlay(
  g: CanvasRenderingContext2D,
  state: GameState,
  muted: boolean
): void {
  const { P, pauseTab, pauseCur, itemCur } = state;

  g.fillStyle = 'rgba(6, 8, 22, 0.48)';
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);

  g.font = FONT_SMALL;

  if (pauseTab === 'root') {
    const items = [
      'Status',
      `Itens (${P.pots})`,
      'Salvar',
      muted ? 'Som: Desligado' : 'Som: Ligado',
      'Título',
    ];
    drawWin(g, 10, 34, 134, 118);
    items.forEach((label, i) => {
      const selected = i === pauseCur;
      drawText(
        g,
        `${selected ? '▸ ' : '  '}${label}`,
        19,
        46 + i * 20,
        selected ? '#ffe066' : '#fff'
      );
    });

    drawWin(g, 152, 34, 158, 118);
    drawText(g, MAPS[P.m].name, 162, 44, '#ffe066');
    drawText(g, `Nv ${P.lv}   •   ${P.gold}g`, 162, 60);
    drawText(g, `PV ${P.hp}/${P.mhp}`, 162, 76);
    drawBar(g, 162, 88, 136, 6, P.hp / P.mhp, '#46d884');
    drawText(g, `PM ${P.mp}/${P.mmp}`, 162, 99);
    drawBar(g, 162, 111, 136, 6, P.mp / P.mmp, '#4ea8ff');
    drawText(g, getQuestLabel(P.q), 162, 123, '#ffe066');
    drawText(g, getSideQuestLabel(P.sq), 162, 135, '#7cf7e4');

    drawWin(g, 10, 198, 300, 32);
    g.textAlign = 'center';
    drawText(g, 'A: Selecionar   •   B: Voltar ao jogo', 160, 209, '#d8e4ff');
    g.textAlign = 'left';
  } else if (pauseTab === 'status') {
    const nextXp = getXpForNextLevel(P.lv);
    const def = getPlayerDef(P);
    drawWin(g, 14, 10, 292, 214);
    g.font = FONT_BOLD;
    drawText(g, 'Status do Herói', 26, 20, '#ffe066');
    g.font = FONT_SMALL;

    // Hero portrait frame
    g.fillStyle = '#0e1748';
    roundRectPath(g, 26, 36, 40, 40, 5);
    g.fill();
    g.strokeStyle = '#7c8ef0';
    g.lineWidth = 1;
    roundRectPath(g, 26, 36, 40, 40, 5);
    g.stroke();
    g.save();
    g.translate(30, 40);
    g.scale(2, 2);
    drawSprite(g, 0, 0, '#2f5fd0', '#5a3a1a', 0, 0, P.eqCape === 'leather');
    g.restore();

    drawText(g, `Nível: ${P.lv}`, 78, 38);
    drawText(g, `ATQ: ${P.atk}   •   DEF: ${def}`, 78, 52);
    drawText(g, `Ouro: ${P.gold}g`, 78, 66, '#ffe066');

    drawText(g, `PV: ${P.hp}/${P.mhp}`, 26, 86);
    drawBar(g, 128, 87, 162, 8, P.hp / P.mhp, '#46d884');

    drawText(g, `PM: ${P.mp}/${P.mmp}`, 26, 101);
    drawBar(g, 128, 102, 162, 8, P.mp / P.mmp, '#4ea8ff');

    drawText(g, `XP: ${P.xp}/${nextXp}`, 26, 116);
    drawBar(g, 128, 117, 162, 8, P.xp / nextXp, '#f5c518');

    drawText(
      g,
      `Arma: ${P.eqWeapon === 'ancient' ? 'Espada Antiga (+3 ATQ)' : 'Espada Simples'}`,
      26,
      134,
      P.eqWeapon === 'ancient' ? '#ffe066' : '#d8e4ff'
    );
    drawText(
      g,
      `Capa: ${P.eqCape === 'leather' ? 'Capa de Couro (+2 DEF)' : 'Nenhuma'}`,
      26,
      147,
      P.eqCape === 'leather' ? '#ffe066' : '#d8e4ff'
    );
    drawText(g, `Vitórias: ${P.wins}`, 26, 163);
    drawText(g, `Tempo: ${formatPlayTime(P.playSeconds)}`, 164, 163);
    drawText(g, `Principal: ${getQuestLabel(P.q)}`, 26, 179, '#ffe066');
    drawText(g, `Extra: ${getSideQuestLabel(P.sq)}`, 26, 193, '#7cf7e4');
    drawText(g, 'B: Voltar', 238, 206, '#d8e4ff');
  } else if (pauseTab === 'items') {
    const entries = buildInventoryEntries(P);
    const safeCur = Math.max(0, Math.min(entries.length - 1, itemCur));
    const selectedEntry = entries[safeCur];

    drawWin(g, 14, 16, 292, 160);
    g.font = FONT_BOLD;
    drawText(g, 'Inventário', 26, 26, '#ffe066');
    g.font = FONT_SMALL;
    g.textAlign = 'right';
    drawText(g, `ATQ: ${P.atk}  •  DEF: ${getPlayerDef(P)}`, 294, 27, '#d8e4ff');
    g.textAlign = 'left';

    entries.forEach((entry, idx) => {
      const sel = idx === safeCur;
      const yPos = 48 + idx * 19;
      if (sel) {
        g.fillStyle = 'rgba(255, 224, 102, 0.14)';
        roundRectPath(g, 20, yPos - 2, 280, 15, 3);
        g.fill();
      }
      const color = sel
        ? '#ffe066'
        : entry.disabled
          ? '#8b95b8'
          : '#fff';
      drawText(g, `${sel ? '▸ ' : '  '}${entry.label}`, 26, yPos + 1, color);
      if (entry.equipped) {
        g.textAlign = 'right';
        drawText(g, '[Equipado]', 294, yPos + 1, '#5ef2a8');
        g.textAlign = 'left';
      }
    });

    drawWin(g, 14, 182, 292, 44);
    if (selectedEntry) {
      drawText(g, selectedEntry.desc, 24, 191, '#d8e4ff');
    }
    const hint = selectedEntry?.actionHint
      ? `${selectedEntry.actionHint}   •   B: Voltar`
      : 'B: Voltar';
    drawText(g, hint, 24, 207, '#ffe066');
  }
}

export function drawBattle(
  g: CanvasRenderingContext2D,
  state: GameState
): void {
  const en = state.en;
  if (!en) return;

  const isCave = state.P.m === 1;
  const isRuins = state.P.m === 2;

  const sky = g.createLinearGradient(0, 0, 0, 126);
  const ground = g.createLinearGradient(0, 120, 0, CANVAS_H);
  if (isRuins) {
    sky.addColorStop(0, '#0a1922');
    sky.addColorStop(1, '#20454f');
    ground.addColorStop(0, '#334d52');
    ground.addColorStop(1, '#121f24');
  } else if (isCave) {
    sky.addColorStop(0, '#120d22');
    sky.addColorStop(1, '#31264a');
    ground.addColorStop(0, '#443a40');
    ground.addColorStop(1, '#1b161d');
  } else {
    sky.addColorStop(0, '#0f1c45');
    sky.addColorStop(1, '#305082');
    ground.addColorStop(0, '#357044');
    ground.addColorStop(1, '#183622');
  }
  g.fillStyle = sky;
  g.fillRect(0, 0, CANVAS_W, 124);

  // Atmospheric silhouette layer
  if (isRuins) {
    g.fillStyle = 'rgba(15, 32, 38, 0.55)';
    [32, 86, 224, 276].forEach((px, i) => {
      const h = i % 2 === 0 ? 78 : 54;
      g.fillRect(px, 122 - h, 18, h);
      g.fillRect(px - 3, 122 - h, 24, 6);
    });
    // Floating teal dust motes
    for (let i = 0; i < 8; i++) {
      const mx = (i * 45 + Math.sin(state.t / 900 + i) * 10) % CANVAS_W;
      const my = 32 + Math.cos(state.t / 700 + i) * 28;
      g.fillStyle = 'rgba(120, 250, 232, 0.35)';
      g.beginPath();
      g.arc(mx, my, 1.4, 0, Math.PI * 2);
      g.fill();
    }
  } else if (isCave) {
    // Vaulted stalactites
    g.fillStyle = '#1b1429';
    for (let i = 0; i < 11; i++) {
      const sx = i * 32;
      const sh = 18 + (i % 3) * 12;
      g.beginPath();
      g.moveTo(sx, 0);
      g.lineTo(sx + 16, sh);
      g.lineTo(sx + 32, 0);
      g.closePath();
      g.fill();
    }
    // Warm glow orbs
    const cg = g.createRadialGradient(160, 86, 10, 160, 86, 120);
    cg.addColorStop(0, 'rgba(130, 95, 190, 0.25)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cg;
    g.fillRect(0, 0, CANVAS_W, 130);
  } else {
    // Moon & layered rolling hills
    g.fillStyle = 'rgba(255, 248, 210, 0.85)';
    g.beginPath();
    g.arc(270, 32, 12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(20, 38, 66, 0.55)';
    g.beginPath();
    g.moveTo(0, 122);
    g.quadraticCurveTo(80, 74, 160, 104);
    g.quadraticCurveTo(240, 68, 320, 98);
    g.lineTo(320, 122);
    g.closePath();
    g.fill();
  }

  g.fillStyle = ground;
  g.fillRect(0, 120, CANVAS_W, CANVAS_H - 120);

  // Horizon highlight line
  g.fillStyle = isRuins
    ? 'rgba(110, 210, 200, 0.35)'
    : isCave
      ? 'rgba(180, 155, 190, 0.22)'
      : 'rgba(130, 220, 135, 0.32)';
  g.fillRect(0, 120, CANVAS_W, 2);

  // Enemy dissolve / hit blink / lunge
  const dissolveElapsed = state.t - state.foeDissolveStart;
  const dissolving = state.foeDissolveStart > 0 && dissolveElapsed >= 0;
  const dissolveProgress = dissolving ? Math.min(1, dissolveElapsed / 500) : 0;

  const lungeElapsed = state.t - state.foeLungeStart;
  const lungeProgress =
    state.foeLungeStart > 0 && lungeElapsed >= 0 && lungeElapsed < 280
      ? lungeElapsed / 280
      : 0;

  const blinking =
    state.t - state.hitAt < 300 && Math.floor(state.t / 55) % 2 === 1;

  if ((en.hp > 0 || (dissolving && dissolveProgress < 1)) && !blinking) {
    drawFoeSprite(g, en.k, state.t, lungeProgress, dissolveProgress);
  }

  // Enemy name & smooth glossy HP bar
  g.font = FONT_BOLD;
  drawText(g, en.n, 10, 8);
  const maxHp = FOES[en.k].hp;
  drawBar(g, 10, 22, 118, 9, state.enDisplayHp / maxHp, '#ef4444');

  // Red vignette flash on player damage
  const pFlashElapsed = state.t - state.playerFlashAt;
  if (state.playerFlashAt > 0 && pFlashElapsed >= 0 && pFlashElapsed < 240) {
    const a = (1 - pFlashElapsed / 240) * 0.42;
    g.fillStyle = `rgba(220, 35, 35, ${a.toFixed(2)})`;
    g.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  // Hero status box
  drawWin(g, 204, 168, 112, 68);
  g.font = FONT_SMALL;
  drawText(g, `Herói  •  Nv ${state.P.lv}`, 214, 176, '#ffe066');
  drawText(g, `PV ${state.P.hp}/${state.P.mhp}`, 214, 190);
  drawBar(g, 214, 201, 92, 5.5, state.P.hp / state.P.mhp, '#46d884');
  drawText(g, `PM ${state.P.mp}/${state.P.mmp}`, 214, 210);
  drawBar(g, 214, 221, 92, 5.5, state.P.mp / state.P.mmp, '#4ea8ff');
}

export function drawUI(g: CanvasRenderingContext2D, state: GameState): void {
  const isBattle = state.sc === 'battle';
  const w = isBattle ? 196 : 312;
  const h = 68;
  const y = 168;

  g.font = FONT_SMALL;

  if (state.sub === 'msg' && state.msgs.length > 0) {
    drawWin(g, 4, y, w, h);
    g.textBaseline = 'top';
    wrapText(g, state.msgs[0], w - 24)
      .slice(0, 4)
      .forEach((line, i) => drawText(g, line, 14, y + 10 + i * 12));
    if (Math.floor(state.t / 400) % 2 === 0) {
      drawText(g, '▾', w - 10, y + h - 16, '#ffe066');
    }
  } else if (state.sub === 'choice' && state.ch) {
    drawWin(g, 4, y, w, h);
    wrapText(g, state.ch.p, w - 24)
      .slice(0, 2)
      .forEach((line, i) => drawText(g, line, 14, y + 9 + i * 11));
    state.ch.o.forEach((option, i) => {
      const selected = i === state.ch!.c;
      if (selected) {
        g.fillStyle = 'rgba(255, 224, 102, 0.14)';
        roundRectPath(g, 10, y + 36 + i * 13, w - 20, 12, 3);
        g.fill();
      }
      drawText(
        g,
        `${selected ? '▸ ' : '  '}${option}`,
        14,
        y + 38 + i * 13,
        selected ? '#ffe066' : '#fff'
      );
    });
  } else if (state.sub === 'menu') {
    drawWin(g, 4, y, w, h);
    const actions = [
      'Atacar',
      'Fogo (3 PM)',
      `Poção x${state.P.pots}`,
      'Fugir',
    ];
    actions.forEach((option, i) => {
      const selected = i === state.cur;
      if (selected) {
        g.fillStyle = 'rgba(255, 224, 102, 0.14)';
        roundRectPath(g, 10, y + 7 + i * 14, w - 20, 13, 3);
        g.fill();
      }
      drawText(
        g,
        `${selected ? '▸ ' : '  '}${option}`,
        16,
        y + 9 + i * 14,
        selected ? '#ffe066' : '#fff'
      );
    });
  }
}

export function drawTitle(
  g: CanvasRenderingContext2D,
  state: GameState
): void {
  const grad = g.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#091038');
  grad.addColorStop(0.55, '#1e1f52');
  grad.addColorStop(1, '#3b275c');
  g.fillStyle = grad;
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Soft glowing moon
  const mg = g.createRadialGradient(262, 46, 6, 262, 46, 38);
  mg.addColorStop(0, 'rgba(255, 245, 200, 0.95)');
  mg.addColorStop(0.35, 'rgba(255, 232, 160, 0.35)');
  mg.addColorStop(1, 'rgba(255, 220, 120, 0)');
  g.fillStyle = mg;
  g.beginPath();
  g.arc(262, 46, 38, 0, Math.PI * 2);
  g.fill();

  // Twinkling stars
  for (let i = 0; i < 38; i++) {
    const twinkle = 0.35 + Math.abs(Math.sin(state.t / 700 + i * 1.9)) * 0.65;
    g.fillStyle = `rgba(255, 255, 255, ${twinkle.toFixed(2)})`;
    g.beginPath();
    g.arc((i * 97) % CANVAS_W, (i * 53) % 116, i % 5 === 0 ? 1.2 : 0.7, 0, Math.PI * 2);
    g.fill();
  }

  // Distant mountain silhouette
  g.fillStyle = '#191638';
  g.beginPath();
  g.moveTo(0, 240);
  g.lineTo(0, 178);
  g.quadraticCurveTo(60, 134, 120, 164);
  g.quadraticCurveTo(220, 120, 320, 168);
  g.lineTo(320, 240);
  g.closePath();
  g.fill();

  // Castle silhouette with warm lit windows
  g.fillStyle = '#110d24';
  g.fillRect(102, 132, 116, 108);
  for (let i = 0; i < 5; i++) g.fillRect(102 + i * 25, 120, 16, 14);
  g.fillRect(138, 98, 44, 42);
  g.fillRect(138, 88, 9, 12);
  g.fillRect(173, 88, 9, 12);

  // Warm glowing castle gate & windows
  const gateGlow = g.createRadialGradient(160, 158, 2, 160, 158, 22);
  gateGlow.addColorStop(0, 'rgba(255, 210, 90, 0.75)');
  gateGlow.addColorStop(1, 'rgba(255, 170, 50, 0)');
  g.fillStyle = gateGlow;
  g.beginPath();
  g.arc(160, 158, 22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f8cf54';
  roundRectPath(g, 154, 148, 12, 18, 6);
  g.fill();
  g.fillRect(146, 110, 5, 8);
  g.fillRect(169, 110, 5, 8);

  // Drifting golden fireflies
  for (let i = 0; i < 8; i++) {
    const fx = (i * 53 + Math.sin(state.t / 950 + i) * 16 + CANVAS_W) % CANVAS_W;
    const fy = 152 + Math.cos(state.t / 750 + i * 1.4) * 30;
    const fa = 0.4 + Math.abs(Math.sin(state.t / 400 + i)) * 0.6;
    g.fillStyle = `rgba(255, 224, 110, ${fa.toFixed(2)})`;
    g.beginPath();
    g.arc(fx, fy, 1.5, 0, Math.PI * 2);
    g.fill();
  }

  // Crisp gold-gradient fantasy title
  g.textAlign = 'center';
  g.font = FONT_TITLE;
  const tg = g.createLinearGradient(0, 22, 0, 74);
  tg.addColorStop(0, '#fff2b2');
  tg.addColorStop(0.5, '#f5c518');
  tg.addColorStop(1, '#c98a12');

  g.lineWidth = 3;
  g.strokeStyle = 'rgba(10, 8, 22, 0.85)';
  g.strokeText('LENDA DE', 160, 28);
  g.fillStyle = tg;
  g.fillText('LENDA DE', 160, 28);

  g.strokeText('ELDORIA', 160, 54);
  g.fillStyle = tg;
  g.fillText('ELDORIA', 160, 54);

  g.font = FONT_BOLD;
  if (Math.floor(state.t / 520) % 2 === 0) {
    drawText(g, 'Pressione Z ou toque em A', 160, 200, '#fff8dc');
  }
  g.textAlign = 'left';
}

export function drawEnd(g: CanvasRenderingContext2D, state: GameState): void {
  const grad = g.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, '#090e38');
  grad.addColorStop(1, '#2d2356');
  g.fillStyle = grad;
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);

  for (let i = 0; i < 32; i++) {
    const a = 0.4 + Math.abs(Math.sin(state.t / 500 + i)) * 0.6;
    g.fillStyle = i % 3 === 0 ? `rgba(255, 224, 102, ${a.toFixed(2)})` : `rgba(255,255,255,${a.toFixed(2)})`;
    g.beginPath();
    g.arc((i * 89) % CANVAS_W, (i * 47) % CANVAS_H, i % 4 === 0 ? 1.3 : 0.8, 0, Math.PI * 2);
    g.fill();
  }

  g.textAlign = 'center';
  g.font = FONT_TITLE;
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.strokeText('FIM', 160, 38);
  g.fillStyle = '#f5c518';
  g.fillText('FIM', 160, 38);

  g.font = FONT_BOLD;
  drawText(g, 'Você salvou Eldoria!', 160, 72, '#fff');

  drawWin(g, 40, 98, 240, 84);
  g.textAlign = 'left';
  g.font = FONT_SMALL;
  drawText(g, `Nível: ${state.P.lv}`, 58, 114, '#ffe066');
  drawText(g, `Ouro: ${state.P.gold}g`, 166, 114, '#ffe066');
  drawText(g, `Vitórias: ${state.P.wins}`, 58, 134);
  drawText(g, `Tempo: ${formatPlayTime(state.P.playSeconds)}`, 166, 134);
  drawText(
    g,
    `Missão Extra: ${state.P.sq === 3 ? 'Completa!' : 'Pendente'}`,
    58,
    156,
    state.P.sq === 3 ? '#7cf7e4' : '#d8e4ff'
  );

  g.textAlign = 'center';
  g.font = FONT_BOLD;
  if (Math.floor(state.t / 520) % 2 === 0) {
    drawText(g, 'A para continuar explorando', 160, 202, '#fff8dc');
  }
  g.textAlign = 'left';
}

export function renderFrame(
  g: CanvasRenderingContext2D,
  state: GameState,
  muted: boolean,
  reducedMotion: boolean
): void {
  g.save();
  g.scale(RENDER_SCALE, RENDER_SCALE);
  g.font = FONT_SMALL;
  g.textBaseline = 'top';
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';

  const shake = getShakeOffset(state, reducedMotion);

  g.save();
  g.translate(shake.x, shake.y);

  if (state.sc === 'title') {
    drawTitle(g, state);
  } else if (state.sc === 'end') {
    drawEnd(g, state);
  } else {
    if (state.sc === 'battle') {
      drawBattle(g, state);
    } else {
      drawMap(g, state);
    }
    if (state.sub === 'pause') {
      drawPauseOverlay(g, state, muted);
    } else {
      drawUI(g, state);
    }
  }

  renderVfx(g, state);
  g.restore();
  g.restore();
}
