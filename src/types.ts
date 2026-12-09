// =====================================================================
//  types.ts — arquitetura de dados do protótipo (sem lógica)
//  data/ → definições estáticas | engine/ → simulação pura
//  state/ → ponte Zustand        | renderer/ + ui/ → apresentação
// =====================================================================

// ---------- Raridades ----------
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];
export type Materials = Record<Rarity, number>;

// ---------- 11 slots de equipamento ----------
export const EQUIP_SLOTS = [
  'mainHand', 'offHand', 'helmet', 'shoulders', 'armor',
  'gloves', 'pants', 'boots', 'amulet', 'ring1', 'ring2',
] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];
/** Tipo do item. Anéis usam um único tipo e cabem em ring1 OU ring2. */
export type ItemType = Exclude<EquipSlot, 'ring1' | 'ring2'> | 'ring';
export type Equipment = Record<EquipSlot, Item | null>;

// ---------- Atributos ----------
export type StatKey =
  | 'maxHp' | 'atk' | 'matk' | 'def' | 'hpRegen'
  | 'atkSpeed' | 'critChance' | 'critMult' | 'moveSpeed';
export type Stats = Record<StatKey, number>;
export type StatBlock = Partial<Stats>;

// ---------- Atributos (pontos distribuídos pelo jogador) ----------
/** 3 atributos universais: Principal (Força/Inteligência/Destreza conforme a classe), Agilidade e Vitalidade. */
export const ATTRIBUTES = ['main', 'agi', 'vit'] as const;
export type AttrKey = (typeof ATTRIBUTES)[number];
export type Attributes = Record<AttrKey, number>;

// ---------- Itens ----------
export interface Item {
  id: string;
  baseId: string;
  name: string;
  type: ItemType;
  rarity: Rarity;      // fixa para sempre (sem fusão / sem subir raridade)
  itemLevel: number;   // escala com o progresso do ato em que caiu
  upgrade: number;     // +N (Upgrade: Gold + Material da mesma raridade)
  stats: StatBlock;    // stats base, sem o bônus de upgrade
  /** Tier e faixa (min–max) de cada status rolado. Itens antigos não têm. */
  rolls?: Partial<Record<StatKey, StatRoll>>;
}
export interface StatRoll { tier: number; min: number; max: number }

// ---------- Classes & Ascensão ----------
export type BaseClassId = 'swordsman' | 'mage' | 'archer';
export type AscendedClassId =
  | 'knight' | 'archmage' | 'hunter'          // Nv 8
  | 'paladin' | 'arcanist' | 'sharpshooter'   // Nv 50
  | 'sovereign' | 'etherlord' | 'shadow';     // Nv 100
export type ClassId = BaseClassId | AscendedClassId;
export type DamageType = 'physical' | 'magic';

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  kind: 'strike' | 'aoe' | 'buff';   // auto-cast no idle
  damageType: DamageType;
  multiplier: number;                // x ATK ou x MATK
  cooldown: number;                  // segundos
  radius?: number;                   // só para 'aoe'
  guaranteedCrit?: boolean;
  buff?: { stat: StatKey; pct: number; duration: number };
  color: string;
}

export interface PassiveDef {
  id: string;
  name: string;
  description: string;
  bonusPct: StatBlock;  // 0.15 = +15% no atributo final
}

export interface ClassDef {
  id: ClassId;
  base: BaseClassId;
  tier: 0 | 1 | 2 | 3;               // 0 = base, 1 = Nv 8, 2 = Nv 50, 3 = Nv 100
  name: string;
  role: string;
  ascendsTo?: AscendedClassId;
  ascendLevel?: number;
  damageType: DamageType;            // ataque básico
  mainAttr: 'str' | 'int' | 'dex';   // nome/ícone do atributo Principal desta classe
  attackRange: number;               // unidades de mundo
  ranged: boolean;
  baseStats: Stats;
  growth: StatBlock;                 // ganho por nível
  skills: [SkillDef, SkillDef];      // 2 ativas
  passive: PassiveDef;               // 1 passiva
  statWeights: StatBlock;            // usado no auto-equipar
  color: string;                     // placeholder visual
}

// ---------- Ato, Checkpoints ----------
export const CHECKPOINTS = [20, 40, 60, 80] as const;
export type CheckpointPct = (typeof CHECKPOINTS)[number];
export type StartPoint = 0 | CheckpointPct;

// ---------- Cenários (biomas) — sorteados a cada run, sem ordem fixa ----------
export const BIOMES_IDS = ['floresta', 'neve', 'deserto', 'pantano', 'esgoto', 'submundo', 'inferno', 'cidade', 'templo', 'ceu'] as const;
export type BiomeId = (typeof BIOMES_IDS)[number];
export type GroundKind = 'grass' | 'snow' | 'sand' | 'stone' | 'lava' | 'ash' | 'cloud';

