// =====================================================================
//  Ponte Engine <-> React. A engine roda num loop rAF próprio;
//  a UI recebe um Snapshot imutável ~10x/s. O renderer lê engine.run direto.
// =====================================================================
import { create } from 'zustand';
import { AUTOSAVE_SECONDS } from '../data/constants';

/** Aba em segundo plano: no máximo 12 h recuperadas, até 10 min de jogo por quadro. */
const CATCH_UP_CAP = 12 * 3600;
const CATCH_UP_PER_FRAME = 600;
import { GameEngine } from '../engine/GameEngine';
import { clearSave, createNewSave, loadSave, writeSave } from '../engine/save';
import type { BaseClassId, OfflineReport, Snapshot } from '../types';

interface GameStore {
  engine: GameEngine | null;
  snap: Snapshot | null;
  /** relatório de progresso offline (tela de boas-vindas) */
  offline: OfflineReport | null;
  /** segundos de jogo com a aba em segundo plano ainda sendo recuperados */
  catchUp: number;
  closeOffline: () => void;
  newGame: (cls: BaseClassId) => void;
  /** Executa uma ação na engine e sincroniza UI + save. */
  dispatch: (fn: (e: GameEngine) => void) => void;
  wipeSave: () => void;
}

export const useGame = create<GameStore>()((set, get) => ({
  engine: null,
  snap: null,
  offline: null,
  catchUp: 0,
  closeOffline: () => set({ offline: null }),
  newGame: (cls) => {
    const engine = new GameEngine(createNewSave(cls));
    engine.startRun(0);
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
    set({ engine: null, snap: null });
  },
}));

// gancho de depuração (só no `npm run dev`): window.__game.getState().engine
if (import.meta.env.DEV) (window as unknown as { __game: typeof useGame }).__game = useGame;

// ---------- boot + loop ----------
let started = false;
export function bootGame() {
  if (started) return;
  started = true;

  const save = loadSave();
  if (save) {
    const engine = new GameEngine(save);
    // tempo com o jogo fechado → progresso offline pago com stamina
    const away = (Date.now() - (save.offline?.lastSeen ?? Date.now())) / 1000;
    const offline = engine.applyOffline(away);
    writeSave(engine.save);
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
    const { engine } = useGame.getState();
    if (!engine) return;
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
    const { engine } = useGame.getState();
    if (engine) {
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

  window.addEventListener('beforeunload', () => {
    const e = useGame.getState().engine;
    if (e) writeSave(e.save);
  });
}
