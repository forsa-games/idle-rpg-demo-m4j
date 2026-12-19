// =====================================================================
//  Progresso na conta: o save continua no localStorage (jogo rápido e
//  funciona offline), e com alguém logado ele também vai para a conta
//  (tabela player_saves no Supabase, player_saves_dev nos testes locais;
//  no modo de teste, outra chave local).
//
//  Ao entrar numa conta:
//   - conta sem progresso  → o progresso deste navegador vai para a conta
//                            (se não for de OUTRA conta; aí começa do zero)
//   - navegador sem save   → carrega o da conta
//   - os dois existem      → mesmo dono: fica o mais novo;
//                            save de convidado: o jogador escolhe qual manter
//  Depois disso envia a cada SYNC_SECONDS (se mudou) e ao esconder a aba.
//  Ao sair da conta: envia, apaga o save deste navegador e volta para o login.
// =====================================================================
import { create } from 'zustand';
import { auth } from '../services/authService';
import { backups } from '../services/backupService';
import type { CloudSave } from '../services/authService';
import { migrateSave } from '../engine/save';
import { CLASSES } from '../data/classes';
import type { PlayerSaveState } from '../types';
import { boot, useGame } from './gameStore';
import { useAuth } from './authStore';

const OWNER_KEY = 'idle-roguelike-save-owner';
const SYNC_SECONDS = 30;

const readOwner = () => { try { return localStorage.getItem(OWNER_KEY); } catch { return null; } };
const writeOwner = (id: string | null) => { try { if (id) localStorage.setItem(OWNER_KEY, id); else localStorage.removeItem(OWNER_KEY); } catch { /* ignora */ } };

export interface SaveSummary { className: string; level: number; updatedAt: number }
const summary = (s: PlayerSaveState): SaveSummary => ({
  className: CLASSES[s.classId]?.name ?? s.classId,
  level: s.level,
  updatedAt: s.updatedAt ?? 0,
});

export type CloudStatus = 'off' | 'loading' | 'synced' | 'saving' | 'error' | 'conflict';

interface CloudState {
  status: CloudStatus;
  /** última vez que o progresso foi gravado na conta (ms) */
  lastSaved: number | null;
  error: string | null;
  conflict: { local: SaveSummary; cloud: SaveSummary } | null;
  /** escolha do jogador quando os dois progressos existem */
  resolve: (keep: 'local' | 'cloud') => void;
  /** tenta de novo depois de um erro (ou "Salvar agora") */
  retry: () => void;
}

// estado interno da sincronização
let userId: string | null = null;
let token = 0;
let lastUploaded = 0;
let pendingCloud: PlayerSaveState | null = null;
/** já leu a conta e decidiu qual progresso vale (antes disso nada é enviado) */
let connected = false;
/** restaurando um backup: nada é enviado até trocar o save em jogo */
let restoring = false;

export const useCloud = create<CloudState>((set) => ({
  status: 'off',
  lastSaved: null,
  error: null,
  conflict: null,
  resolve: (keep) => {
    const cloud = pendingCloud;
    pendingCloud = null;
    set({ conflict: null });
    if (!userId) return;
    writeOwner(userId);
    connected = true;
    if (keep === 'cloud' && cloud) { adopt(cloud); set({ status: 'synced' }); }
    else void upload(true);
  },
  retry: () => {
    if (!userId) return;
    if (!connected) void connect(userId); // nem chegou a ler a conta
    else void upload(true);
  },
}));

const localSave = (): PlayerSaveState | null => useGame.getState().engine?.save ?? null;

function adopt(save: PlayerSaveState | null) {
  useGame.getState().adoptSave(save);
  lastUploaded = localSave()?.updatedAt ?? 0;
}

