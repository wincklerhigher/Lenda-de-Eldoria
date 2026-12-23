import type {
  EntityState,
  FoeKey,
  FoeTemplate,
  InventoryEntry,
  MapDef,
  PlayerState,
} from './types';

export const TILE_SIZE = 16;
export const CANVAS_W = 320;
export const CANVAS_H = 240;
export const RENDER_SCALE = 2;
export const FONT_SMALL = '700 8.5px "Plus Jakarta Sans", system-ui, sans-serif';
export const FONT_BOLD = '800 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
export const FONT_TITLE = '700 22px "Cinzel", Georgia, serif';

export const DX = [0, -1, 1, 0];
export const DY = [1, 0, 0, -1];

export const SAVE_KEY = 'eldoria-save';
export const MUTE_KEY = 'eldoria-muted';

export const randInt = (a: number, b: number): number =>
  a + Math.floor(Math.random() * (b - a + 1));

export const MAPS: MapDef[] = [
  {
    name: 'Vila de Eldoria',
    enc: () => false,
    r: [
      'TTTTTTTTTTTTTTTTTTTT',
      'T..................T',
      'T.^^^^.....^^^^....T',
      'T.####.....####..C.T',
      'T.##D#.....#D##....T',
      'T...=.......=......T',
      'T...=========......T',
      'T...........=......T',
      'T.~~~~......=.TT...T',
      'T.~~~~......=.TT...T',
      'T.~~~~......=====R.T',
      'T...........=......T',
      'T...........=......T',
      'TTTTTTTTTTTTTTTTTTTT',
    ],
  },
  {
    name: 'Caverna dos Slimes',
    enc: () => true,
    r: [
      'XXXXXXXXXXXXXXXXXXXX',
      'XffffXffffffXXfffffX',
      'XffffSffffffXXfffffX',
      'XXXXXXfffffffffffffX',
      'XfffffffffXXXXXXfffX',
      'XfffXXXXfffffffffffX',
      'XfffXXXXffXXXXXXfffX',
      'XffffffffffffXXXXXXX',
      'XXXXXXXXffXXXXXXXXXX',
      'XffffffffffffffffffX',
      'XffffXXXXffXXXXffffX',
      'XffffffffUfffffffffX',
      'XXXXXXXXXXXXXXXXXXXX',
    ],
  },
  {
    name: 'Ruínas Antigas',
    enc: () => true,
    r: [
      'WWWWWWWWWWWWWWWWWWWW',
      'WrrrrWrrpppprrWrrrrW',
      'WrrrrWrrpppprrWrrrrW',
      'WrrrrWrrrrrrrrWrrrrW',
      'WWrrWWWWWppWWWWWrrWW',
      'WrrrrrrrrpprrrrrrrrW',
      'WWWWWrrWWppWWrrWWWWW',
      'WrrrrrrWWppWWrrrrrrW',
      'WrrrrrrWWppWWrrrrrrW',
      'WrrrrrrWWppWWrrrrrrW',
      'WWWWWrrWWppWWrrWWWWW',
      'WrrrrrrrrEprrrrrrrrW',
      'WWWWWWWWWWWWWWWWWWWW',
    ],
  },
];

export const FOES: Record<FoeKey, FoeTemplate> = {
  s: { n: 'Slime', hp: 16, atk: 4, xp: 6, g: 4, k: 's' },
  b: { n: 'Morcego', hp: 14, atk: 6, xp: 8, g: 5, k: 'b' },
  o: { n: 'Goblin', hp: 26, atk: 7, xp: 13, g: 9, k: 'o' },
  K: { n: 'Rei Slime', hp: 80, atk: 11, xp: 60, g: 100, k: 'K', boss: 1 },
  k: { n: 'Esqueleto', hp: 34, atk: 9, xp: 18, g: 14, k: 'k' },
  f: { n: 'Fantasma', hp: 30, atk: 10, xp: 20, g: 16, k: 'f' },
  G: { n: 'Guardião', hp: 115, atk: 14, xp: 85, g: 140, k: 'G', boss: 1 },
};

export function createInitialPlayer(): PlayerState {
  return {
    m: 0,
    x: 12,
    y: 7,
    f: 3,
    hp: 30,
    mhp: 30,
    mp: 10,
    mmp: 10,
    atk: 6,
    lv: 1,
    xp: 0,
    gold: 20,
    pots: 1,
    q: 0,
    sq: 0,
    sword: 0,
    cape: 0,
    eqWeapon: 'simple',
    eqCape: 'none',
    relic: 0,
    secretFound: 0,
    wins: 0,
    playSeconds: 0,
  };
}

