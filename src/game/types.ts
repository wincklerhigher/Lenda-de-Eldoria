export type ControlKey = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'menu';

export type Scene = 'title' | 'map' | 'battle' | 'end';

export type SubState = 'free' | 'msg' | 'choice' | 'menu' | 'pause' | 'anim';

export type PauseTab = 'root' | 'status' | 'items';

export type FoeKey = 's' | 'b' | 'o' | 'K' | 'k' | 'f' | 'G';

export interface PlayerState {
  m: number;
  x: number;
  y: number;
  f: number; // 0 down, 1 left, 2 right, 3 up
  hp: number;
  mhp: number;
  mp: number;
  mmp: number;
  atk: number;
  lv: number;
  xp: number;
  gold: number;
  pots: number;
  q: number; // 0 initial, 1 accepted quest, 2 boss defeated
  sq: number; // side quest: 0 initial, 1 accepted, 2 relic found, 3 rewarded
  sword: number; // 0 basic, 1 owns ancient sword (+3 atk)
  cape: number; // 0 none, 1 owns leather cape (+2 def)
  eqWeapon: 'simple' | 'ancient';
  eqCape: 'none' | 'leather';
  relic: number; // 0 none, 1 Amuleto de Eldoria
  secretFound: number; // 0 not found, 1 cracked wall discovered
  wins: number;
  playSeconds: number;
}

export interface InventoryEntry {
  id: 'potion' | 'simpleSword' | 'ancientSword' | 'leatherCape' | 'relic';
  label: string;
  desc: string;
  actionHint: string;
  equipped?: boolean;
  disabled?: boolean;
}

export interface FoeTemplate {
  n: string;
  hp: number;
  atk: number;
  xp: number;
  g: number;
  k: FoeKey;
  boss?: 1;
}

export interface EntityState {
  x: number;
  y: number;
  k: 'n' | 'c' | 'b' | 'h';
  c?: string;
  h?: string;
  f?: number;
  boss?: 1;
  foe?: FoeKey;
  reward?: 'cave' | 'sword' | 'ruinsGold';
  gone?: 1;
  open?: 1;
  s?: () => string[];
}

export interface MapDef {
  name: string;
  enc: (y: number) => boolean;
  r: string[];
}

export interface ChoiceState {
  p: string;
  o: string[];
  c: number;
  cb: (index: number) => void;
}

export interface ConsoleSnapshot {
  muted: boolean;
  scene: Scene;
  pauseOpen: boolean;
  canOpenMenu: boolean;
}

export type VfxType = 'slash' | 'fire' | 'heal' | 'floatText' | 'transition';

export interface VfxEffect {
  type: VfxType;
  start: number;
  duration: number;
  x?: number;
  y?: number;
  text?: string;
  color?: string;
}

export interface GameState {
  sc: Scene;
  sub: SubState;
  pauseTab: PauseTab;
  pauseCur: number;
  itemCur: number;
  msgs: string[];
  after: (() => void) | null;
  P: PlayerState;
  E: EntityState[][];
  en: FoeTemplate | null;
  enDisplayHp: number;
  ch: ChoiceState | null;
  cur: number;
  t: number;
  fr: number;
  nm: number;
  hitAt: number;
  playerFlashAt: number;
  shakeStart: number;
  shakeDuration: number;
  shakeAmp: number;
  foeDissolveStart: number;
  foeLungeStart: number;
  vfx: VfxEffect[];
  lastTickTs: number;
}
