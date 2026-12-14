// =====================================================================
//  Relógio do jogo (dia / semana) no horário de Brasília (UTC−3, sem horário de verão).
//  Tudo que reseta (bosses diários, World Boss, guilda) usa estas funções.
//  Em dev (ou com a flag de teste ligada em Configurações) dá para ADIANTAR o
//  relógio para testar o fechamento da semana sem esperar (devAdvance).
// =====================================================================

/** Fuso do reset: Brasília (UTC−3). */
export const RESET_TZ_OFFSET_H = -3;
const OFFSET_KEY = 'idle-roguelike-dev-time-offset';

let offsetMs = 0;
try { offsetMs = Number(localStorage.getItem(OFFSET_KEY)) || 0; } catch { /* sem storage (simulação) */ }

/** "Agora" do jogo (Date.now() + avanço de teste). */
export const now = () => Date.now() + offsetMs;
export const devOffsetMs = () => offsetMs;
/** Adianta o relógio do jogo (teste). */
export function devAdvance(ms: number) {
  offsetMs += ms;
  try { localStorage.setItem(OFFSET_KEY, String(offsetMs)); } catch { /* ok */ }
}
export function devResetClock() {
  offsetMs = 0;
  try { localStorage.removeItem(OFFSET_KEY); } catch { /* ok */ }
}

const DAY = 86_400_000;
/** Data local de Brasília do instante t (meia-noite de Brasília vira o dia). */
const local = (t: number) => new Date(t + RESET_TZ_OFFSET_H * 3_600_000);

/** Chave do dia (AAAA-MM-DD, Brasília). */
export const dayKey = (t = now()) => local(t).toISOString().slice(0, 10);

/** Início (ms UTC) do dia de Brasília que contém t. */
export const dayStart = (t = now()) => Math.floor((t + RESET_TZ_OFFSET_H * 3_600_000) / DAY) * DAY - RESET_TZ_OFFSET_H * 3_600_000;
/** Quando é a próxima virada de dia. */
export const nextDayAt = (t = now()) => dayStart(t) + DAY;

/** Início (ms UTC) da semana do World Boss que contém t (a semana começa no `weekday`, 0 = domingo). */
export function weekStart(weekday: number, t = now()) {
  const d0 = dayStart(t);
  const wd = local(d0).getUTCDay();
  return d0 - ((wd - weekday + 7) % 7) * DAY;
}
/** Chave da semana: data (Brasília) do dia do reset. */
export const weekKey = (weekday: number, t = now()) => dayKey(weekStart(weekday, t));
export const nextWeekAt = (weekday: number, t = now()) => weekStart(weekday, t) + 7 * DAY;

/** "2d 4h", "3h 12min", "8min" */
export function fmtLeft(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${mm}min` : `${mm}min`;
}
