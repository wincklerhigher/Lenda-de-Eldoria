import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, Menu } from 'lucide-react';
import { CANVAS_H, CANVAS_W, RENDER_SCALE } from './game/data';
import { EldoriaEngine } from './game/engine';
import type { ConsoleSnapshot, ControlKey } from './game/types';

const KEY_MAP: Record<string, ControlKey> = {
  ArrowUp: 'up',
  w: 'up',
  ArrowDown: 'down',
  s: 'down',
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
  z: 'a',
  Enter: 'a',
  ' ': 'a',
  x: 'b',
  Escape: 'b',
};

const INITIAL_SNAPSHOT: ConsoleSnapshot = {
  muted: false,
  scene: 'title',
  pauseOpen: false,
  canOpenMenu: false,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<EldoriaEngine | null>(null);
  const [snap, setSnap] = useState<ConsoleSnapshot>(INITIAL_SNAPSHOT);
  const [pressed, setPressed] = useState<Partial<Record<ControlKey, boolean>>>({});

  const markPressed = useCallback((key: ControlKey, active: boolean) => {
    setPressed((prev) =>
      prev[key] === active ? prev : { ...prev, [key]: active }
    );
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new EldoriaEngine(canvas, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;
    engine.start();

    const onKeyDown = (e: KeyboardEvent) => {
      const normalized = e.key.length > 1 ? e.key : e.key.toLowerCase();
      if (normalized === 'm' && !e.repeat) {
        e.preventDefault();
        engine.toggleMute();
        return;
      }
      const k = KEY_MAP[normalized];
      if (!k) return;
      e.preventDefault();
      if (e.repeat) return;
      engine.setHeld(k, true);
      markPressed(k, true);
      engine.press(k);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const normalized = e.key.length > 1 ? e.key : e.key.toLowerCase();
      const k = KEY_MAP[normalized];
      if (!k) return;
      engine.setHeld(k, false);
      markPressed(k, false);
    };

    const onBlur = () => {
      (['up', 'down', 'left', 'right', 'a', 'b'] as ControlKey[]).forEach((k) => {
        engine.setHeld(k, false);
      });
      setPressed({});
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      engine.dispose();
      engineRef.current = null;
    };
  }, [markPressed]);

  const handleControlDown = useCallback(
    (k: ControlKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      const engine = engineRef.current;
      if (!engine) return;
      engine.setHeld(k, true);
      markPressed(k, true);
      engine.press(k);
    },
    [markPressed]
  );

  const handleControlUp = useCallback(
    (k: ControlKey) => () => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.setHeld(k, false);
      markPressed(k, false);
    },
    [markPressed]
  );

  const handleMenuClick = useCallback(() => {
    engineRef.current?.press('menu');
  }, []);

  const handleMuteClick = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const bLabel =
    snap.scene === 'map' && !snap.pauseOpen ? 'Menu' : 'Voltar';

  return (
    <main className="eldoria-shell">
      <div className="eldoria-pad-landscape-utils">
        <button
          type="button"
          className="eldoria-util-btn"
          data-active={snap.pauseOpen}
          disabled={!snap.canOpenMenu}
          onClick={handleMenuClick}
          aria-label="Abrir ou fechar menu de pausa"
        >
          <Menu size={12} aria-hidden="true" />
          <span>MENU</span>
        </button>
        <button
          type="button"
          className="eldoria-util-btn"
          data-active={!snap.muted}
          onClick={handleMuteClick}
          aria-label={snap.muted ? 'Ligar som' : 'Desligar som'}
        >
          {snap.muted ? (
            <VolumeX size={12} aria-hidden="true" />
          ) : (
            <Volume2 size={12} aria-hidden="true" />
          )}
          <span>{snap.muted ? 'MUDO' : 'SOM'}</span>
        </button>
      </div>

      <div className="eldoria-screen-wrap">
        <canvas
          ref={canvasRef}
          width={CANVAS_W * RENDER_SCALE}
          height={CANVAS_H * RENDER_SCALE}
          className="eldoria-canvas"
          aria-label="Tela do jogo Lenda de Eldoria"
        />
      </div>

      <section className="eldoria-pad" aria-label="Controle retrô">
        <div className="eldoria-pad-row">
          <div className="eldoria-dpad" role="group" aria-label="Direcional">
            <button
              type="button"
              className="eldoria-dpad-btn"
              data-k="up"
              data-pressed={Boolean(pressed.up)}
              aria-label="Andar para cima"
              onPointerDown={handleControlDown('up')}
              onPointerUp={handleControlUp('up')}
              onPointerLeave={handleControlUp('up')}
              onPointerCancel={handleControlUp('up')}
            >
              ▲
            </button>
            <button
              type="button"
              className="eldoria-dpad-btn"
              data-k="left"
              data-pressed={Boolean(pressed.left)}
              aria-label="Andar para a esquerda"
              onPointerDown={handleControlDown('left')}
              onPointerUp={handleControlUp('left')}
              onPointerLeave={handleControlUp('left')}
              onPointerCancel={handleControlUp('left')}
            >
              ◀
            </button>
            <div className="eldoria-dpad-center" aria-hidden="true" />
            <button
              type="button"
              className="eldoria-dpad-btn"
              data-k="right"
              data-pressed={Boolean(pressed.right)}
              aria-label="Andar para a direita"
              onPointerDown={handleControlDown('right')}
              onPointerUp={handleControlUp('right')}
              onPointerLeave={handleControlUp('right')}
              onPointerCancel={handleControlUp('right')}
            >
              ▶
            </button>
            <button
              type="button"
              className="eldoria-dpad-btn"
              data-k="down"
              data-pressed={Boolean(pressed.down)}
              aria-label="Andar para baixo"
              onPointerDown={handleControlDown('down')}
              onPointerUp={handleControlUp('down')}
              onPointerLeave={handleControlUp('down')}
              onPointerCancel={handleControlUp('down')}
            >
              ▼
            </button>
          </div>

          <div className="eldoria-ab" role="group" aria-label="Botões de ação">
            <button
              type="button"
              className="eldoria-action-btn"
              data-k="b"
              data-pressed={Boolean(pressed.b)}
              aria-label={bLabel}
              onPointerDown={handleControlDown('b')}
              onPointerUp={handleControlUp('b')}
              onPointerLeave={handleControlUp('b')}
              onPointerCancel={handleControlUp('b')}
            >
              B
              <span className="eldoria-action-label">{bLabel}</span>
            </button>
            <button
              type="button"
              className="eldoria-action-btn"
              data-k="a"
              data-pressed={Boolean(pressed.a)}
              aria-label="Agir"
              onPointerDown={handleControlDown('a')}
              onPointerUp={handleControlUp('a')}
              onPointerLeave={handleControlUp('a')}
              onPointerCancel={handleControlUp('a')}
            >
              A
              <span className="eldoria-action-label">Agir</span>
            </button>
          </div>
        </div>

        <div className="eldoria-util-row">
          <button
            type="button"
            className="eldoria-util-btn"
            data-active={snap.pauseOpen}
            disabled={!snap.canOpenMenu}
            onClick={handleMenuClick}
            aria-label="Abrir ou fechar menu de pausa"
          >
            <Menu size={12} aria-hidden="true" />
            <span>MENU</span>
          </button>
          <button
            type="button"
            className="eldoria-util-btn"
            data-active={!snap.muted}
            onClick={handleMuteClick}
            aria-label={snap.muted ? 'Ligar som' : 'Desligar som'}
          >
            {snap.muted ? (
              <VolumeX size={12} aria-hidden="true" />
            ) : (
              <Volume2 size={12} aria-hidden="true" />
            )}
            <span>{snap.muted ? 'MUDO' : 'SOM'}</span>
          </button>
        </div>
      </section>

      <p className="eldoria-hint">
        Setas ou WASD: andar · Z / Enter: agir · X / Esc: menu e voltar · M: som
      </p>
    </main>
  );
}
