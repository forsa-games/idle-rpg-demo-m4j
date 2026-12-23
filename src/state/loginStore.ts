// =====================================================================
//  Login diário para a UI. O id da coleta fica anotado no save antes de chamar o
//  servidor: se a internet cair, a coleta é repetida com o mesmo id e a
//  recompensa sai uma vez só.
// =====================================================================
import { create } from 'zustand';
import { LOGIN_DAYS, LOGIN_SKINS, WELCOME_DAYS } from '../data/dailyLogin';
import type { LoginTrack } from '../data/dailyLogin';
import { dailyLogin } from '../services/loginService';
import type { LoginResult, LoginState } from '../services/loginService';
import { useAuth } from './authStore';
import { saveNow, useCloud } from './cloudSync';
import { useGame } from './gameStore';
import { useShop } from './shopStore';

interface LoginStore {
  data: LoginState | null;
  open: boolean;
  busy: boolean;
  failed: boolean;
  note: { ok: boolean; text: string } | null;
  setOpen: (open: boolean) => void;
  refresh: () => Promise<void>;
  claim: (track: LoginTrack) => Promise<void>;
  testNext: () => Promise<void>;
}

/** Por que o login diário não pode ser usado agora (null = pode). */
export function loginBlock(hasUser: boolean, cloud: string): string | null {
  if (!dailyLogin) return 'O login diário precisa do servidor online, que não está configurado nesta versão.';
  if (!hasUser) return 'Entre na sua conta para coletar: o calendário e a skin do mês ficam guardados nela.';
  if (cloud !== 'synced' && cloud !== 'saving') return 'O calendário abre assim que seu progresso estiver sincronizado com a conta.';
  return null;
}
const ready = () => !loginBlock(!!useAuth.getState().user, useCloud.getState().status);
export const canClaim = (d: LoginState | null, track: LoginTrack) => {
  const t = track === 'welcome' ? d?.welcome : d;
  return !!t && !t.claimed && t.count < (track === 'welcome' ? WELCOME_DAYS : LOGIN_DAYS);
};
export const canClaimAny = (d: LoginState | null) => canClaim(d, 'month') || canClaim(d, 'welcome');
/** Boas-vindas aparece até a última coleta (e no resto daquele dia). */
export const showWelcome = (d: LoginState | null) => !!d?.welcome && (d.welcome.count < WELCOME_DAYS || d.welcome.claimed);
const opKey = (track: LoginTrack) => (track === 'welcome' ? 'welcomeOp' as const : 'loginOp' as const);

const ERRORS: Record<string, string> = {
  auth: 'Entre na sua conta para coletar.',
  claimed: 'Você já coletou hoje. Volte amanhã!',
  done: 'Você já completou este calendário.',
};

export const useLogin = create<LoginStore>((set, get) => ({
  data: null, open: false, busy: false, failed: false, note: null,
  setOpen: (open) => { set({ open, note: null }); if (open) void get().refresh(); },
  refresh: async () => {
    if (!ready() || get().busy) return;
    // coleta que ficou sem resposta
    for (const t of ['welcome', 'month'] as const) if (useGame.getState().engine?.save[opKey(t)]) { await get().claim(t); return; }
    const uid = useAuth.getState().user?.id;
    try {
      const r = await dailyLogin!.state();
      if (get().busy || useAuth.getState().user?.id !== uid || r.error !== undefined) return;
      set({ data: r, failed: false });
    } catch (e) { console.warn('[login diário]', e); set({ failed: true }); }
  },
  claim: async (track) => {
    const key = opKey(track);
    const engine = useGame.getState().engine;
    if (get().busy || !ready() || !engine) return;
    const uid = useAuth.getState().user?.id;
    const op = engine.save[key] ?? crypto.randomUUID();
    set({ busy: true, note: null });
    let refresh = false;
    try {
      useGame.getState().dispatch((e) => { e.save[key] = op; });
      let r: LoginResult;
      try { r = await dailyLogin!.claim(op, track); } catch (e) {
        console.warn('[login diário] sem resposta', e);
        set({ note: { ok: false, text: 'Sem resposta do servidor. A recompensa não se perde: tente de novo.' } });
        return;
      }
      // trocou de conta ou de save enquanto esperava: a anotação ficou no save antigo e será resolvida lá
      if (useAuth.getState().user?.id !== uid || useGame.getState().engine !== engine) return;
      if (r.error !== undefined) {
        useGame.getState().dispatch((e) => { delete e.save[key]; });
        set({ note: { ok: false, text: ERRORS[r.error] ?? 'Não deu certo. Tente de novo.' } });
        refresh = true;
        return;
      }
      const { n } = r;
      let text = '';
      useGame.getState().dispatch((e) => { text = e.loginGrant(op, n ?? 0, track); });
      set({ data: r, failed: false, note: { ok: true, text: `Dia ${n}: ${text}${track === 'month' && n === LOGIN_DAYS && LOGIN_SKINS[r.month] ? ' e a skin do mês! Vista no menu Visual.' : ''}` } });
      await saveNow();
      if (track === 'month' && n === LOGIN_DAYS) await useShop.getState().refresh(); // a skin fica na conta
    } finally {
      set({ busy: false });
      if (refresh) void get().refresh();
    }
  },
  testNext: async () => {
    if (get().busy || !ready()) return;
    try {
      const r = await dailyLogin!.testNext();
      if (r.error === undefined) set({ data: r, note: null });
    } catch { set({ note: { ok: false, text: 'Sem resposta do servidor. Tente de novo.' } }); }
  },
}));

let started = false;
export function startLoginSync() {
  if (started || !dailyLogin) return;
  started = true;
  const tick = () => { if (!document.hidden) void useLogin.getState().refresh(); };
  setInterval(tick, 5 * 60_000); // virada do dia com o jogo aberto
  document.addEventListener('visibilitychange', tick);
  useCloud.subscribe((s, prev) => {
    if (s.status === 'synced' && (prev.status === 'loading' || prev.status === 'conflict')) tick();
    if (s.status === 'off') useLogin.setState({ data: null, note: null, failed: false });
  });
}
