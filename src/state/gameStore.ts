// =====================================================================
//  Ponte Engine <-> React. A engine roda num loop rAF próprio;
//  a UI recebe um Snapshot imutável ~10x/s. O renderer lê engine.run direto.
// =====================================================================
import { create } from 'zustand';
import { AUTOSAVE_SECONDS, OFFLINE_MIN_AWAY } from '../data/constants';
import { startOnlineSync } from './onlineSync';

/** Aba em segundo plano: no máximo 12 h recuperadas, até 10 min de jogo por quadro. */
const CATCH_UP_CAP = 12 * 3600;
const CATCH_UP_PER_FRAME = 600;
import { GameEngine } from '../engine/GameEngine';
import { clearSave, createNewSave, getActiveMode, loadSave, writeSave } from '../engine/save';
import type { BaseClassId, GameMode, OfflineReport, PlayerSaveState, Snapshot } from '../types';

/** Abre um save: aplica o tempo com o jogo fechado (pago com stamina) e devolve o relatório. */
function openSave(save: PlayerSaveState) {
  // a velocidade 5x é do painel de teste, que não existe no site publicado
  if (!import.meta.env.DEV) save.settings.speed = 1;
  const engine = new GameEngine(save);
  const away = (Date.now() - (save.offline?.lastSeen ?? Date.now())) / 1000;
  const offline = engine.applyOffline(away);
  writeSave(engine.save);
  return { engine, offline };
}

interface GameStore {
  engine: GameEngine | null;
  snap: Snapshot | null;
  /** modo de jogo ativo (cada modo tem o seu save) */
  mode: GameMode;
  /** relatório de progresso offline (tela de boas-vindas) */
  offline: OfflineReport | null;
  /** segundos de jogo com a aba em segundo plano ainda sendo recuperados */
  catchUp: number;
  closeOffline: () => void;
  /** modo offline ligado pelo botão: desde quando (ms); o jogo fica parado até voltar */
  resting: number | null;
  goOffline: () => void;
  /** volta a jogar e recebe o que rendeu */
  comeBack: () => void;
  newGame: (cls: BaseClassId) => void;
  /** Executa uma ação na engine e sincroniza UI + save. */
  dispatch: (fn: (e: GameEngine) => void) => void;
  /** Troca de modo: guarda o save atual e carrega o do outro modo (ou abre a escolha de classe). */
  wipeSave: () => void;
  /** Troca o save em jogo por outro (ex.: o da conta); null volta para a escolha de classe. */
  adoptSave: (save: PlayerSaveState | null) => void;
}

export const useGame = create<GameStore>()((set, get) => ({
  engine: null,
  snap: null,
  mode: getActiveMode(),
  offline: null,
  catchUp: 0,
  closeOffline: () => set({ offline: null }),
  resting: null,
  goOffline: () => {
    const e = get().engine;
    if (!e || e.run.arena || get().resting) return;
    e.ensureRate();
    const now = Date.now();
    e.save.offline.lastSeen = now; // fechar a aba agora rende desde aqui
    writeSave(e.save);
    set({ resting: now, snap: e.snapshot() });
  },
  comeBack: () => {
    const { engine: e, resting } = get();
    if (!e || !resting) return;
    const rep = e.applyOffline((Date.now() - resting) / 1000, 0);
    writeSave(e.save);
    set({ resting: null, offline: rep && rep.away >= OFFLINE_MIN_AWAY ? rep : null, snap: e.snapshot() });
  },
  newGame: (cls) => {
    const engine = new GameEngine(createNewSave(cls, get().mode));
    engine.startRun();
    writeSave(engine.save);
    set({ engine, snap: engine.snapshot() });
  },
  dispatch: (fn) => {
    const e = get().engine;
    if (!e) return;
    fn(e);
    writeSave(e.save);
    set({ snap: e.snapshot() });
  },
  wipeSave: () => {
    clearSave();
    set({ engine: null, snap: null, resting: null });
  },
  adoptSave: (save) => {
    if (!save) { clearSave(); set({ engine: null, snap: null, offline: null, catchUp: 0, resting: null }); return; }
    const { engine, offline } = openSave(save);
    set({ engine, snap: engine.snapshot(), offline, catchUp: 0, resting: null });
  },
}));

// gancho de depuração (só no `npm run dev`): window.__game.getState().engine
if (import.meta.env.DEV) (window as unknown as { __game: typeof useGame }).__game = useGame;

// ---------- boot + loop ----------
/** Data do save deste navegador como estava no disco ao abrir (abrir já regrava com a data de agora). */
export const boot = { saveAt: 0, at: 0 };

let started = false;
export function bootGame() {
  if (started) return;
  started = true;

  const save = loadSave();
  if (save) {
    boot.saveAt = save.updatedAt ?? 0;
    boot.at = Date.now();
    // tempo com o jogo fechado → progresso offline
    const { engine, offline } = openSave(save);
    useGame.setState({ engine, snap: engine.snapshot(), offline });
  }

  let last = performance.now();
  let catchUp = 0;
  // com a aba escondida o requestAnimationFrame para, mas timers ainda rodam (mais devagar):
  // usamos eles para o jogo continuar de verdade em segundo plano
  let hiddenLast = performance.now();
  setInterval(() => {
    const now = performance.now();
    const dt = (now - hiddenLast) / 1000;
    hiddenLast = now;
    if (!document.hidden) return;
    const { engine, resting } = useGame.getState();
    if (!engine) return;
    if (resting) { last = now; return; }
    engine.advance(Math.min(dt, CATCH_UP_CAP));
    last = now; // o frame seguinte não conta esse tempo de novo
    writeSave(engine.save);
  }, 1000);
  let uiAcc = 0;
  let saveAcc = 0;
  const frame = () => {
    const now = performance.now(); // mesmo relógio do timer de segundo plano
    const dt = (now - last) / 1000;
    last = now;
    const { engine, resting } = useGame.getState();
    if (engine && !resting) {
      // aba aberta mas pausada pelo navegador (minimizada, outra aba, congelada):
      // o tempo perdido é JOGADO de verdade, em partes, sem gastar stamina
      if (dt > 5) {
        catchUp = Math.min(CATCH_UP_CAP, catchUp + dt);
      } else {
        engine.tickOnline(dt);
      }
      if (catchUp > 0) {
        const chunk = Math.min(catchUp, CATCH_UP_PER_FRAME);
        engine.advance(chunk);
        catchUp -= chunk;
        useGame.setState({ catchUp });
        if (catchUp <= 0) writeSave(engine.save);
      }
      const before = engine.run.status;
      engine.update(Math.min(dt, 5));
      uiAcc += dt;
      saveAcc += dt;
      if (uiAcc >= 0.1 || engine.run.status !== before) {
        uiAcc = 0;
        useGame.setState({ snap: engine.snapshot() });
      }
      if (saveAcc >= AUTOSAVE_SECONDS) {
        saveAcc = 0;
        writeSave(engine.save);
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // rankings / World Boss / guilda (serviço online; hoje local com bots)
  startOnlineSync(() => useGame.getState().engine, (fn) => useGame.getState().dispatch(fn));

  window.addEventListener('beforeunload', () => {
    const { engine: e, resting } = useGame.getState();
    if (e && !resting) writeSave(e.save); // offline: o save já foi gravado ao apertar o botão
  });
}
