import { CANVAS_H, CANVAS_W, FONT_BOLD } from './data';
import type { GameState, VfxEffect } from './types';

function drawOutlinedText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string
): void {
  g.save();
  g.font = FONT_BOLD;
  g.lineWidth = 2.6;
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(10, 12, 24, 0.92)';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
  g.restore();
}

export function spawnVfx(state: GameState, fx: Omit<VfxEffect, 'start'>): void {
  state.vfx.push({ ...fx, start: state.t });
}

export function triggerShake(
  state: GameState,
  duration = 220,
  amp = 4
): void {
  state.shakeStart = state.t;
  state.shakeDuration = duration;
  state.shakeAmp = amp;
}

export function getShakeOffset(
  state: GameState,
  reducedMotion: boolean
): { x: number; y: number } {
  if (reducedMotion) return { x: 0, y: 0 };
  const elapsed = state.t - state.shakeStart;
  if (elapsed < 0 || elapsed >= state.shakeDuration || state.shakeDuration <= 0) {
    return { x: 0, y: 0 };
  }
  const decay = 1 - elapsed / state.shakeDuration;
  const amp = state.shakeAmp * decay;
  return {
    x: Math.sin(elapsed * 0.14) * amp,
    y: Math.cos(elapsed * 0.19) * amp * 0.55,
  };
}

export function renderVfx(
  g: CanvasRenderingContext2D,
  state: GameState
): void {
  const now = state.t;
  state.vfx = state.vfx.filter((fx) => now - fx.start < fx.duration);

  for (const fx of state.vfx) {
    const p = Math.min(1, Math.max(0, (now - fx.start) / fx.duration));

    if (fx.type === 'transition') {
      const alpha = (1 - p) * (0.55 + Math.sin(p * Math.PI * 4) * 0.25);
      const rg = g.createRadialGradient(
        CANVAS_W / 2,
        CANVAS_H / 2,
        10,
        CANVAS_W / 2,
        CANVAS_H / 2,
        CANVAS_W * 0.72
      );
      rg.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(2)})`);
      rg.addColorStop(1, `rgba(180, 210, 255, ${(alpha * 0.7).toFixed(2)})`);
      g.fillStyle = rg;
      g.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else if (fx.type === 'slash') {
      const cx = fx.x ?? 160;
      const cy = fx.y ?? 88;
      g.save();
      g.translate(cx, cy);
      g.rotate(-0.65);

      // Smooth glowing crescent arc
      const sweep = Math.min(1, p * 1.6);
      const alpha = Math.max(0, 1 - p * 0.95);
      g.globalAlpha = alpha;
      g.strokeStyle = 'rgba(255, 232, 120, 0.85)';
      g.lineWidth = 7 * (1 - p * 0.55);
      g.lineCap = 'round';
      g.beginPath();
      g.arc(0, 0, 34, -1.2, -1.2 + sweep * 2.4);
      g.stroke();

      g.strokeStyle = '#ffffff';
      g.lineWidth = 3 * (1 - p * 0.5);
      g.beginPath();
      g.arc(0, 0, 34, -1.1, -1.1 + sweep * 2.2);
      g.stroke();

      // Impact glint burst
      if (p > 0.12) {
        const len = (p - 0.12) * 38;
        g.strokeStyle = '#fff5b8';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-len * 0.4, 0);
        g.lineTo(len * 0.4, 0);
        g.moveTo(0, -len * 0.4);
        g.lineTo(0, len * 0.4);
        g.stroke();
      }
      g.restore();
    } else if (fx.type === 'fire') {
      const cx = fx.x ?? 160;
      const cy = fx.y ?? 92;
      g.save();
      const flashAlpha = Math.sin(p * Math.PI) * 0.34;
      const bgGlow = g.createRadialGradient(cx, cy, 8, cx, cy, 120);
      bgGlow.addColorStop(0, `rgba(255, 160, 50, ${flashAlpha.toFixed(2)})`);
      bgGlow.addColorStop(1, 'rgba(255, 70, 20, 0)');
      g.fillStyle = bgGlow;
      g.fillRect(0, 0, CANVAS_W, 168);

      // Rising volumetric flame orbs
      for (let i = 0; i < 12; i++) {
        const phase = p * 1.45 - i * 0.05;
        if (phase < 0 || phase > 1) continue;
        const angle = i * 1.05 + p * 3.8;
        const spread = Math.sin(phase * Math.PI) * 36;
        const px = cx + Math.cos(angle) * spread;
        const py = cy + 28 - phase * 78;
        const radius = (1 - phase * 0.55) * 11 + 2;
        const fg = g.createRadialGradient(px, py, 1, px, py, radius);
        fg.addColorStop(0, `rgba(255, 248, 180, ${(1 - phase * 0.6).toFixed(2)})`);
        fg.addColorStop(0.45, `rgba(255, 145, 35, ${(1 - phase * 0.75).toFixed(2)})`);
        fg.addColorStop(1, 'rgba(215, 45, 15, 0)');
        g.fillStyle = fg;
        g.beginPath();
        g.arc(px, py, radius, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    } else if (fx.type === 'heal') {
      const cx = fx.x ?? 260;
      const cy = fx.y ?? 192;
      g.save();
      // Soft rising luminous ring
      const ringAlpha = Math.sin(p * Math.PI) * 0.75;
      g.strokeStyle = `rgba(110, 250, 185, ${ringAlpha.toFixed(2)})`;
      g.lineWidth = 2.2;
      g.beginPath();
      g.ellipse(cx, cy + 12 - p * 30, 18 + p * 22, 6 + p * 4, 0, 0, Math.PI * 2);
      g.stroke();

      // Gentle twinkling cross sparkles
      for (let i = 0; i < 8; i++) {
        const localP = Math.min(1, Math.max(0, p * 1.3 - i * 0.055));
        if (localP <= 0 || localP >= 1) continue;
        const px = cx + Math.sin(i * 2.15 + p * 2.2) * 34;
        const py = cy + 18 - localP * 46;
        const s = 4 * Math.sin(localP * Math.PI) + 1;
        g.globalAlpha = 1 - localP * 0.7;
        g.fillStyle = i % 2 === 0 ? '#72f7ba' : '#e6fff4';
        g.beginPath();
        g.moveTo(px, py - s);
        g.lineTo(px + 1.2, py - 1.2);
        g.lineTo(px + s, py);
        g.lineTo(px + 1.2, py + 1.2);
        g.lineTo(px, py + s);
        g.lineTo(px - 1.2, py + 1.2);
        g.lineTo(px - s, py);
        g.lineTo(px - 1.2, py - 1.2);
        g.closePath();
        g.fill();
      }
      g.restore();
    } else if (fx.type === 'floatText' && fx.text) {
      const baseX = fx.x ?? 160;
      const baseY = fx.y ?? 70;
      const bounce =
        p < 0.25 ? Math.sin((p / 0.25) * Math.PI) * 14 : 14 + (p - 0.25) * 10;
      const alpha = p > 0.72 ? 1 - (p - 0.72) / 0.28 : 1;
      g.save();
      g.globalAlpha = Math.max(0, alpha);
      g.textAlign = 'center';
      drawOutlinedText(g, fx.text, baseX, baseY - bounce, fx.color ?? '#fff');
      g.textAlign = 'left';
      g.restore();
    }
  }
}
