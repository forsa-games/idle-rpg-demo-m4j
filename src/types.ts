// =====================================================================
//  types.ts — arquitetura de dados do protótipo (sem lógica)
//  data/ → definições estáticas | engine/ → simulação pura
//  state/ → ponte Zustand        | renderer/ + ui/ → apresentação
// =====================================================================

// ---------- Raridades ----------
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine'] as const;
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

// ---------- Treino com ouro (7 trilhas, ver data/attributes.ts) ----------
export const ATTRIBUTES = ['atk', 'hp', 'def', 'critDmg', 'atkSpeed', 'gold', 'xp'] as const;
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
/**
 * Ação do mercado anotada no save até o servidor responder. Guarda o que já saiu do jogador
 * (devolvido se a ação for recusada).
 */
export interface MarketOp {
  id: string;                        // uuid; o servidor usa para não repetir a ação
  fn: 'market_list' | 'market_buy' | 'market_order' | 'market_fill' | 'market_claim';
  args: Record<string, unknown>;
  gold?: number;
  item?: Item;
  mats?: { rarity: Rarity; n: number };
}
export interface StatRoll { tier: number; min: number; max: number }

// ---------- Classes & Ascensão ----------
export type BaseClassId = 'swordsman' | 'mage' | 'archer';
export type AscendedClassId =
  | 'knight' | 'archmage' | 'hunter'          // Nv 8
  | 'paladin' | 'arcanist' | 'sharpshooter'   // Nv 50
  | 'sovereign' | 'etherlord' | 'shadow'      // Nv 100
  | 'warlord' | 'primordial' | 'reaper'       // Nv 150
  | 'wargod' | 'cosmic' | 'eclipse';          // Nv 250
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
  tier: 0 | 1 | 2 | 3 | 4 | 5;       // 0 = base, 1 = Nv 8, 2 = Nv 50, 3 = Nv 100, 4 = Nv 150, 5 = Nv 250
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

// ---------- Fases (sem checkpoints: toda run começa no início da fase) ----------
export type StartPoint = 0;

// ---------- Cenários (biomas) — um fixo por ato, em ordem (data/biomes.ts biomeForAct) ----------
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

/** Uma FASE da jornada (o nome ActDef ficou por compatibilidade). id = fase global 1..400. */
export interface ActDef {
  id: number;
  diff: number;          // 0 Fácil · 1 Médio · 2 Difícil · 3 Tormento
  actNo: number;         // 1..10 (define o cenário)
  stage: number;         // 1..10 (10 = só o chefe do ato)
  isActBoss: boolean;
  /** posição na escala contínua de dificuldade (antigos Atos 1..17) */
  pos: number;
  /** faixa (0..100) da lista de monstros do cenário usada nesta fase */
  poolFrom: number; poolTo: number;
  name: string;
  short: string;         // "III-4"
  townName: string;      // ponto de partida (0%)
  length: number;        // unidades de mundo de 0% a 100%
  bossName: string;
  levelRange: [number, number];      // nível dos monstros de 0% a 100%
  power: { hp: number; atk: number }; // multiplicador extra de dificuldade do ato (monstros)
  /** escala do chefe pelo número do ato (reward = ouro; xpReward = experiência) */
  bossPower: { hp: number; atk: number; def: number; reward: number; xpReward: number };
  /** chefe "de referência" daquele ponto (sem os fatores de chefe da fase/do ato): base de bosses diários, preços e promoções */
  refBoss: { hp: number; atk: number; def: number };
  goldMult: number;       // ouro por abate nesta fase (pace.ts)
  xpMult: number;         // XP por abate nesta fase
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
  actId: number;                         // fase global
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
  autoEquipAlways?: boolean;   // auto-equipar na hora qualquer item melhor (drop, craft, upgrade)
  /** Ponto de retorno: para onde voltar ao morrer/terminar o mapa (pago; sem ouro = Ato I início) */
  idle: IdleSettings;      // o que fazer sozinho ao vencer o chefe / morrer
  /** VIP: raridades que são quebradas automaticamente ao cair (viram material) */
  autoSalvage: Rarity[];
  autoSalvageKeepUpgrades: boolean; // não quebra itens melhores que os equipados
  /** Estilo da arte: pixel art (PNGs do PixelLab, padrão) ou o desenho antigo por código. */
  pixelArt?: boolean;
}

