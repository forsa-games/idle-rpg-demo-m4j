// Estado de login para a UI (ponte com services/authService.ts).
import { create } from 'zustand';
import { auth } from '../services/authService';
import type { AuthUser } from '../services/authService';

const GUEST_KEY = 'idle-roguelike-guest';
const readGuest = () => { try { return localStorage.getItem(GUEST_KEY) === '1'; } catch { return false; } };
const writeGuest = (v: boolean) => { try { if (v) localStorage.setItem(GUEST_KEY, '1'); else localStorage.removeItem(GUEST_KEY); } catch { /* ignora */ } };

interface AuthState {
  ready: boolean;
  user: AuthUser | null;
  recovery: boolean;
  /** jogando sem conta (escolheu "Jogar sem conta") */
  guest: boolean;
  /** aviso para mostrar uma vez (ex.: volta de login com erro) */
  notice: string | null;
  clearNotice: () => void;
  playAsGuest: () => void;
  /** sai do modo convidado e mostra a tela de login */
  openLogin: () => void;
}

export const useAuth = create<AuthState>((set) => ({
  ready: false,
  user: null,
  recovery: false,
  guest: readGuest(),
  notice: null,
  clearNotice: () => set({ notice: null }),
  playAsGuest: () => { writeGuest(true); set({ guest: true }); },
  openLogin: () => { writeGuest(false); set({ guest: false }); },
}));

export async function bootAuth() {
  auth.subscribe((s) => {
    // entrou numa conta: deixa de ser convidado
    if (s.user) writeGuest(false);
    useAuth.setState({ ...s, ...(s.user ? { guest: false } : {}) });
  });
  let notice: string | undefined;
  try { ({ notice } = await auth.init()); } catch { notice = 'Não deu para conectar ao servidor de contas.'; }
  const s = auth.snapshot();
  if (s.user) writeGuest(false);
  useAuth.setState({ ...s, ready: true, notice: notice ?? null, ...(s.user ? { guest: false } : {}) });
}
