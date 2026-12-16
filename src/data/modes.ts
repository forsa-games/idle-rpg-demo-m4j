// =====================================================================
//  Modo de jogo: há um só ('fast', o antigo "Rápido"), na pegada de Slayer
//  Legend — 15x XP e ouro e curva de XP mais íngreme depois do Nv 100.
//  O modo Normal foi removido; os saves dele migram para este (save.ts).
// =====================================================================
import type { GameMode, PlayerSaveState } from '../types';

export interface ModeDef {
  id: GameMode;
  name: string;
  icon: string;
  desc: string;
  xpMult: number;
  goldMult: number;
  /** Infinity = sem teto (os dois modos hoje; antes: normal 100, rápido 1000) */
  levelCap: number;
  /** XP para passar do nível `level` para o seguinte */
  xpToNext: (level: number) => number;
}

/**
 * Curva base. Antes: 60 + 40·Nv^2,05 (Nv 10 ≈ 4.500 · Nv 50 ≈ 122 mil · Nv 99 ≈ 500 mil) — no Ato V
 * o personagem ficava ~20 níveis abaixo dos monstros e passava 40 min sem subir de nível.
 * Agora: XP_CURVE_BASE + XP_CURVE_K·Nv^XP_CURVE_EXP — o nível acompanha a faixa dos monstros (Ato N ≈ Nv 10·N).
 */
export const XP_CURVE_BASE = 50;
export const XP_CURVE_K = 25;
export const XP_CURVE_EXP = 1.6;
const normalCurve = (level: number) => Math.floor(XP_CURVE_BASE + XP_CURVE_K * Math.pow(level, XP_CURVE_EXP));

/**
 * Curva do modo rápido: igual à normal até o Nv 100 e, depois, mais íngreme (expoente 3).
 * Com 15x XP o personagem passa os atos cada vez mais rápido e o XP por abate cresce
 * junto, então uma curva suave levava ao Nv 1000 em ~3h. Na simulação (`npm run sim swordsman 99999 20 fast`):
 * (números antigos; a curva tardia abaixo foi recalibrada para ~300 h até o Nv 550.)
 */
const FAST_SOFT_FROM = 100;
const FAST_EXP_AFTER = 3;
/**
 * A partir do Nv 250 a XP por nível cresce só linearmente (antes: cúbico até o infinito).
 * Calibrado no simulador para o endgame (10ª promoção, Éter, Nv 550) cair em ~300 h de jogo ativo.
 */
const LATE_FROM = 250;
const LATE_EXP = 1;
/**
 * Reta final: a partir do Nv 400 cada nível custa e^((Nv−400)/75) vezes mais (Nv 550 ≈ ×7,4, Nv 600 ≈ ×14).
 * Calibrado no simulador para o Éter (Nv 550 + Tormento V) cair em ~300 h; depois dele subir de nível é bem lento.
 */
const ENDGAME_FROM = 400;
const ENDGAME_SCALE = 1e9; // (desligado na recalibração do playtest: XP 8,5×)
const endgameMult = (level: number) => (level <= ENDGAME_FROM ? 1 : Math.exp((level - ENDGAME_FROM) / ENDGAME_SCALE));
const midCurve = (level: number) => normalCurve(FAST_SOFT_FROM) * Math.pow(level / FAST_SOFT_FROM, FAST_EXP_AFTER);
const fastCurve = (level: number) =>
  level <= FAST_SOFT_FROM ? normalCurve(level)
  : level <= LATE_FROM ? Math.floor(midCurve(level))
  : Math.floor(midCurve(LATE_FROM) * Math.pow(level / LATE_FROM, LATE_EXP) * endgameMult(level));

/** Modo único do jogo (o antigo "Rápido"; o Normal foi removido e os saves dele migram para cá). */
export const MODES: Record<GameMode, ModeDef> = {
  fast: {
    id: 'fast', name: 'Rápido', icon: '⚡',
    desc: '15x XP e ouro, nível sem limite.',
    xpMult: 8.5 /* playtest: XP 15× → 8,5× */, goldMult: 15, levelCap: Infinity, xpToNext: fastCurve,
  },
};

export const GAME_MODES: GameMode[] = ['fast'];
export const modeOf = (_save?: Pick<PlayerSaveState, 'mode'>): ModeDef => MODES.fast;