/** Envia o save atual para a conta (se mudou desde o último envio, ou se `force`). */
async function upload(force = false) {
  const save = localSave();
  if (!userId || !save || !connected || restoring) return;
  const st = useCloud.getState().status;
  if (st === 'loading' || st === 'conflict' || st === 'saving') return;
  if (!force && save.updatedAt <= lastUploaded) return;
  // modo offline: depois de guardado uma vez, não passa por cima do que foi jogado em outro aparelho
  const resting = useGame.getState().resting;
  if (!force && resting && lastUploaded >= resting) return;
  // nunca manda o progresso de uma conta para outra
  if (readOwner() !== userId) return;
  const my = token;
  const at = save.updatedAt;
  useCloud.setState({ status: 'saving' });
  try {
    await auth.saveProgress({ data: save, updatedAt: at });
    if (my !== token) return;
    lastUploaded = at;
    useCloud.setState({ status: 'synced', lastSaved: Date.now(), error: null });
  } catch (e) {
    if (my !== token) return;
    useCloud.setState({ status: 'error', error: 'Não deu para salvar na conta. Seu progresso continua salvo neste navegador.' });
    console.warn('[cloud] falha ao salvar', e);
  }
}

/** Grava já na conta (depois de uma ação do mercado). Falhou: o envio normal tenta de novo. */
export const saveNow = () => upload(true);

/** Botão "Ficar offline": para o jogo e já guarda na conta. */
export function goOffline() {
  useGame.getState().goOffline();
  if (useGame.getState().resting) void upload(true);
}

/** Voltou do offline: se jogou em outro aparelho nesse meio tempo, vale o progresso da conta. */
export async function comeBack() {
  if (userId && connected) {
    const my = token;
    try {
      const remote = await Promise.race([auth.loadProgress(), new Promise<null>((r) => setTimeout(() => r(null), 6000))]);
      if (my !== token) return;
      const cloud = remote ? migrateSave(remote.data) : null;
      if (cloud && lastUploaded && cloud.updatedAt > lastUploaded) { adopt(cloud); return; }
    } catch (e) {
      console.warn('[cloud] falha ao conferir a conta', e);
    }
    if (my !== token) return;
  }
  useGame.getState().comeBack();
  void upload(true);
}

/** Volta para um backup da conta (o progresso atual vira outro backup). Devolve a mensagem de erro, se houver. */
export async function restoreBackup(id: number): Promise<string | null> {
  const g = useGame.getState();
  if (!backups || !userId || !connected) return 'Entre na sua conta para restaurar.';
  if (g.engine?.save.market?.ops.length) return 'Há uma ação do mercado em andamento. Espere terminar e tente de novo.';
  // guarda na conta o que está em jogo agora, para virar o backup mais recente
  for (let i = 0; i < 50 && useCloud.getState().status === 'saving'; i++) await new Promise((r) => setTimeout(r, 100));
  g.dispatch(() => {});
  await upload(true);
  if (useCloud.getState().status !== 'synced') return 'Sem conexão com a conta. Nada foi mudado; tente de novo.';
  const my = token;
  restoring = true;
  try {
    const res = await backups.restore(id);
    if (my !== token) return 'A conta mudou no meio do caminho. Tente de novo.';
    if (res.error === 'market') return 'Você usou o mercado depois deste backup, então não dá para voltar a ele.';
    if (!res.ok || !res.data) return 'Este backup não existe mais.';
    const save = migrateSave(res.data);
    if (!save) return 'Este backup não pôde ser lido.';
    adopt(save);
    return null;
  } catch (e) {
    console.warn('[cloud] falha ao restaurar', e);
    return 'Não deu para restaurar. Tente de novo.';
  } finally {
    restoring = false;
  }
}

