import { ChiptuneAudio } from './audio';
import {
  DX,
  DY,
  FONT_SMALL,
  FONT_TITLE,
  FOES,
  MAPS,
  buildInventoryEntries,
  createEntities,
  createInitialPlayer,
  getPlayerDef,
  getXpForNextLevel,
  hasSavedGame,
  loadSavedGame,
  randInt,
  saveGame,
} from './data';
import { renderFrame } from './renderer';
import type {
  ConsoleSnapshot,
  ControlKey,
  FoeTemplate,
  GameState,
} from './types';
import { spawnVfx, triggerShake } from './vfx';

export class EldoriaEngine {
  private g: CanvasRenderingContext2D;
  private audio = new ChiptuneAudio();
  private state: GameState;
  private held: Partial<Record<ControlKey, boolean>> = {};
  private rafId: number | null = null;
  private lastSnapshotKey = '';
  private onSnapshot?: (snap: ConsoleSnapshot) => void;
  private reducedMotion = false;
  private disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    onSnapshot?: (snap: ConsoleSnapshot) => void
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.g = ctx;
    this.g.imageSmoothingEnabled = true;
    this.g.imageSmoothingQuality = 'high';
    this.onSnapshot = onSnapshot;

    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = mq.matches;
      mq.addEventListener?.('change', this.handleMotionChange);
    }

    const P = createInitialPlayer();
    this.state = {
      sc: 'title',
      sub: 'free',
      pauseTab: 'root',
      pauseCur: 0,
      itemCur: 0,
      msgs: [],
      after: null,
      P,
      E: createEntities(() => this.state.P),
      en: null,
      enDisplayHp: 0,
      ch: null,
      cur: 0,
      t: 0,
      fr: 0,
      nm: 0,
      hitAt: -999,
      playerFlashAt: -999,
      shakeStart: -999,
      shakeDuration: 0,
      shakeAmp: 0,
      foeDissolveStart: -999,
      foeLungeStart: -999,
      vfx: [],
      lastTickTs: 0,
    };
  }

  private handleMotionChange = (e: MediaQueryListEvent): void => {
    this.reducedMotion = e.matches;
  };

  public start(): void {
    this.emitSnapshot();
    const boot = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(this.loop);
    };
    if (typeof document !== 'undefined' && document.fonts?.load) {
      Promise.allSettled([
        document.fonts.load(FONT_SMALL),
        document.fonts.load(FONT_TITLE),
      ]).then(boot);
    } else {
      boot();
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (typeof window !== 'undefined' && window.matchMedia) {
      window
        .matchMedia('(prefers-reduced-motion: reduce)')
        .removeEventListener?.('change', this.handleMotionChange);
    }
  }

  public setHeld(key: ControlKey, active: boolean): void {
    this.held[key] = active;
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.emitSnapshot();
    return muted;
  }

  public getSnapshot(): ConsoleSnapshot {
    return {
      muted: this.audio.isMuted(),
      scene: this.state.sc,
      pauseOpen: this.state.sub === 'pause',
      canOpenMenu:
        this.state.sc === 'map' &&
        (this.state.sub === 'free' || this.state.sub === 'pause'),
    };
  }

  private emitSnapshot(): void {
    if (!this.onSnapshot) return;
    const snap = this.getSnapshot();
    const key = `${snap.muted}|${snap.scene}|${snap.pauseOpen}|${snap.canOpenMenu}`;
    if (key !== this.lastSnapshotKey) {
      this.lastSnapshotKey = key;
      this.onSnapshot(snap);
    }
  }

  private loop = (ts: number): void => {
    if (this.disposed) return;
    const dt =
      this.state.lastTickTs > 0
        ? Math.min(100, Math.max(0, ts - this.state.lastTickTs))
        : 0;
    this.state.lastTickTs = ts;
    this.state.t = ts;

    // Accumulate play time while actively playing
    if (
      (this.state.sc === 'map' || this.state.sc === 'battle') &&
      this.state.sub !== 'pause'
    ) {
      this.state.P.playSeconds += dt / 1000;
    }

    // Smooth enemy HP bar interpolation
    if (this.state.en) {
      const target = Math.max(0, this.state.en.hp);
      if (this.state.enDisplayHp > target) {
        const speed = Math.max(0.25, (this.state.enDisplayHp - target) * 0.16);
        this.state.enDisplayHp = Math.max(target, this.state.enDisplayHp - speed);
      } else {
        this.state.enDisplayHp = target;
      }
    }

    // Grid movement repeat
    if (this.state.sc === 'map' && this.state.sub === 'free' && ts > this.state.nm) {
      const d = this.held.up
        ? 3
        : this.held.down
          ? 0
          : this.held.left
            ? 1
            : this.held.right
              ? 2
              : -1;
      if (d >= 0) {
        this.step(d);
        this.state.nm = ts + 140;
      }
    }

    renderFrame(this.g, this.state, this.audio.isMuted(), this.reducedMotion);
    this.emitSnapshot();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private newGame(): void {
    this.state.P = createInitialPlayer();
    this.state.E = createEntities(() => this.state.P);
    this.state.en = null;
    this.state.enDisplayHp = 0;
    this.state.ch = null;
    this.state.vfx = [];
    this.state.foeDissolveStart = -999;
    this.state.foeLungeStart = -999;
    this.state.pauseTab = 'root';
    this.state.pauseCur = 0;
    this.state.sc = 'map';
    this.state.sub = 'free';
    this.say([
      'Bem-vindo a Eldoria, herói!',
      'Fale com o ancião da vila. Ele está perto das casas.',
    ]);
  }

  private say(lines: string | string[], cb?: () => void): void {
    this.state.msgs = Array.isArray(lines) ? lines.slice() : [lines];
    this.state.after = cb ?? null;
    this.state.sub = 'msg';
    this.emitSnapshot();
  }

  private nextMsg(): void {
    this.state.msgs.shift();
    if (this.state.msgs.length === 0) {
      this.state.sub = 'free';
      const cb = this.state.after;
      this.state.after = null;
      if (cb) cb();
    } else {
      this.audio.play('cursor');
    }
    this.emitSnapshot();
  }

  private choose(
    prompt: string,
    options: string[],
    cb: (index: number) => void
  ): void {
    this.state.ch = { p: prompt, o: options, c: 0, cb };
    this.state.sub = 'choice';
    this.emitSnapshot();
  }

  private openPauseMenu(): void {
    if (this.state.sc !== 'map' || this.state.sub !== 'free') return;
    this.state.pauseTab = 'root';
    this.state.pauseCur = 0;
    this.state.itemCur = 0;
    this.state.sub = 'pause';
    this.audio.play('confirm');
    this.emitSnapshot();
  }

  private closePauseMenu(): void {
    this.state.pauseTab = 'root';
    this.state.sub = 'free';
    this.audio.play('cancel');
    this.emitSnapshot();
  }

  public press(k: ControlKey): void {
    this.audio.unlock();

    if (k === 'menu') {
      if (this.state.sc === 'map' && this.state.sub === 'free') {
        this.openPauseMenu();
      } else if (this.state.sub === 'pause') {
        this.closePauseMenu();
      }
      return;
    }

    if (this.state.sc === 'title') {
      if (k === 'a') {
        this.audio.play('confirm');
        if (hasSavedGame()) {
          const loaded = loadSavedGame(() => this.state.P);
          if (loaded) {
            this.state.P = loaded.P;
            this.state.E = loaded.E;
            this.state.sc = 'map';
            this.state.sub = 'free';
            this.choose(
              'Jogo salvo encontrado.',
              ['Continuar', 'Novo jogo'],
              (i) => {
                if (i === 1) {
                  this.newGame();
                } else {
                  this.audio.play('confirm');
                }
              }
            );
            return;
          }
        }
        this.newGame();
      }
      return;
    }

    if (this.state.sc === 'end') {
      if (k === 'a' || k === 'b') {
        this.audio.play('confirm');
        this.state.P.q = 3;
        saveGame(this.state.P, this.state.E);
        this.state.sc = 'map';
        this.state.sub = 'free';
        this.state.vfx = [];
        this.emitSnapshot();
      }
      return;
    }

    if (this.state.sub === 'anim') {
      return;
    }

    if (this.state.sub === 'msg') {
      if (k === 'a' || k === 'b') {
        this.nextMsg();
      }
      return;
    }

    if (this.state.sub === 'choice' && this.state.ch) {
      const ch = this.state.ch;
      if (k === 'up') {
        ch.c = (ch.c + ch.o.length - 1) % ch.o.length;
        this.audio.play('cursor');
      } else if (k === 'down') {
        ch.c = (ch.c + 1) % ch.o.length;
        this.audio.play('cursor');
      } else if (k === 'a' || k === 'b') {
        this.state.ch = null;
        this.state.sub = 'free';
        if (k === 'b') this.audio.play('cancel');
        else this.audio.play('confirm');
        ch.cb(k === 'a' ? ch.c : -1);
      }
      return;
    }

    if (this.state.sub === 'pause') {
      this.handlePauseInput(k);
      return;
    }

    if (this.state.sc === 'battle') {
      if (this.state.sub === 'menu') {
        if (k === 'up') {
          this.state.cur = (this.state.cur + 3) % 4;
          this.audio.play('cursor');
        } else if (k === 'down') {
          this.state.cur = (this.state.cur + 1) % 4;
          this.audio.play('cursor');
        } else if (k === 'a') {
          this.battleAction(this.state.cur);
        }
      }
      return;
    }

    if (this.state.sc === 'map' && this.state.sub === 'free') {
      if (k === 'a') {
        this.interact();
      } else if (k === 'b') {
        this.openPauseMenu();
      }
    }
  }

  private handlePauseInput(k: ControlKey): void {
    const { pauseTab, P } = this.state;

    if (pauseTab === 'root') {
      if (k === 'up') {
        this.state.pauseCur = (this.state.pauseCur + 4) % 5;
        this.audio.play('cursor');
      } else if (k === 'down') {
        this.state.pauseCur = (this.state.pauseCur + 1) % 5;
        this.audio.play('cursor');
      } else if (k === 'b') {
        this.closePauseMenu();
      } else if (k === 'a') {
        const sel = this.state.pauseCur;
        if (sel === 0) {
          this.state.pauseTab = 'status';
          this.audio.play('confirm');
        } else if (sel === 1) {
          this.state.pauseTab = 'items';
          this.state.itemCur = 0;
          this.audio.play('confirm');
        } else if (sel === 2) {
          const ok = saveGame(P, this.state.E);
          this.audio.play(ok ? 'save' : 'blocked');
          this.say(
            ok
              ? 'Progresso salvo com sucesso!'
              : 'Não foi possível salvar agora.',
            () => {
              this.state.sub = 'pause';
              this.state.pauseTab = 'root';
            }
          );
        } else if (sel === 3) {
          this.toggleMute();
        } else if (sel === 4) {
          this.audio.play('confirm');
          this.choose(
            'Voltar ao título? (Salve antes se desejar.)',
            ['Voltar', 'Cancelar'],
            (i) => {
              if (i === 0) {
                this.state.sc = 'title';
                this.state.sub = 'free';
                this.state.vfx = [];
                this.emitSnapshot();
              } else {
                this.state.sub = 'pause';
                this.state.pauseTab = 'root';
              }
            }
          );
        }
      }
      return;
    }

    if (pauseTab === 'status') {
      if (k === 'b' || k === 'a') {
        this.state.pauseTab = 'root';
        this.audio.play('cancel');
      }
      return;
    }

    if (pauseTab === 'items') {
      const entries = buildInventoryEntries(P);
      if (this.state.itemCur >= entries.length) {
        this.state.itemCur = Math.max(0, entries.length - 1);
      }

      if (k === 'up') {
        this.state.itemCur =
          (this.state.itemCur + entries.length - 1) % entries.length;
        this.audio.play('cursor');
        return;
      }
      if (k === 'down') {
        this.state.itemCur = (this.state.itemCur + 1) % entries.length;
        this.audio.play('cursor');
        return;
      }
      if (k === 'b') {
        this.state.pauseTab = 'root';
        this.audio.play('cancel');
        return;
      }
      if (k === 'a') {
        const selected = entries[this.state.itemCur];
        if (!selected) return;

        if (selected.id === 'potion') {
          if (P.pots <= 0) {
            this.audio.play('blocked');
            return;
          }
          if (P.hp >= P.mhp) {
            this.audio.play('blocked');
            this.say('Seu PV já está cheio!', () => {
              this.state.sub = 'pause';
              this.state.pauseTab = 'items';
            });
            return;
          }
          P.pots--;
          const healed = Math.min(25, P.mhp - P.hp);
          P.hp += healed;
          this.audio.play('heal');
          spawnVfx(this.state, { type: 'heal', duration: 520, x: 160, y: 112 });
          spawnVfx(this.state, {
            type: 'floatText',
            duration: 700,
            x: 160,
            y: 90,
            text: `+${healed}`,
            color: '#5ef2a8',
          });
          this.say(`Você usou uma Poção e recuperou ${healed} PV.`, () => {
            this.state.sub = 'pause';
            this.state.pauseTab = 'items';
          });
        } else if (selected.id === 'simpleSword') {
          if (P.eqWeapon === 'simple') {
            this.audio.play('blocked');
            this.say('Espada Simples já está equipada.', () => {
              this.state.sub = 'pause';
              this.state.pauseTab = 'items';
            });
            return;
          }
          P.eqWeapon = 'simple';
          P.atk -= 3;
          saveGame(P, this.state.E);
          this.audio.play('confirm');
          this.say('Você equipou a Espada Simples.', () => {
            this.state.sub = 'pause';
            this.state.pauseTab = 'items';
          });
        } else if (selected.id === 'ancientSword') {
          if (P.eqWeapon === 'ancient') {
            P.eqWeapon = 'simple';
            P.atk -= 3;
            saveGame(P, this.state.E);
            this.audio.play('cancel');
            this.say('Você desequipou a Espada Antiga (voltou à Simples).', () => {
              this.state.sub = 'pause';
              this.state.pauseTab = 'items';
            });
          } else {
            P.eqWeapon = 'ancient';
            P.atk += 3;
            saveGame(P, this.state.E);
            this.audio.play('confirm');
            this.say('Você equipou a Espada Antiga (+3 ATQ)!', () => {
              this.state.sub = 'pause';
              this.state.pauseTab = 'items';
            });
          }
        } else if (selected.id === 'leatherCape') {
          if (P.eqCape === 'leather') {
            P.eqCape = 'none';
            saveGame(P, this.state.E);
            this.audio.play('cancel');
            this.say('Você desequipou a Capa de Couro (-2 DEF).', () => {
              this.state.sub = 'pause';
              this.state.pauseTab = 'items';
            });
          } else {
            P.eqCape = 'leather';
            saveGame(P, this.state.E);
            this.audio.play('confirm');
            this.say('Você equipou a Capa de Couro (+2 DEF)!', () => {
              this.state.sub = 'pause';
              this.state.pauseTab = 'items';
            });
          }
        } else if (selected.id === 'relic') {
          this.audio.play('confirm');
          this.say(
            P.sq >= 3
              ? 'O Amuleto de Eldoria irradia paz sobre toda a vila.'
              : 'O Amuleto de Eldoria brilha suavemente. Leve-o para Lira ao sul!',
            () => {
              this.state.sub = 'pause';
              this.state.pauseTab = 'items';
            }
          );
        }
      }
    }
  }

  private visibleEntities() {
    return this.state.E[this.state.P.m].filter((e) => !e.gone);
  }

  private step(d: number): void {
    const P = this.state.P;
    P.f = d;
    const nx = P.x + DX[d];
    const ny = P.y + DY[d];
    const rows = MAPS[P.m].r;

    if (ny < 0 || ny >= rows.length || nx < 0 || nx >= 20) return;
    const tile = rows[ny][nx];
    if (
      !'.=fDCURrpES'.includes(tile) ||
      this.visibleEntities().some((e) => e.x === nx && e.y === ny)
    ) {
      return;
    }

    P.x = nx;
    P.y = ny;
    this.state.fr ^= 1;
    this.audio.play('step');

    if (tile === 'D') {
      P.y++;
      this.audio.play('door');
      if (nx === 4) {
        this.choose(
          'Pousada: dormir por 10 moedas?',
          ['Dormir', 'Sair'],
          (i) => {
            if (i === 0) {
              if (P.gold < 10) {
                this.audio.play('blocked');
                this.say('Moedas insuficientes.');
              } else {
                P.gold -= 10;
                P.hp = P.mhp;
                P.mp = P.mmp;
                saveGame(P, this.state.E);
                this.audio.play('heal');
                this.say('Você descansa. PV e PM restaurados!');
              }
            }
          }
        );
      } else {
        this.openShop();
      }
    } else if (tile === 'C') {
      P.m = 1;
      P.x = 9;
      P.y = 10;
      P.f = 3;
      this.audio.play('door');
      this.say('Você entra na Caverna dos Slimes...');
    } else if (tile === 'S') {
      if (!P.secretFound) {
        P.secretFound = 1;
        saveGame(P, this.state.E);
        this.audio.play('chest');
        this.say('Você descobriu uma passagem secreta na parede rachada!');
      }
    } else if (tile === 'U') {
      P.m = 0;
      P.x = 17;
      P.y = 4;
      P.f = 0;
      this.audio.play('door');
    } else if (tile === 'R') {
      P.m = 2;
      P.x = 9;
      P.y = 10;
      P.f = 3;
      this.audio.play('door');
      this.say('Você entra nas Ruínas Antigas...');
    } else if (tile === 'E') {
      P.m = 0;
      P.x = 16;
      P.y = 10;
      P.f = 1;
      this.audio.play('door');
    } else if ('.fr'.includes(tile) && MAPS[P.m].enc(P.y)) {
      const encDenom = P.m === 2 ? 11 : 13;
      if (randInt(1, encDenom) === 1) {
        const q =
          P.m === 2
            ? randInt(0, 1)
              ? 'k'
              : 'f'
            : P.m === 1
              ? randInt(0, 1)
                ? 'b'
                : 'o'
              : randInt(1, 10) <= 7 || P.lv < 2
                ? 's'
                : 'o';
        this.startBattle(FOES[q]);
      }
    }
  }

  private openShop(): void {
    const P = this.state.P;
    this.choose(
      `Loja: Poção custa 30 moedas. Você tem ${P.gold}.`,
      ['Comprar Poção', 'Sair'],
      (i) => {
        if (i === 0) {
          if (P.gold < 30) {
            this.audio.play('blocked');
            this.say('Moedas insuficientes.', () => this.openShop());
          } else {
            P.gold -= 30;
            P.pots++;
            saveGame(P, this.state.E);
            this.audio.play('coin');
            this.say('Você comprou uma Poção!', () => this.openShop());
          }
        }
      }
    );
  }

  private interact(): void {
    const P = this.state.P;
    const e = this.visibleEntities().find(
      (ent) => ent.x === P.x + DX[P.f] && ent.y === P.y + DY[P.f]
    );
    if (!e) return;

    if (e.k === 'n' && e.s) {
      e.f = [3, 2, 1, 0][P.f];
      const wasQuestDone = P.q === 2;
      const wasSideQuestBefore = P.sq;
      const lines = e.s();
      this.audio.play('confirm');

      if (wasQuestDone && e.x === 8 && e.y === 5) {
        this.say(lines, () => {
          this.state.P.q = 3;
          saveGame(this.state.P, this.state.E);
          this.audio.play('ending');
          this.state.sc = 'end';
          this.state.sub = 'free';
          this.state.vfx = [];
          this.emitSnapshot();
        });
      } else {
        if (P.q === 1 && e.x === 8 && e.y === 5 && lines.length === 2) {
          this.audio.play('chest');
        } else if (e.x === 9 && e.y === 10) {
          if (wasSideQuestBefore === 0 && P.sq === 1) {
            this.audio.play('chest');
          } else if (wasSideQuestBefore === 2 && P.sq === 3) {
            saveGame(P, this.state.E);
            this.audio.play('levelUp');
          }
        }
        this.say(lines);
      }
    } else if (e.k === 'h') {
      P.hp = P.mhp;
      P.mp = P.mmp;
      saveGame(P, this.state.E);
      this.audio.play('heal');
      spawnVfx(this.state, { type: 'heal', duration: 540, x: 160, y: 112 });
      this.say('O Cristal de Cura brilha! Seu PV e PM foram totalmente restaurados.');
    } else if (e.k === 'c') {
      if (e.open) {
        this.audio.play('blocked');
        this.say('O baú está vazio.');
      } else {
        e.open = 1;
        this.audio.play('chest');
        if (e.reward === 'sword') {
          P.sword = 1;
          if (P.eqWeapon !== 'ancient') {
            P.eqWeapon = 'ancient';
            P.atk += 3;
          }
          saveGame(P, this.state.E);
          this.say([
            'Você achou a Espada Antiga!',
            'Equipada automaticamente! Seu ataque aumentou em +3!',
          ]);
        } else if (e.reward === 'ruinsGold') {
          P.pots += 2;
          P.gold += 35;
          saveGame(P, this.state.E);
          this.say('Você achou 2 Poções e 35 moedas!');
        } else {
          P.pots += 2;
          P.gold += 20;
          P.cape = 1;
          P.eqCape = 'leather';
          saveGame(P, this.state.E);
          this.say([
            'Você achou 2 Poções, 20 moedas e a Capa de Couro!',
            'Capa equipada! Ela reduz o dano físico (+2 DEF)!',
          ]);
        }
      }
    } else {
      const targetFoe = e.foe ?? 'K';
      this.audio.play('boss');
      const intro =
        targetFoe === 'G'
          ? ['As pedras despertam... Guardião de Pedra bloqueia a Relíquia!']
          : ['Grrrr... Quem ousa invadir meu reino?!'];
      this.say(intro, () => this.startBattle(FOES[targetFoe]));
    }
  }

  private startBattle(foe: FoeTemplate): void {
    this.state.en = { ...foe };
    this.state.enDisplayHp = foe.hp;
    this.state.foeDissolveStart = -999;
    this.state.foeLungeStart = -999;
    this.state.sc = 'battle';
    this.state.cur = 0;
    this.audio.play(foe.boss ? 'boss' : 'encounter');
    spawnVfx(this.state, { type: 'transition', duration: 360 });
    this.say(`${foe.n} apareceu!`, () => {
      this.state.sub = 'menu';
      this.emitSnapshot();
    });
  }

  private battleAction(index: number): void {
    const en = this.state.en;
    const P = this.state.P;
    if (!en) return;

    this.state.sub = 'anim';

    if (index === 0) {
      const dmg = P.atk + randInt(0, 3);
      en.hp -= dmg;
      this.state.hitAt = this.state.t;
      this.audio.play('slash');
      triggerShake(this.state, 200, 4);
      spawnVfx(this.state, { type: 'slash', duration: 280, x: 160, y: 88 });
      spawnVfx(this.state, {
        type: 'floatText',
        duration: 780,
        x: 160,
        y: 66,
        text: `-${dmg}`,
        color: '#ffe066',
      });
      this.say(`Você ataca! ${dmg} de dano em ${en.n}.`, () =>
        this.afterPlayerTurn()
      );
    } else if (index === 1) {
      if (P.mp < 3) {
        this.audio.play('blocked');
        this.say('PM insuficiente!', () => {
          this.state.sub = 'menu';
        });
        return;
      }
      P.mp -= 3;
      const baseDmg = 10 + P.lv * 2 + randInt(0, 3);
      const isWeak = en.k === 'G';
      const dmg = isWeak ? Math.round(baseDmg * 1.45) : baseDmg;
      en.hp -= dmg;
      this.state.hitAt = this.state.t;
      this.audio.play('fire');
      triggerShake(this.state, isWeak ? 380 : 320, isWeak ? 7 : 6);
      spawnVfx(this.state, { type: 'fire', duration: 480, x: 160, y: 92 });
      spawnVfx(this.state, {
        type: 'floatText',
        duration: 860,
        x: 160,
        y: 58,
        text: isWeak ? `-${dmg}!` : `-${dmg}`,
        color: isWeak ? '#fff266' : '#ff9d2e',
      });
      this.say(
        isWeak
          ? `Fogo atinge a fraqueza! ${dmg} de dano!`
          : `Você lança Fogo! ${dmg} de dano.`,
        () => this.afterPlayerTurn()
      );
    } else if (index === 2) {
      if (P.pots <= 0) {
        this.audio.play('blocked');
        this.say('Você não tem Poções!', () => {
          this.state.sub = 'menu';
        });
        return;
      }
      P.pots--;
      const healed = Math.min(25, P.mhp - P.hp);
      P.hp += healed;
      this.audio.play('heal');
      spawnVfx(this.state, { type: 'heal', duration: 540, x: 260, y: 196 });
      spawnVfx(this.state, {
        type: 'floatText',
        duration: 800,
        x: 260,
        y: 166,
        text: `+${healed}`,
        color: '#5ef2a8',
      });
      this.say('Você usa uma Poção e recupera 25 PV.', () => this.foeTurn());
    } else {
      if (en.boss) {
        this.audio.play('blocked');
        this.say(`Não há como fugir de ${en.n}!`, () => this.foeTurn());
        return;
      }
      if (Math.random() < 0.6) {
        this.audio.play('flee');
        this.say('Você fugiu!', () => {
          this.state.sc = 'map';
          this.state.en = null;
          saveGame(P, this.state.E);
          this.emitSnapshot();
        });
      } else {
        this.audio.play('blocked');
        this.say('Não conseguiu fugir!', () => this.foeTurn());
      }
    }
  }

  private afterPlayerTurn(): void {
    if (!this.state.en) return;
    if (this.state.en.hp <= 0) {
      this.victory();
    } else {
      this.foeTurn();
    }
  }

  private foeTurn(): void {
    const en = this.state.en;
    const P = this.state.P;
    if (!en) return;

    const def = getPlayerDef(P);
    const dmg = Math.max(1, en.atk + randInt(-1, 2) - def);
    P.hp = Math.max(0, P.hp - dmg);
    this.state.foeLungeStart = this.state.t;
    this.state.playerFlashAt = this.state.t;
    this.audio.play('hitPlayer');
    triggerShake(this.state, 240, 5);
    spawnVfx(this.state, {
      type: 'floatText',
      duration: 780,
      x: 260,
      y: 164,
      text: `-${dmg}`,
      color: '#ff6b6b',
    });
    this.say(`${en.n} ataca! ${dmg} de dano.`, () => {
      if (P.hp <= 0) {
        this.defeat();
      } else {
        this.state.sub = 'menu';
      }
    });
  }

  private victory(): void {
    const en = this.state.en;
    const P = this.state.P;
    if (!en) return;

    this.state.foeDissolveStart = this.state.t;
    const lines = [
      `${en.n} foi derrotado!`,
      `Ganhou ${en.xp} XP e ${en.g} moedas.`,
    ];
    P.xp += en.xp;
    P.gold += en.g;
    P.wins += 1;

    let leveledUp = false;
    while (P.xp >= getXpForNextLevel(P.lv)) {
      P.xp -= getXpForNextLevel(P.lv);
      P.lv++;
      P.mhp += 8;
      P.mmp += 3;
      P.atk += 2;
      P.hp = P.mhp;
      P.mp = P.mmp;
      leveledUp = true;
      lines.push(`Subiu para o nível ${P.lv}! PV e PM restaurados.`);
    }

    this.audio.play(leveledUp ? 'levelUp' : 'victory');

    this.say(lines, () => {
      this.state.sc = 'map';
      this.state.en = null;
      this.state.foeDissolveStart = -999;
      saveGame(P, this.state.E);
      if (en.boss) {
        if (en.k === 'G') {
          const bossEnt = this.state.E[2].find((b) => b.boss);
          if (bossEnt) bossEnt.gone = 1;
          P.relic = 1;
          if (P.sq < 2) P.sq = 2;
          saveGame(P, this.state.E);
          this.audio.play('chest');
          this.say([
            'O Guardião se desfaz em runas de luz!',
            'Você obteve o Amuleto de Eldoria! Leve-o para Lira ao sul da vila.',
          ]);
        } else {
          const bossEnt = this.state.E[1].find((b) => b.boss);
          if (bossEnt) bossEnt.gone = 1;
          P.q = 2;
          saveGame(P, this.state.E);
          this.audio.play('ending');
          this.say([
            'O Rei Slime se desfez em gosma...',
            'A paz voltou a Eldoria! Volte à vila e fale com o ancião.',
          ]);
        }
      }
      this.emitSnapshot();
    });
  }

  private defeat(): void {
    const P = this.state.P;
    this.audio.play('defeat');
    this.say(
      ['Você desmaiou...', 'Alguém o levou de volta à vila.'],
      () => {
        this.state.sc = 'map';
        this.state.en = null;
        P.m = 0;
        P.x = 4;
        P.y = 5;
        P.f = 0;
        P.hp = P.mhp;
        P.mp = P.mmp;
        P.gold >>= 1;
        saveGame(P, this.state.E);
        this.emitSnapshot();
      }
    );
  }
}
