// =====================================================================
//  Estado do mercado para a UI e fila de ações.
//  Toda ação que mexe em item/ouro/material segue a mesma ordem:
//   1. tira do save e anota a ação em save.market.ops (mesma gravação);
//   2. chama o servidor;
//   3. aceitou → apaga a anotação; recusou → devolve o que saiu.
//  Se a internet cair no meio, a ação fica anotada e é repetida depois (o servidor
//  reconhece o id e não faz duas vezes). Nada se perde nem se duplica.
// =====================================================================
import { create } from 'zustand';
import { inventoryCapacity } from '../data/constants';
import { market, marketError } from '../services/marketService';
import type { Delivery, MyMarket, OpResult } from '../services/marketService';
import type { MarketOp } from '../types';
import { useAuth } from './authStore';
import { saveNow, useCloud } from './cloudSync';
import { useGame } from './gameStore';

const EMPTY: MyMarket = { listings: [], orders: [], inbox: [], history: [] };
export interface MarketNote { ok: boolean; text: string }

interface MarketStore {
  mine: MyMarket;
  loaded: boolean;
  busy: boolean;
  note: MarketNote | null;
  /** muda a cada ação concluída (as listas recarregam) */
  rev: number;
  setNote: (n: MarketNote | null) => void;
  refresh: () => Promise<void>;
  submit: (op: Omit<MarketOp, 'id'>, done: string) => Promise<boolean>;
  cancel: (id: string) => Promise<void>;
  collect: () => Promise<void>;
}

/** Por que o mercado não pode ser usado agora (null = pode). */
export function marketBlock(hasUser: boolean, cloud: string): string | null {
  if (!market) return 'O mercado precisa do servidor online, que não está configurado nesta versão.';
  if (!hasUser) return 'Entre na sua conta para comprar e vender no mercado.';
  if (cloud !== 'synced' && cloud !== 'saving') return 'O mercado abre assim que seu progresso estiver sincronizado com a conta.';
  return null;
}
const ready = () => !marketBlock(!!useAuth.getState().user, useCloud.getState().status);
const pending = () => useGame.getState().engine?.save.market?.ops ?? [];

/** Envia uma ação anotada. null = sem resposta (continua anotada para tentar depois). */
async function send(op: MarketOp): Promise<OpResult | null> {
  const uid = useAuth.getState().user?.id;
  const engine = useGame.getState().engine;
  let res: OpResult;
  try { res = await market!.run(op); } catch (e) { console.warn('[mercado] sem resposta', e); return null; }
  // trocou de conta ou de save enquanto esperava: a anotação ficou no save antigo e será resolvida lá
  if (useAuth.getState().user?.id !== uid || useGame.getState().engine !== engine) return null;
  if (res.error === 'auth') return null;
  useGame.getState().dispatch((e) => e.marketSettle(op.id, !!res.ok, res.rows));
  return res;
}

/** Entregas que cabem na mochila agora. */
function fitting(inbox: Delivery[]) {
  const save = useGame.getState().engine?.save;
  if (!save) return [];
  let room = inventoryCapacity(save.settings.vip) - save.inventory.length;
  return inbox.filter((d) => {
    return !d.item || room-- > 0;
  }).map((d) => d.id);
}

let flushing = false;
export const useMarket = create<MarketStore>((set, get) => {
  const claim = async (ids: string[]) => {
    if (!ids.length) return;
    const op: MarketOp = { id: crypto.randomUUID(), fn: 'market_claim', args: { p_ids: ids } };
    useGame.getState().dispatch((e) => { e.marketHold(op); });
    await send(op);
  };
  return {
    mine: EMPTY,
    loaded: false,
    busy: false,
    note: null,
    rev: 0,
    setNote: (note) => set({ note }),
    refresh: async () => {
      if (!ready()) { set({ mine: EMPTY, loaded: false }); return; }
      const uid = useAuth.getState().user?.id;
      try {
        // ações que ficaram sem resposta
        if (!flushing && !get().busy && pending().length) {
          flushing = true;
          try { for (const op of [...pending()]) await send(op); } finally { flushing = false; }
          await saveNow();
          if (!pending().length) set({ note: { ok: true, text: 'A conexão voltou e a ação pendente foi resolvida. Confira em Minhas ofertas.' }, rev: get().rev + 1 });
        }
        const mine = await market!.mine();
        if (useAuth.getState().user?.id === uid) set({ mine, loaded: true });
      } catch (e) { console.warn('[mercado]', e); }
    },
    submit: async (input, done) => {
      if (get().busy || flushing || !ready()) return false;
      const op: MarketOp = { ...input, id: crypto.randomUUID() };
      set({ busy: true, note: null });
      try {
        let held = false;
        useGame.getState().dispatch((e) => { held = e.marketHold(op); });
        if (!held) { set({ note: { ok: false, text: 'Você não tem mais o que é preciso para esta ação.' } }); return false; }
        const res = await send(op);
        if (!res) { set({ note: { ok: false, text: 'Sem resposta do servidor. A ação ficou guardada e será concluída sozinha quando a conexão voltar.' } }); return false; }
        if (!res.ok) { set({ note: { ok: false, text: marketError(res.error) } }); return false; }
        // compra: já tenta pôr na mochila
        if (res.delivery) {
          const mine = await market!.mine().catch(() => null);
          const d = mine?.inbox.find((x) => x.id === res.delivery);
          if (d) await claim(fitting([d]));
        }
        await saveNow();
        set({ note: { ok: true, text: done } });
        return true;
      } finally {
        set({ busy: false, rev: get().rev + 1 });
        void get().refresh();
      }
    },
    cancel: async (id) => {
      if (get().busy || !ready()) return;
      set({ busy: true, note: null });
      try {
        const res = await market!.cancel(id);
        set({ note: res.ok ? { ok: true, text: 'Cancelado. O que estava guardado voltou para as suas entregas.' } : { ok: false, text: marketError(res.error) } });
      } catch {
        set({ note: { ok: false, text: 'Sem resposta do servidor. Tente de novo.' } });
      } finally {
        set({ busy: false, rev: get().rev + 1 });
        await get().refresh();
      }
    },
    collect: async () => {
      if (get().busy || flushing || !ready()) return;
      const inbox = get().mine.inbox;
      const ids = fitting(inbox);
      if (!ids.length) { set({ note: { ok: false, text: 'Mochila cheia: abra espaço para coletar os itens.' } }); return; }
      set({ busy: true, note: null });
      try {
        await claim(ids);
        await saveNow();
        set({ note: ids.length < inbox.length ? { ok: true, text: 'Coletado o que coube. Abra espaço na mochila para o resto.' } : { ok: true, text: 'Entregas coletadas.' } });
      } finally {
        set({ busy: false });
        await get().refresh();
      }
    },
  };
});

/** Atualiza entregas (aviso no menu) e repete ações pendentes. */
let started = false;
export function startMarketSync() {
  if (started || !market) return;
  started = true;
  const tick = () => { if (!document.hidden || pending().length) void useMarket.getState().refresh(); };
  setInterval(tick, 30_000);
  useCloud.subscribe((s, prev) => {
    if (s.status === 'synced' && (prev.status === 'loading' || prev.status === 'conflict')) tick();
    if (s.status === 'off') useMarket.setState({ mine: EMPTY, loaded: false, note: null });
  });
}
