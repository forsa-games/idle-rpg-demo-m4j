// =====================================================================
//  Códex: conjuntos de visuais. Ter todas as peças (não precisa equipar) dá um bônus
//  pequeno e permanente de ouro/XP. Só conta completo; não há bônus parcial.
//  A roupa vale em qualquer classe: ter a versão de UMA delas já preenche a peça.
//  Somando tudo: no máximo +16% de ouro e +14% de XP (o VIP dá +20%). Ao criar conjunto novo, confira a soma.
// =====================================================================
import type { PlayerSaveState } from '../types';
import { COSMETIC_BY_ID, isUnlocked, type CosmeticDef } from './cosmetics';
import { SKIN_BY_ID, type SkinDef } from './skins';

export interface CodexSet {
  id: string;
  name: string;
  source: 'Jornada' | 'Loja' | 'Login' | 'Torre';
  color: string;
  /** cada peça é a lista de visuais que a preenchem (qualquer um serve) */
  pieces: string[][];
  /** quantas peças completam (padrão: todas) */
  need?: number;
  xp?: number;
  gold?: number;
}

/** Roupa nas 3 classes, pelo final do id: outfit('crimson', 'void', 'ember') ou outfit('newyear'). */
const outfit = (sw: string, mg = sw, ar = sw) => [`sw_${sw}`, `mg_${mg}`, `ar_${ar}`];

export const CODEX: CodexSet[] = [
  { id: 'shadow', name: 'Sombras da Jornada', source: 'Jornada', color: '#a78bfa', pieces: [outfit('shadow', 'flame', 'fox'), ['wing_abyss'], ['aura_arcane']], xp: 0.01 },
  { id: 'hero', name: 'Herói do Ato I', source: 'Jornada', color: '#facc15', pieces: [outfit('gold', 'star', 'moon'), ['wing_inferno'], ['aura_frost']], gold: 0.01 },
  { id: 'royal', name: 'Corte Celestial', source: 'Loja', color: '#fb7185', pieces: [outfit('crimson', 'void', 'ember'), ['wing_seraph'], ['aura_sakura']], gold: 0.02 },
  { id: 'jade', name: 'Jardim de Jade', source: 'Loja', color: '#34d399', pieces: [outfit('glacier', 'rose', 'polar'), ['wing_jade'], ['aura_jade']], xp: 0.02 },
  // bastam 3 skins de login: quem perdeu um mês completa com as dos meses seguintes (é só acrescentar aqui)
  { id: 'calendar', name: 'Festas do Ano', source: 'Login', color: '#fdba74', pieces: [outfit('newyear'), outfit('carnival'), outfit('autumn')], need: 3, xp: 0.02 },
  { id: 'sentinel', name: 'Sentinela da Torre', source: 'Torre', color: '#7dd3fc', pieces: [outfit('sentinel'), ['wing_sentinel'], ['aura_sentinel']], gold: 0.03 },
  { id: 'storm', name: 'Senhor da Tempestade', source: 'Torre', color: '#fde047', pieces: [outfit('storm'), ['wing_storm'], ['aura_storm']], xp: 0.04 },
  { id: 'void', name: 'Abismo Estelar', source: 'Torre', color: '#e879f9', pieces: [outfit('void'), ['wing_void'], ['aura_void']], gold: 0.05 },
  { id: 'zenith', name: 'Soberano do Infinito', source: 'Torre', color: '#fb7185', pieces: [outfit('zenith'), ['wing_zenith'], ['aura_zenith']], gold: 0.05, xp: 0.05 },
];

export const lookById = (id: string): SkinDef | CosmeticDef => SKIN_BY_ID[id] ?? COSMETIC_BY_ID[id];

/** A peça está liberada? (o "liberar visuais" do painel de teste não conta) */
export function hasPiece(piece: string[], save: PlayerSaveState) {
  const real = save.debugAllSkins ? { ...save, debugAllSkins: false } : save;
  return piece.some((id) => isUnlocked(lookById(id), real));
}
export const codexNeed = (set: CodexSet) => set.need ?? set.pieces.length;
export const codexHave = (set: CodexSet, save: PlayerSaveState) => Math.min(codexNeed(set), set.pieces.filter((p) => hasPiece(p, save)).length);
export const codexDone = (set: CodexSet, save: PlayerSaveState) => codexHave(set, save) >= codexNeed(set);

/** Soma dos conjuntos completos. */
export function codexBonus(save: PlayerSaveState) {
  const out = { gold: 0, xp: 0, done: 0 };
  for (const set of CODEX) if (codexDone(set, save)) { out.done++; out.gold += set.gold ?? 0; out.xp += set.xp ?? 0; }
  return out;
}
/** Conjuntos da Torre com alguma peça no andar `floor`. */
export const codexSetsAt = (floor: number) => CODEX.filter((s) => s.pieces.some((p) => p.some((id) => lookById(id).floor === floor)));
