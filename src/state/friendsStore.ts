// Lista de amigos para a UI (ponte com services/friendService.ts).
// Também guarda os convites de guilda (recebidos e os enviados pela sua guilda), que vêm do serviço online.
// Atualiza junto com a sincronização online (~15 s), ao abrir o menu e depois de cada ação.
import { create } from 'zustand';
import { friends, EMPTY_FRIENDS } from '../services/friendService';
import type { FriendResult, FriendsState } from '../services/friendService';
import { online } from '../services/onlineService';
import type { GuildInvite } from '../services/onlineService';
import { useAuth } from './authStore';

interface FriendsStore {
  data: FriendsState;
  /** convites de guilda recebidos */
  invites: GuildInvite[];
  /** amigos que a sua guilda já convidou (só líder/oficial) */
  invited: string[];
  loaded: boolean;
  error: string | null;
  /** id do jogador com ação em andamento (evita clique duplo) */
  busy: string | null;
  refresh: () => Promise<void>;
  /** roda uma ação (pedir, aceitar, remover…) e atualiza a lista */
  act: (id: string, fn: () => Promise<FriendResult>) => Promise<FriendResult>;
}

/** Sem conta não há amigos quando o serviço exige login (Supabase). */
export const friendsNeedAccount = () => friends.requiresAccount && !useAuth.getState().user;

let refreshing: Promise<void> | null = null;

export const useFriends = create<FriendsStore>((set, get) => ({
  data: EMPTY_FRIENDS,
  invites: [],
  invited: [],
  loaded: false,
  error: null,
  busy: null,
  refresh: () => {
    if (refreshing) return refreshing;
    refreshing = (async () => {
      if (friendsNeedAccount()) { set({ data: EMPTY_FRIENDS, invites: [], invited: [], loaded: true, error: null }); return; }
      // convites não podem derrubar a lista de amigos
      const inv = Promise.all([online.myInvites(), online.sentInvites()]).catch((e) => { console.warn('[amigos] convites', e); return null; });
      try {
        const [data, i] = await Promise.all([friends.list(), inv]);
        set({ data, loaded: true, error: null, ...(i ? { invites: i[0], invited: i[1] } : {}) });
      } catch (e) {
        console.warn('[amigos] lista', e);
        set({ loaded: true, error: 'Não deu para carregar a lista de amigos.' });
      }
    })().finally(() => { refreshing = null; });
    return refreshing;
  },
  act: async (id, fn) => {
    if (get().busy) return { ok: false, error: 'Aguarde a ação anterior.' };
    set({ busy: id });
    try {
      const r = await fn();
      await get().refresh();
      return r;
    } catch (e) {
      console.warn('[amigos] ação', e);
      return { ok: false, error: 'Não deu certo. Tente de novo.' };
    } finally {
      set({ busy: null });
    }
  },
}));
