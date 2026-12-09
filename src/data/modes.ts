// =====================================================================
//  Modos de jogo: o MESMO jogo com outros valores.
//  - normal: progressão lenta (o balanceamento original).
//  - fast:   versão rápida, na pegada de Slayer Legend — 15x XP e ouro,
//            curva de XP mais íngreme depois do 100 (Nv 1000 ≈ 15h40).
//  Os dois modos não têm teto de nível: depois da árvore completa (Nv 100)
//  cada nível dá 1 ponto para as Maestrias infinitas (talents.ts).
//  Cada modo tem o seu próprio save (dá para testar os dois sem perder nada).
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
 * Nv 100 ≈ 0h26 · Nv 500 ≈ 4h30 · Nv 1000 ≈ 15h40 de jogo contínuo.
 */
const FAST_SOFT_FROM = 100;
const FAST_EXP_AFTER = 3;
const fastCurve = (level: number) =>
  level <= FAST_SOFT_FROM ? normalCurve(level) : Math.floor(normalCurve(FAST_SOFT_FROM) * Math.pow(level / FAST_SOFT_FROM, FAST_EXP_AFTER));

export const MODES: Record<GameMode, ModeDef> = {
  normal: {
    id: 'normal', name: 'Normal', icon: '🐢',
    desc: 'Progressão padrão. Nível sem limite.',
    xpMult: 1, goldMult: 1, levelCap: Infinity, xpToNext: normalCurve,
  },
  fast: {
    id: 'fast', name: 'Rápido', icon: '⚡',
    desc: '15x XP e ouro, nível sem limite (Nv 1000 ≈ 15h40, estilo Slayer Legend). Save separado.',
    xpMult: 15, goldMult: 15, levelCap: Infinity, xpToNext: fastCurve,
  },
};

export const GAME_MODES: GameMode[] = ['normal', 'fast'];
export const modeOf = (save: Pick<PlayerSaveState, 'mode'>): ModeDef => MODES[save.mode ?? 'normal'];
