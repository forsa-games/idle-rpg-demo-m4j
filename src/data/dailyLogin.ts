// =====================================================================
//  Login diário mensal: 28 recompensas, uma por dia em que o jogador entra.
//  O dia e a contagem são do servidor (supabase/migrations/20261222000000_daily_login.sql);
//  aqui ficam as recompensas. Ouro e XP valem o farm de N minutos no ritmo do jogador.
// =====================================================================
import { RARITIES } from '../types';
import type { Rarity } from '../types';
import { RARITY_FROM } from './acts';
import { RARITY_INFO } from './constants';

/** `step`: 0 = a melhor raridade que já cai na sua fase; −1 = uma abaixo… (nunca dá algo que a sua fase ainda não tem). */
export type LoginReward =
  | { kind: 'gold' | 'xp'; mins: number }
  | { kind: 'mats'; step: number; n: number }
  | { kind: 'item'; step: number }
  | { kind: 'daily' }   // +1 tentativa em cada boss diário (hoje)
  | { kind: 'world' };  // +1 tentativa no World Boss (hoje)

const gold = (mins: number): LoginReward => ({ kind: 'gold', mins });
const xp = (mins: number): LoginReward => ({ kind: 'xp', mins });
const mats = (step: number, n: number): LoginReward => ({ kind: 'mats', step, n });
const item = (step: number): LoginReward => ({ kind: 'item', step });
/** Raridade da recompensa para quem está na fase `stage` (mínimo: Incomum). */
export function loginRarity(step: number, stage: number): Rarity {
  let best = 1;
  RARITIES.forEach((r, i) => { if (stage >= RARITY_FROM[r]) best = Math.max(best, i); });
  return RARITIES[Math.max(1, best + step)];
}

/** Posição 0 = dia 1. O dia 28 também dá a skin do mês (entregue pelo servidor). Média: ~45 min de farm por dia. */
export const LOGIN_REWARDS: LoginReward[] = [
  gold(30), mats(-1, 20), xp(30), { kind: 'daily' }, mats(-1, 25), gold(60), item(-1),
  gold(60), mats(-1, 25), xp(60), { kind: 'daily' }, mats(0, 8), gold(90), item(0),
  gold(60), mats(-1, 30), xp(60), { kind: 'world' }, mats(0, 10), gold(90), item(0),
  gold(90), mats(0, 12), xp(90), { kind: 'world' }, mats(0, 15), gold(120), item(0),
];
export const LOGIN_DAYS = LOGIN_REWARDS.length;

/** Boas-vindas: 7 dias, uma vez por conta, a partir do primeiro login (…_welcome_login.sql). */
export const WELCOME_REWARDS: LoginReward[] = [gold(60), mats(-1, 25), item(-1), xp(60), mats(0, 15), gold(120), item(0)];
export const WELCOME_DAYS = WELCOME_REWARDS.length;
export type LoginTrack = 'month' | 'welcome';

/** Skin de cada mês (AAAA-MM): final do id em data/skins.ts (sw_…, mg_…, ar_…). As mesmas da tabela login_skins. */
export const LOGIN_SKINS: Record<string, string> = { '2027-01': 'newyear', '2027-02': 'carnival', '2027-03': 'autumn' };

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const monthName = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1] ?? m;
/** Mês da skin que será mostrada: a deste mês ou, se não houver, a próxima. */
export const loginSkinMonth = (month: string) => Object.keys(LOGIN_SKINS).sort().find((m) => m >= month) ?? null;

const dur = (mins: number) => (mins < 60 ? `${mins} min` : `${mins / 60} h`);
/** Texto curto (casa do calendário) e completo (dica). */
export function loginText(r: LoginReward, stage: number): { short: string; full: string } {
  switch (r.kind) {
    case 'gold': return { short: `Ouro ${dur(r.mins)}`, full: `Ouro de ${dur(r.mins)} de farm no seu ritmo` };
    case 'xp': return { short: `XP ${dur(r.mins)}`, full: `XP de ${dur(r.mins)} de farm no seu ritmo` };
    case 'mats': return { short: `×${r.n}`, full: `${r.n} materiais: ${RARITY_INFO[loginRarity(r.step, stage)].label}` };
    case 'item': return { short: RARITY_INFO[loginRarity(r.step, stage)].label, full: `1 item ${RARITY_INFO[loginRarity(r.step, stage)].label} da sua classe${r.step === 0 ? ' (a melhor raridade da sua fase)' : ''}` };
    case 'daily': return { short: '+1 boss diário', full: '+1 tentativa em cada boss diário (vale só hoje)' };
    case 'world': return { short: '+1 World Boss', full: '+1 tentativa no World Boss (vale só hoje)' };
  }
}
