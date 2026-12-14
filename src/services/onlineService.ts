// =====================================================================
//  Serviço online (rankings, World Boss semanal, guildas) — só modo Rápido.
//  A UI e o store falam SÓ com esta interface. Hoje a implementação é a
//  local com bots simulados (mockOnlineService.ts); para ligar num backend
//  (Supabase, API própria…) basta escrever outra classe com a mesma
//  interface e trocar em `online` lá embaixo.
// =====================================================================
import type { BaseClassId, ClassId } from '../types';
import type { GuildRole } from '../data/guilds';
import { MockOnlineService } from './mockOnlineService';

/** O que o jogador publica sobre si (sempre do save do modo Rápido). */
export interface OnlinePlayer {
  id: string;
  nickname: string;
  classId: ClassId;
  base: BaseClassId;
  level: number;
  /** Poder (computeCombatPower) */
  power: number;
  /** maior ato liberado */
  maxAct: number;
  /** World Boss: semana atual, dano e barras somados */
  wbWeek: string;
  wbDamage: number;
  wbBars: number;
  /** bosses diários: dia e melhor avanço (barras, com fração) */
  day: string;
  dailyGold: number;
  dailyXp: number;
}

export type RankingCategory = 'power' | 'level' | 'act' | 'worldBoss' | 'dailyGold' | 'dailyXp';
export interface RankingFilter {
  category: RankingCategory;
  /** linha de classe (inclui ascensões) ou 'all' */
  base: BaseClassId | 'all';
  /** classe específica (opcional; tem prioridade sobre base) */
  classId?: ClassId;
}
export interface RankingEntry {
  rank: number;
  id: string;
  nickname: string;
  classId: ClassId;
  level: number;
  guildTag: string | null;
  guildColor: string | null;
  score: number;
  /** pontuação secundária (ex.: barras no World Boss) */
  extra?: number;
  isPlayer: boolean;
}
export interface RankingPage { top: RankingEntry[]; me: RankingEntry | null; total: number }

export interface GuildMemberInfo {
  id: string;
  nickname: string;
  classId: ClassId;
  level: number;
  power: number;
  role: GuildRole;
  /** contribuição (XP de guilda) desta semana */
  contribution: number;
  isPlayer: boolean;
}
export interface GuildSummary {
  id: string;
  name: string;
  tag: string;
  icon: string;
  color: string;
  desc: string;
  level: number;
  members: number;
  maxMembers: number;
  minLevel: number;
  minPower: number;
  /** precisa de aprovação para entrar */
  approval: boolean;
  totalPower: number;
}
export interface GuildDetail extends GuildSummary {
  xp: number;
  xpToNext: number;
  memberList: GuildMemberInfo[];
  /** pedidos de entrada (só para líder/oficial) */
  requests: GuildMemberInfo[];
  /** soma do dano da guilda no World Boss desta semana */
  wbDamage: number;
}
export interface CreateGuildInput { name: string; tag: string; icon: string; color: string; desc: string; minLevel: number; minPower: number; approval: boolean }
export type GuildRankingCategory = 'level' | 'power' | 'worldBoss';
export interface GuildRankEntry { rank: number; guild: GuildSummary; score: number; isMine: boolean }
export type JoinResult = { status: 'joined'; guild: GuildDetail } | { status: 'requested' } | { status: 'refused'; reason: string };
export type ContributionKind = 'checkin' | 'gold' | 'mats' | 'activity';

export interface OnlineService {
  readonly kind: 'mock' | 'remote';
  /** Publica/atualiza o jogador (chamado periodicamente pelo store). */
  syncPlayer(p: OnlinePlayer): Promise<void>;
  getRanking(filter: RankingFilter, limit?: number): Promise<RankingPage>;
  /** Fecha a semana `week` do World Boss e devolve a sua posição. */
  closeWorldBossWeek(week: string, playerDamage: number): Promise<{ rank: number; total: number }>;

  myGuild(): Promise<GuildDetail | null>;
  listGuilds(query?: string): Promise<GuildSummary[]>;
  getGuild(id: string): Promise<GuildDetail | null>;
  createGuild(input: CreateGuildInput): Promise<GuildDetail>;
  joinGuild(id: string): Promise<JoinResult>;
  /** pedido pendente do jogador (se houver) */
  pendingRequest(): Promise<string | null>;
  leaveGuild(): Promise<void>;
  setRole(memberId: string, role: GuildRole): Promise<GuildDetail | null>;
  kick(memberId: string): Promise<GuildDetail | null>;
  answerRequest(memberId: string, accept: boolean): Promise<GuildDetail | null>;
  contribute(kind: ContributionKind, xp: number): Promise<GuildDetail | null>;
  guildRanking(category: GuildRankingCategory, limit?: number): Promise<GuildRankEntry[]>;
}

/** Instância usada pelo jogo. Troque aqui para um backend real. */
export const online: OnlineService = new MockOnlineService();