export function createEntities(getPlayer: () => PlayerState): EntityState[][] {
  return [
    [
      {
        x: 8,
        y: 5,
        k: 'n',
        c: '#7a3ab0',
        h: '#ddd',
        f: 0,
        s: () => {
          const P = getPlayer();
          if (P.q === 0) {
            P.q = 1;
            P.pots += 2;
            return [
              'Jovem herói! O Rei Slime tomou a caverna ao norte e assusta nossa vila.',
              'Derrote-o e Eldoria estará salva. Leve estas 2 Poções!',
            ];
          }
          if (P.q === 1) {
            return ['A caverna fica no canto nordeste da vila. Cuide-se, herói!'];
          }
          if (P.q === 2) {
            return ['Você salvou Eldoria! Os bardos cantarão seu nome para sempre!'];
          }
          if (P.sq < 3) {
            return [
              'A paz voltou a Eldoria! Ainda há mistérios nas Ruínas ao sudeste.',
            ];
          }
          return [
            'Todas as lendas de Eldoria foram cumpridas. Obrigado, herói!',
          ];
        },
      },
      {
        x: 16,
        y: 4,
        k: 'n',
        c: '#8a8f99',
        h: '#4a2a10',
        f: 1,
        s: () => [
          'Alto! A Caverna dos Slimes é perigosa. Descanse na pousada antes de entrar.',
          'Dica: Fogo gasta 3 PM, mas causa muito dano.',
        ],
      },
      {
        x: 4,
        y: 7,
        k: 'n',
        c: '#d05a8a',
        h: '#e0a030',
        f: 0,
        s: () => [
          'Dizem que há uma parede rachada na parte de cima da caverna.',
          'Ela esconde um tesouro antigo com poções e uma capa protetora!',
        ],
      },
      {
        x: 9,
        y: 10,
        k: 'n',
        c: '#2a8a7e',
        h: '#6e3f24',
        f: 2,
        s: () => {
          const P = getPlayer();
          if (P.sq === 0) {
            P.sq = 1;
            P.pots += 1;
            return [
              'Olá, viajante! Sou Lira, historiadora. As Ruínas Antigas se abriram ao sudeste.',
              'Traga o Amuleto do Guardião de Pedra e recompensarei você! Leve esta Poção.',
            ];
          }
          if (P.sq === 1) {
            return [
              'As Ruínas ficam a sudeste da vila, perto das árvores.',
              'Dica: o Guardião de Pedra é fraco contra magia de Fogo!',
            ];
          }
          if (P.sq === 2) {
            P.sq = 3;
            P.gold += 80;
            P.pots += 3;
            P.atk += 4;
            P.mhp += 15;
            P.hp = P.mhp;
            P.mp = P.mmp;
            return [
              'Você recuperou o Amuleto de Eldoria! Incrível!',
              'Tome 80 moedas e 3 Poções. A força ancestral eleva seu ATQ em +4 e PV Máx em +15!',
            ];
          }
          return [
            'Graças a você, o Amuleto protege nossa vila para sempre!',
          ];
        },
      },
    ],
    [
      { x: 2, y: 1, k: 'c', reward: 'cave' },
      { x: 16, y: 2, k: 'b', boss: 1, foe: 'K' },
    ],
    [
      { x: 2, y: 2, k: 'h' },
      { x: 17, y: 2, k: 'c', reward: 'sword' },
      { x: 16, y: 8, k: 'c', reward: 'ruinsGold' },
      { x: 9, y: 2, k: 'b', boss: 1, foe: 'G' },
    ],
  ];
}

export function formatPlayTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getQuestLabel(q: number): string {
  if (q === 0) return 'Fale com o ancião';
  if (q === 1) return 'Derrote o Rei Slime';
  if (q === 2) return 'Volte ao ancião';
  return 'Eldoria salva!';
}

export function getSideQuestLabel(sq: number): string {
  if (sq === 0) return 'Fale com Lira (sul)';
  if (sq === 1) return 'Explore as Ruínas';
  if (sq === 2) return 'Entregue o Amuleto';
  return 'Concluída!';
}

export function getPlayerDef(P: PlayerState): number {
  return P.eqCape === 'leather' ? 2 : 0;
}

export function getXpForNextLevel(lv: number): number {
  return lv * 22;
}

