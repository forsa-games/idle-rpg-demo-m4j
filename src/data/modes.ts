// =====================================================================
//  Modo de jogo: há um só ('fast'). O ritmo (XP, ouro, curva de nível) está em pace.ts.
//  O modo Normal foi removido; os saves dele migram para este (save.ts).
// =====================================================================
import { xpForLevel } from './pace';
import type { GameMode, PlayerSaveState } from '../types';

export interface ModeDef {
  id: GameMode;
  name: string;
  icon: string;
  desc: string;
  /** Infinity = sem teto (os dois modos hoje; antes: normal 100, rápido 1000) */
  levelCap: number;
  /** XP para passar do nível `level` para o seguinte */
  xpToNext: (level: number) => number;
}

/** Modo único do jogo (o antigo "Rápido"; o Normal foi removido e os saves dele migram para cá). */
export const MODES: Record<GameMode, ModeDef> = {
  fast: {
    id: 'fast', name: 'Rápido', icon: '⚡',
    desc: 'Nível sem limite.',
    levelCap: Infinity, xpToNext: xpForLevel,
  },
};

export const GAME_MODES: GameMode[] = ['fast'];
export const modeOf = (_save?: Pick<PlayerSaveState, 'mode'>): ModeDef => MODES.fast;