/** Modo único ('fast'). O antigo 'normal' foi removido (saves migram). */
export type GameMode = 'fast';

/**
 * Progresso offline: o tempo fora (até OFFLINE_CAP_SECS) rende OFFLINE_RATE do ouro e da XP
 * do ritmo medido na última hora de jogo. Sem itens, pets, avanço de ato ou chefes.
 */
export interface OfflineState {
  stamina: number;   // obsoleto (sistema antigo de stamina); mantido só por compatibilidade de save
  lastSeen: number;  // Date.now() da última vez que o jogo estava aberto
  rate: { secs: number; gold: number; xp: number; kills: number; drops: number }; // ganhos recentes por tempo de jogo
}
export interface OfflineReport {
  away: number;      // segundos fora
  used: number;      // segundos fora que renderam (≤ 12 h)
  staminaLeft: number; // obsoleto (sempre 0)
  gold: number;
  xp: number;
  levels: number;
  kills: number;
  items: Partial<Record<Rarity, number>>;
  salvaged: number;  // itens que viraram material (mochila cheia / auto-quebrar)
}

/** Tipos de arena cronometrada. */
export type ArenaKind = 'promo' | 'dailyGold' | 'dailyXp' | 'world' | 'tower';
export interface ArenaState {
  kind: ArenaKind;
  /** segundos restantes */
  left: number;
  /** promoção: rank em disputa */
  rank?: number;
  /** Torre: andar em disputa e onda atual (1 = primeira) */
  floor?: number;
  wave?: number;
  /** barra atual (1 = primeira; vida infinita) */
  bar: number;
  /** dano total causado na tentativa */
  damage: number;
}

export interface WorldBossState {
  /** semana (data do reset) a que estes números pertencem */
  week: string;
  /** dia das tentativas de hoje */
  day: string;
  usedToday: number;
  /** soma da semana */
  damage: number;
  bars: number;
  /** melhor tentativa da semana (barras) */
  bestBars: number;
  attempts: number;
  /** quantos marcos (WB_MILESTONES) já foram pagos nesta semana */
  milestones: number;
  /** recompensa de classificação da semana anterior, aguardando resgate */
  pending: { week: string; rank: number; total: number; tier: 'top1' | 'top10' | 'top50' | 'part' } | null;
}

export interface GuildMembership {
  id: string;
  name: string;
  tag: string;
  icon: string;
  color: string;
  level: number;
  role: 'leader' | 'officer' | 'member';
  /** dia do último check-in e doações de hoje */
  day: string;
  checkedIn: boolean;
  donatedGold: number;
  donatedMats: number;
}

