// =====================================================================
//  Guildas (só modo Rápido): definições estáticas.
//  Os DADOS das guildas (membros, XP, pedidos) ficam no serviço online
//  (src/services/); o save guarda só a sua guilda e o nível dela, para os
//  bônus entrarem nas contas da engine mesmo offline.
// =====================================================================
import type { PlayerSaveState } from '../types';

export type GuildRole = 'leader' | 'officer' | 'member';
export const ROLE_LABEL: Record<GuildRole, string> = { leader: 'Líder', officer: 'Oficial', member: 'Membro' };
export const ROLE_ICON: Record<GuildRole, string> = { leader: '👑', officer: '🛡️', member: '•' };

/** Criar guilda é meta de médio prazo (~Ato V/VI no ritmo atual), não 3 min de jogo. */
export const GUILD_CREATE_COST = 250_000_000;
export const GUILD_CREATE_LEVEL = 100;
export const GUILD_MAX_LEVEL = 20;
export const GUILD_ICONS = ['🛡️', '⚔️', '🐉', '🦁', '🐺', '🦅', '🔥', '❄️', '🌙', '☀️', '💀', '🌹', '⚡', '🍀', '👑', '🏰'];
export const GUILD_COLORS = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#34d399', '#38bdf8', '#818cf8', '#c084fc', '#f472b6', '#e5e7eb'];

/** Membros máximos: 10 + 2 por nível. */
export const guildMaxMembers = (level: number) => 10 + 2 * level;
/** XP para passar do nível `level` para o próximo. */
export const guildXpToNext = (level: number) => Math.round(500 * Math.pow(level, 1.6));

/** Bônus passivos para todos os membros (por nível da guilda). */
export const GUILD_BONUS_PER_LEVEL = { gold: 0.02, xp: 0.015, bossDmg: 0.02 };
export function guildBonus(save: Pick<PlayerSaveState, 'guild'>, kind: keyof typeof GUILD_BONUS_PER_LEVEL) {
  const lv = save.guild?.level ?? 0;
  return lv * GUILD_BONUS_PER_LEVEL[kind];
}

/** Contribuições diárias (XP da guilda / pontos de contribuição pessoais). */
export const GUILD_CHECKIN_XP = 50;
/** Doação de ouro: custa GUILD_DONATE_GOLD_K × ouro de 1 chefe do seu ato; dá XP fixo. */
export const GUILD_DONATE_GOLD_K = 3;
export const GUILD_DONATE_GOLD_XP = 150;
/** Doação de materiais: 10 do tipo; XP por raridade. */
export const GUILD_DONATE_MATS_N = 5;
export const GUILD_DONATE_MATS_XP: Record<'uncommon' | 'rare' | 'epic' | 'legendary', number> = { uncommon: 60, rare: 120, epic: 250, legendary: 500 };
/** Atividade: cada tentativa nos bosses diários / World Boss também dá XP para a guilda. */
export const GUILD_ACTIVITY_XP = 30;
/** Doações por dia (ouro e materiais, cada). */
export const GUILD_DONATIONS_PER_DAY = 3;
