// =====================================================================
//  Loja (moeda premium: Rubis). Aqui só a vitrine: nomes e descrições.
//  Preço, saldo e o que cada conta possui vêm do servidor
//  (supabase/migrations/20261219000300_shop.sql).
// =====================================================================
import type { PlayerSaveState } from '../types';

/**
 * Enquanto o jogo está em testes o VIP pode ser ligado de graça (botões "Ativar VIP").
 * No lançamento da Loja, troque para `false`: o VIP passa a valer só para quem comprou.
 */
export const VIP_FREE = true;

export const PET_STYLES: { id: string; name: string; color: string; effect?: 'spirit' | 'prism'; desc: string }[] = [
  { id: 'pet_gold', name: 'Dourado', color: '#ffc83d', desc: 'Pelagem de ouro.' },
  { id: 'pet_shadow', name: 'Sombrio', color: '#5b4b8a', desc: 'Roxo escuro, como a noite.' },
  { id: 'pet_rose', name: 'Sakura', color: '#ff8fc0', desc: 'Rosa flor de cerejeira.' },
  { id: 'pet_spirit', name: 'Espírito', color: '#8ff5ff', effect: 'spirit', desc: 'Translúcido e pulsante, como um fantasma.' },
  { id: 'pet_prism', name: 'Prismático', color: '#ffffff', effect: 'prism', desc: 'Muda de cor o tempo todo.' },
];
export const PET_STYLE_BY_ID = Object.fromEntries(PET_STYLES.map((s) => [s.id, s]));

export const VIP_PLANS = [
  { id: 'vip_7', name: 'VIP 7 dias' },
  { id: 'vip_30', name: 'VIP 30 dias' },
  { id: 'vip_90', name: 'VIP 90 dias' },
];

/** Pacotes de rubis. Sem preço em dinheiro até o pagamento ser ligado. */
export const RUBY_PACKS = [100, 300, 650, 1400, 3000];

export const shopOwned = (save: PlayerSaveState, id: string) => save.shop?.owned[id] ?? 0;
/** Visual aplicado ao pet (null = original). */
export const petStyle = (save: PlayerSaveState, petId: string) => {
  const id = save.petSkins?.[petId];
  return id && shopOwned(save, id) ? PET_STYLE_BY_ID[id] ?? null : null;
};