export interface ActTheme {
  ground: GroundKind;
  path: 'dirt' | 'cobble';
  town: 'village' | 'camp';
  light: { ambient: string; sun: string; intensity: number };
  treeline: string;
  tints: [string, string, string, string, string]; // chão por faixa de 20%
  arenaTint: string;
  pathTint: string;
  trees: [string[], string[], string[]];           // props de árvore: início (<40%), meio (<80%), fim
  smalls: string[];                                 // props pequenos
  sky: [string, string, string, string];            // gradiente do céu (topo → horizonte)
  fog: string;
  mountains: [string, string];
}

export interface ActDef {
  id: number;
  name: string;
  short: string;         // "Ato I"
  townName: string;      // ponto de partida (0%)
  length: number;        // unidades de mundo de 0% a 100%
  bossName: string;
  levelRange: [number, number];      // nível dos monstros de 0% a 100%
  power: { hp: number; atk: number }; // multiplicador extra de dificuldade do ato (monstros)
  bossPower: { hp: number; atk: number; def: number; reward: number }; // escala do chefe pelo número do ato
  goldMult: number;       // ouro dos monstros comuns/elites pelo número do ato
  biome: BiomeId;
  monsters: MonsterDef[];
  elites: MonsterDef[];   // monstros de elite do cenário
  boss: MonsterDef;
  drops: {
    early: Record<Rarity, number>;   // antes de lateFrom%
    late: Record<Rarity, number>;    // a partir de lateFrom%
    lateFrom: number;
    boss: Record<Rarity, number>;
  };
  theme: ActTheme;
}

export interface ActProgress {
  actId: number;
  checkpointsUnlocked: CheckpointPct[];  // grátis ao alcançar
  bestProgress: number;                  // 0..100
  cleared: boolean;                      // só true ao matar o Boss
  clears: number;
}

// ---------- Save (localStorage) ----------
export type ViewMode = '2d' | '2.5d';
export type GameSpeed = 1 | 5;

export interface Settings {
  viewMode: ViewMode;
  speed: GameSpeed;   // debug
  vip: boolean;       // teste: +20% XP e +20% Gold
  autoRun: boolean;            // idle: recomeça sozinho após morrer/vencer
  autoEquipOnRestart: boolean; // auto-equipar melhores itens a cada recomeço
  /** Ponto de retorno: para onde voltar ao morrer/terminar o mapa (pago; sem ouro = Ato I início) */
  idle: IdleSettings;      // o que fazer sozinho ao vencer o chefe / morrer
  /** VIP: raridades que são quebradas automaticamente ao cair (viram material) */
  autoSalvage: Rarity[];
  autoSalvageKeepUpgrades: boolean; // não quebra itens melhores que os equipados
}

/**
 * Progresso offline com "stamina": cada segundo com o jogo aberto vira 1 segundo de
 * stamina (máx. 12 h). Ao voltar, o tempo fora é pago com stamina e convertido em
 * ganhos usando o ritmo medido na última hora de jogo.
 */
export interface OfflineState {
  stamina: number;   // segundos guardados (≤ OFFLINE_STAMINA_CAP)
  lastSeen: number;  // Date.now() da última vez que o jogo estava aberto
  rate: { secs: number; gold: number; xp: number; kills: number; drops: number }; // ganhos recentes por tempo de jogo
}
export interface OfflineReport {
  away: number;      // segundos fora
  used: number;      // stamina gasta (segundos convertidos em ganhos)
  staminaLeft: number;
  gold: number;
  xp: number;
  levels: number;
  kills: number;
  items: Partial<Record<Rarity, number>>;
  salvaged: number;  // itens que viraram material (mochila cheia / auto-quebrar)
  noRate: boolean;   // ainda não há ritmo medido (jogou pouco)
}

export interface PlayerSaveState {
  version: number;
  updatedAt: number;
  classId: ClassId;
  level: number;
  xp: number;
  gold: number;
  materials: Materials;
  inventory: Item[];
  equipment: Equipment;
  attributes: Attributes;  // pontos gastos em cada atributo
  /** progresso por ato (chave = id do ato) */
  acts: Record<number, ActProgress>;
  currentAct: number;
  /** run em andamento (para continuar após recarregar a página) */
  run: { startPct: StartPoint; x: number; hp: number; biome?: BiomeId } | null;
  /** último cenário sorteado (o próximo nunca repete este) */
  lastBiome: BiomeId | null;
  /** talentos: id → rank */
  talents: Record<string, number>;
  offline: OfflineState;
  settings: Settings;
  /** skin escolhida por classe base (vale também para a ascensão) */
  skins: Partial<Record<BaseClassId, string>>;
  wings: string | null;   // cosmético global
  aura: string | null;    // cosmético global
  debugAllSkins: boolean;
  stats: { kills: number; deaths: number; itemsLooted: number };
}

