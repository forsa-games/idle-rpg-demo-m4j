// =====================================================================
//  Estado da Loja para a UI. O servidor é quem manda: cada resposta traz o
//  saldo e tudo que a conta possui, e o jogo só copia isso para o save
//  (assim os visuais continuam funcionando sem internet).
// =====================================================================
import { create } from 'zustand';
import { shop, shopError } from '../services/shopService';
import type { ShopResult, ShopState } from '../services/shopService';
import { useAuth } from './authStore';
import { saveNow, useCloud } from './cloudSync';
import { useGame } from './gameStore';

export interface ShopNote { ok: boolean; text: string }
interface ShopStore {
  data: ShopState | null;
  /** diferença entre o relógio do servidor e o deste aparelho (ms) */
  skew: number;
  busy: boolean;
  failed: boolean;
  note: ShopNote | null;
  setNote: (n: ShopNote | null) => void;
  refresh: () => Promise<void>;
  buy: (item: string, price: number, done: string, name?: string) => Promise<boolean>;
  testCredit: () => Promise<void>;
}

/** Por que a Loja não pode ser usada agora (null = pode). */
export function shopBlock(hasUser: boolean, cloud: string): string | null {
  if (!shop) return 'A Loja precisa do servidor online, que não está configurado nesta versão.';
  if (!hasUser) return 'Entre na sua conta para usar a Loja: rubis e itens comprados ficam guardados nela.';
  if (cloud !== 'synced' && cloud !== 'saving') return 'A Loja abre assim que seu progresso estiver sincronizado com a conta.';
  return null;
}
const ready = () => !shopBlock(!!useAuth.getState().user, useCloud.getState().status);

/** Compra sem resposta: guarda o id para que tentar de novo não cobre duas vezes. */
let unsure: { key: string; op: string } | null = null;

export const useShop = create<ShopStore>((set, get) => {
  /** Aplica a resposta, se a conta ainda for a mesma. */
  const apply = (uid: string | undefined, r: ShopResult): string | null => {
    if (useAuth.getState().user?.id !== uid || !ready()) return 'auth';
    if (r.error !== undefined) return r.error;
    set({ data: r, skew: r.now - Date.now(), failed: false });
    syncSave();
    return null;
  };
  return {
    data: null,
    skew: 0,
    busy: false,
    failed: false,
    note: null,
    setNote: (note) => set({ note }),
    refresh: async () => {
      if (!ready() || get().busy) return;
      const uid = useAuth.getState().user?.id;
      try {
        const r = await shop!.state();
        if (!get().busy) apply(uid, r); // uma compra no meio do caminho traz dados mais novos
      } catch (e) { console.warn('[loja]', e); set({ failed: true }); }
    },
    buy: async (item, price, done, name) => {
      if (get().busy || !ready()) return false;
      const uid = useAuth.getState().user?.id;
      const key = `${uid}|${item}|${price}|${name ?? ''}`;
      const op = unsure?.key === key ? unsure.op : crypto.randomUUID();
      unsure = { key, op };
      set({ busy: true, note: null });
      try {
        const err = apply(uid, await shop!.buy(op, item, price, name ?? null));
        unsure = null;
        if (err) { set({ note: { ok: false, text: shopError(err) } }); return false; }
        set({ note: { ok: true, text: done } });
        void saveNow();
        return true;
      } catch (e) {
        console.warn('[loja] sem resposta', e);
        set({ note: { ok: false, text: 'Sem resposta do servidor. Pode tentar de novo: a compra não é cobrada duas vezes.' } });
        return false;
      } finally {
        set({ busy: false });
        if (get().note?.ok === false) void get().refresh();
      }
    },
    testCredit: async () => {
      if (get().busy || !ready()) return;
      const uid = useAuth.getState().user?.id;
      set({ busy: true, note: null });
      try {
        const err = apply(uid, await shop!.testCredit());
        set({ note: err ? { ok: false, text: shopError(err) } : { ok: true, text: '+500 rubis de teste.' } });
      } catch { set({ note: { ok: false, text: 'Sem resposta do servidor. Tente de novo.' } }); }
      finally { set({ busy: false }); }
    },
  };
});

/** Copia o que a conta possui para o save em jogo (só grava se algo mudou). */
function syncSave() {
  const { data, skew } = useShop.getState();
  const e = useGame.getState().engine;
  if (!data || !e) return;
  if (e.shopChanged(data, Date.now() + skew)) useGame.getState().dispatch((x) => x.shopApply(data, Date.now() + skew));
}

let started = false;
export function startShopSync() {
  if (started || !shop) return;
  started = true;
  setInterval(() => { if (!document.hidden) void useShop.getState().refresh(); }, 5 * 60_000);
  setInterval(syncSave, 15_000); // fim do VIP e save trocado (backup, personagem novo)
  useCloud.subscribe((s, prev) => {
    if (s.status === 'synced' && (prev.status === 'loading' || prev.status === 'conflict')) void useShop.getState().refresh();
    if (s.status === 'off') { useShop.setState({ data: null, note: null, failed: false }); unsure = null; }
  });
}