export function buildInventoryEntries(P: PlayerState): InventoryEntry[] {
  const entries: InventoryEntry[] = [
    {
      id: 'potion',
      label: `Poção x${P.pots}`,
      desc:
        P.pots > 0
          ? 'Recupera 25 PV na hora.'
          : 'Sem poções. Visite a loja [L].',
      actionHint: P.pots > 0 ? 'A: Usar' : '',
      disabled: P.pots <= 0,
    },
    {
      id: 'simpleSword',
      label: 'Espada Simples',
      desc:
        P.eqWeapon === 'simple'
          ? 'Equipada · Lâmina básica.'
          : 'Trocar para arma básica.',
      actionHint: P.eqWeapon === 'simple' ? '' : 'A: Equipar',
      equipped: P.eqWeapon === 'simple',
    },
  ];

  if (P.sword) {
    const equipped = P.eqWeapon === 'ancient';
    entries.push({
      id: 'ancientSword',
      label: 'Espada Antiga',
      desc: equipped ? 'Equipada · +3 ATQ.' : 'Aumenta o ataque em +3.',
      actionHint: equipped ? 'A: Desequipar' : 'A: Equipar',
      equipped,
    });
  }

  if (P.cape) {
    const equipped = P.eqCape === 'leather';
    entries.push({
      id: 'leatherCape',
      label: 'Capa de Couro',
      desc: equipped ? 'Equipada · +2 DEF.' : 'Reduz dano físico (+2 DEF).',
      actionHint: equipped ? 'A: Desequipar' : 'A: Equipar',
      equipped,
    });
  }

  if (P.relic) {
    entries.push({
      id: 'relic',
      label: 'Amuleto de Eldoria',
      desc:
        P.sq >= 3
          ? 'Relíquia que protege a vila.'
          : 'Entregue para Lira ao sul.',
      actionHint: 'A: Ver',
    });
  }

  return entries;
}

interface RawSave {
  P: Partial<PlayerState>;
  g?: Array<Array<{ gone?: 1; open?: 1 }>>;
}

export function saveGame(P: PlayerState, E: EntityState[][]): boolean {
  try {
    const payload: RawSave = {
      P,
      g: E.map((group) =>
        group.map((e) => ({
          ...(e.gone ? { gone: 1 as const } : {}),
          ...(e.open ? { open: 1 as const } : {}),
        }))
      ),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function hasSavedGame(): boolean {
  try {
    return Boolean(localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export function loadSavedGame(
  getPlayer: () => PlayerState
): { P: PlayerState; E: EntityState[][] } | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RawSave;
    if (!parsed || !parsed.P) return null;

    const base = createInitialPlayer();
    const sword = typeof parsed.P.sword === 'number' ? parsed.P.sword : 0;
    const cape = typeof parsed.P.cape === 'number' ? parsed.P.cape : 0;
    const eqWeapon =
      parsed.P.eqWeapon === 'ancient' && sword
        ? 'ancient'
        : parsed.P.eqWeapon === 'simple'
          ? 'simple'
          : sword
            ? 'ancient'
            : 'simple';
    const eqCape =
      parsed.P.eqCape === 'leather' && cape
        ? 'leather'
        : parsed.P.eqCape === 'none'
          ? 'none'
          : cape
            ? 'leather'
            : 'none';

    const P: PlayerState = {
      ...base,
      ...parsed.P,
      sq: typeof parsed.P.sq === 'number' ? parsed.P.sq : 0,
      sword,
      cape,
      eqWeapon,
      eqCape,
      relic: typeof parsed.P.relic === 'number' ? parsed.P.relic : 0,
      secretFound:
        typeof parsed.P.secretFound === 'number' ? parsed.P.secretFound : 0,
      wins: typeof parsed.P.wins === 'number' ? parsed.P.wins : 0,
      playSeconds:
        typeof parsed.P.playSeconds === 'number' ? parsed.P.playSeconds : 0,
    };

    const E = createEntities(getPlayer);
    if (Array.isArray(parsed.g)) {
      parsed.g.forEach((group, i) => {
        if (!Array.isArray(group) || !E[i]) return;
        group.forEach((flags, j) => {
          if (E[i][j] && flags) {
            if (flags.gone) E[i][j].gone = 1;
            if (flags.open) E[i][j].open = 1;
          }
        });
      });
    }

    return { P, E };
  } catch {
    return null;
  }
}

export function loadMutedPreference(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage failures
  }
}