// ---------- Monstros ----------
export type MonsterShape = 'slime' | 'goblin' | 'wolf' | 'orc' | 'skeleton' | 'bat' | 'golem' | 'boss' | 'lich'
  | 'scorpion' | 'rat' | 'ghost' | 'imp' | 'harpy';

export interface MonsterDef {
  id: string;
  name: string;
  shape: MonsterShape;
  color: string;
  height: number;
  hp: number; atk: number; def: number;
  atkSpeed: number;     // ataques/s
  speed: number;        // movimento
  xp: number; gold: number;
  minPct: number; maxPct: number;  // faixa do ato em que aparece
  spriteScale?: number;            // aumenta o sprite (ex.: golem chefe)
  fly?: number;                    // altura de voo (morcegos)
}

// ---------- Estado de runtime (engine, não salvo) ----------
export type RunStatus = 'running' | 'dead' | 'cleared' | 'choosing';

export interface Buff { stat: StatKey; pct: number; until: number }

export interface PlayerEntity {
  x: number; z: number;
  prevX: number; prevZ: number; // posição no passo anterior (interpolação visual)
  hp: number; maxHp: number;
  moving: boolean;
  attackCd: number;
  skillCds: [number, number];
  buffs: Buff[];
  lastAttackAt: number;
  lastHitAt: number;
}

export interface MonsterEntity {
  id: number;
  def: MonsterDef;
  level: number;
  x: number; z: number; laneZ: number;
  prevX: number; prevZ: number;
  hp: number; maxHp: number;
  atk: number; armor: number;
  attackCd: number;
  specialCd: number;      // boss
  chargeCd?: number;      // boss: recarga da Investida
  engageDist: number;     // distância que mantém do player
  isBoss: boolean;
  isElite?: boolean;
  bornAt: number;         // p/ fúria do chefe
  lastAttackAt: number;
  lastHitAt: number;
}

export type FxKind = 'slash' | 'projectile' | 'aoe' | 'buff' | 'death' | 'text' | 'skill';

export interface FxEvent {
  id: number;
  kind: FxKind;
  t: number;         // tempo de simulação em que nasceu
  ttl: number;
  x: number; z: number; y?: number;
  toX?: number; toZ?: number;
  radius?: number;
  color: string;
  text?: string;
  size?: number;
  /** kind 'skill': qual habilidade (o renderer escolhe animação e texturas). x/z = origem, toX/toZ = alvo. */
  skillId?: string;
}

export interface LogEntry { id: number; text: string; color: string }

export interface RunState {
  status: RunStatus;
  startPct: StartPoint;
  time: number;
  player: PlayerEntity;
  monsters: MonsterEntity[];
  nextSpawnX: number;
  bossSpawned: boolean;
  secondChanceUsed?: boolean; // talento Segunda Chance (1x por run)
  biome: BiomeId;          // cenário fixo do ato desta run
  fx: FxEvent[];
  /** fração do passo fixo já acumulada (0..1) — o renderer interpola com ela */
  alpha: number;
}

/** Snapshot imutável que a UI React consome (~10x/s). */
/** Idle: ao vencer o chefe avança ou farma o ato; ao morrer volta ao checkpoint ou ao início do ato. */
export interface IdleSettings {
  onBoss: 'advance' | 'farm';
  onDeath: 'checkpoint' | 'actStart';
}
export type EndReason = 'dead' | 'boss';
/** Próxima parada calculada pela rota (mostrada na tela de Viajar). */
export interface AutoTarget {
  actId: number;
  start: StartPoint;
  cost: number;
  kind: 'next' | 'farm' | 'checkpoint' | 'actStart' | 'fallback';
}

export interface Snapshot {
  save: PlayerSaveState;
  status: RunStatus;
  hp: number;
  maxHp: number;
  progress: number;
  stats: Stats;
  skillCds: [number, number];
  xpToNext: number;
  boss: { name: string; hp: number; maxHp: number } | null;
  log: LogEntry[];
  biome: BiomeId;          // cenário da run atual
  /** segundos até recomeçar sozinho (modo correr sem parar) ou null */
  autoRestartIn: number | null;
  endReason: EndReason | null;
  autoTarget: AutoTarget | null;
}