export interface PlayerSaveState {
  version: number;
  updatedAt: number;
  mode?: GameMode;
  classId: ClassId;
  level: number;
  xp: number;
  gold: number;
  materials: Materials;
  inventory: Item[];
  equipment: Equipment;
  attributes: Attributes;  // níveis de treino em cada trilha
  /** progresso por FASE (chave = fase global 1..400) */
  acts: Record<number, ActProgress>;
  /** fase global atual (1..400) */
  currentAct: number;
  /** run em andamento (para continuar após recarregar a página) */
  run: { startPct: StartPoint; x: number; hp: number; biome?: BiomeId } | null;
  /** cenário da última run (informativo; o cenário vem do número do ato) */
  lastBiome: BiomeId | null;
  /** antigo: árvore de talentos (só em saves antigos, apagado na migração v17) */
  talents?: Record<string, number>;
  /** perks: ranks aprendidos (sem teto) e os 4 slots de combate. Passivas valem sem slot. */
  perks: { ranks: Record<string, number>; slots: (string | null)[] };
  /** identidade para rankings e guildas (modo Rápido) */
  profile: { id: string; nickname: string };
  /** bosses diários: dia (Brasília), tentativas usadas e melhor avanço (barras) do dia e de sempre */
  daily: { day: string; used: { gold: number; xp: number }; best: { gold: number; xp: number }; bestEver: { gold: number; xp: number } };
  /** World Boss da semana */
  worldBoss: WorldBossState;
  /** sua guilda (cópia local do serviço: nível e cargo valem para os bônus mesmo offline) */
  guild: GuildMembership | null;
  /** Torre Infinita: maior andar vencido e se segue subindo sozinho depois de vencer */
  tower: { best: number; auto: boolean };
  /** promoção (rank) atual: 0 = nenhuma (ver data/promotions.ts) */
  promotionRank: number;
  /** Determinação: acúmulos ganhos ao cair sem avançar (zera ao liberar checkpoint/concluir ato). */
  grit?: number;
  /** pets: estrela de cada pet obtido e os 3 slots */
  pets: { owned: Record<string, { star: number }>; slots: (string | null)[] };
  settings: Settings;
  /** skin escolhida por classe base (vale também para a ascensão) */
  skins: Partial<Record<BaseClassId, string>>;
  wings: string | null;   // cosmético global
  aura: string | null;    // cosmético global
  debugAllSkins: boolean;
  stats: { kills: number; deaths: number; itemsLooted: number };
  offline: OfflineState;
  /** segundos reais com o jogo aberto (inclui aba em segundo plano); saves antigos começam sem */
  playSecs?: number;
  /** mercado: ações esperando resposta do servidor */
  market?: { ops: MarketOp[] };
  /** Loja: cópia do que a conta possui (quem manda é o servidor; ver state/shopStore.ts) */
  shop?: { owned: Record<string, number>; vipUntil: number | null; renamedAt: number | null; /** o VIP ligado agora é o comprado */ vipPaid?: boolean };
  /** login diário: id da coleta esperando resposta do servidor */
  loginOp?: string;
  /** o mesmo, para o calendário de boas-vindas */
  welcomeOp?: string;
  /** visual de cada pet (id do pet → id do visual comprado) */
  petSkins?: Record<string, string>;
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

export interface Buff { stat: StatKey; pct: number; until: number; /** origem (ex.: 'frenzy') — um buff por origem */ src?: string }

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
  secondChanceUsed?: number; // perk Segunda Chance: vezes usada nesta run
  /** invulnerável até (Segunda Chance) */
  invulnUntil?: number;
  /** Frenesi: acertos seguidos no mesmo alvo */
  hitStreak?: { id: number; n: number };
  /** recarga das habilidades dos pets (por slot) */
  petCds: number[];
  /** arena cronometrada em andamento (promoção, boss diário, World Boss ou Torre) */
  arena?: ArenaState;
  biome: BiomeId;          // cenário desta run (fixo do ato)
  fx: FxEvent[];
  /** fração do passo fixo já acumulada (0..1) — o renderer interpola com ela */
  alpha: number;
}

/** Snapshot imutável que a UI React consome (~10x/s). */
/** Idle: ao vencer o chefe avança ou farma o ato; ao morrer volta ao checkpoint ou ao início do ato. */
export interface IdleSettings {
  onBoss: 'advance' | 'farm';
  /** ao cair: repetir a fase ou voltar uma fase */
  onDeath: 'retry' | 'back';
}
export type EndReason = 'dead' | 'boss';
/** Próxima parada calculada pela rota (mostrada na tela de Viajar). */
export interface AutoTarget {
  actId: number;
  start: StartPoint;
  cost: number;
  kind: 'next' | 'farm' | 'retry' | 'back';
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
  /** Poder (CP) do personagem */
  power: number;
  /** arena cronometrada em andamento */
  arena: ArenaState | null;
}