/** Entrou numa conta: decide entre o progresso da conta e o deste navegador. */
async function connect(id: string) {
  const my = ++token;
  userId = id;
  connected = false;
  useCloud.setState({ status: 'loading', error: null, conflict: null, lastSaved: null });
  let remote: CloudSave | null;
  try {
    remote = await auth.loadProgress();
  } catch (e) {
    if (my !== token) return;
    console.warn('[cloud] falha ao ler', e);
    // sem saber o que está na conta não dá para enviar nada (poderia apagar progresso mais novo)
    useCloud.setState({ status: 'error', error: 'Não deu para carregar o progresso da conta. Você pode jogar e tentar de novo depois.' });
    return;
  }
  if (my !== token) return;

  const cloud = remote ? migrateSave(remote.data) : null;
  if (cloud) cloud.updatedAt = cloud.updatedAt || remote!.updatedAt;
  const local = localSave();
  const owner = readOwner();
  const otherAccount = !!owner && owner !== id;
  // no conflito (os dois existem, save de convidado) só depois da escolha do jogador
  connected = !(cloud && local && !otherAccount && owner !== id);

  if (!cloud) {
    if (local && otherAccount) adopt(null); // progresso de outra conta: não leva junto
    writeOwner(id);
    useCloud.setState({ status: 'synced' });
    if (localSave()) void upload(true);
    return;
  }
  if (!local || otherAccount) {
    writeOwner(id);
    adopt(cloud);
    useCloud.setState({ status: 'synced', lastSaved: remote!.updatedAt });
    return;
  }
  if (owner === id) {
    // mesmo dono: fica o mais novo
    writeOwner(id);
    // logo ao abrir vale a data que estava no disco (abrir o jogo já regrava o save com a data de agora)
    const localAt = boot.saveAt && Date.now() - boot.at < 60_000 ? boot.saveAt : local.updatedAt;
    if (cloud.updatedAt > localAt) { adopt(cloud); useCloud.setState({ status: 'synced', lastSaved: remote!.updatedAt }); }
    else { lastUploaded = 0; useCloud.setState({ status: 'synced' }); void upload(true); }
    return;
  }
  // save de convidado (ou de antes das contas) e a conta já tem progresso: o jogador escolhe
  pendingCloud = cloud;
  useCloud.setState({ status: 'conflict', conflict: { local: summary(local), cloud: summary(cloud) } });
}

function disconnect() {
  token++;
  userId = null;
  connected = false;
  pendingCloud = null;
  lastUploaded = 0;
  useCloud.setState({ status: 'off', error: null, conflict: null, lastSaved: null });
}

/** Sair da conta: salva na conta, apaga o progresso deste navegador e volta ao login. */
export async function signOutAndClear() {
  if (userId && readOwner() === userId) {
    try { await upload(true); } catch { /* segue saindo */ }
  }
  await auth.signOut();
  disconnect();
  writeOwner(null);
  useGame.getState().adoptSave(null);
}

/**
 * Apagar save: apaga o deste navegador e, com alguém logado, também o da conta
 * (senão ele voltaria no próximo carregamento). Devolve uma mensagem de erro, se houver.
 */
export async function wipeProgress(): Promise<string | null> {
  if (userId) {
    const my = ++token; // cancela envios em andamento
    try {
      await auth.deleteProgress();
    } catch (e) {
      console.warn('[cloud] falha ao apagar', e);
      if (my === token) token++;
      return 'Não deu para apagar o progresso da conta. Nada foi apagado; tente de novo.';
    }
    lastUploaded = 0;
    useCloud.setState({ status: 'synced', lastSaved: null, error: null });
  }
  useGame.getState().wipeSave();
  return null;
}

let started = false;
export function startCloudSync() {
  if (started) return;
  started = true;
  const onUser = (id: string | null) => {
    if (id === userId) return;
    if (id) void connect(id);
    else disconnect();
  };
  onUser(useAuth.getState().user?.id ?? null);
  useAuth.subscribe((s) => { if (s.ready) onUser(s.user?.id ?? null); });

  // jogo novo (escolheu a classe) ou save trocado: envia logo
  useGame.subscribe((s, prev) => { if (s.engine && s.engine !== prev.engine) void upload(); });
  setInterval(() => { void upload(); }, SYNC_SECONDS * 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) void upload(); });
  window.addEventListener('pagehide', () => { void upload(); });
}
