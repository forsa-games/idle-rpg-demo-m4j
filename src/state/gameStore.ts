// =====================================================================
//  Ponte Engine <-> React. A engine roda num loop rAF próprio;
//  a UI recebe um Snapshot imutável ~10x/s. O renderer lê engine.run direto.
// =====================================================================
import { create } from 'zustand';
import { AUTOSAVE_SECONDS } from '../data/constants';
import { GameEngine } from '../engine/GameEngine';
import { clearSave, createNewSave, getActiveMode, loadSave, setActiveMode, writeSave } from '../engine/save';
import type { BaseClassId, GameMode, Snapshot } from '../types';

interface GameStore {
  engine: GameEngine | null;
  snap: Snapshot | null;
  /** modo de jogo ativo (cada modo tem o seu save) */
  mode: GameMode;
  newGame: (cls: BaseClassId) => void;
  /** Executa uma ação na engine e sincroniza UI + save. */
  dispatch: (fn: (e: GameEngine) => void) => void;
  /** Troca de modo: guarda o save atual e carrega o do outro modo (ou abre a escolha de classe). */
  switchMode: (mode: GameMode) => void;
  wipeSave: () => void;
}

export const useGame = create<GameStore>()((set, get) => ({
  engine: null,
  snap: null,
  mode: getActiveMode(),
  newGame: (cls) => {
    const engine = new GameEngine(createNewSave(cls, get().mode));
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
  switchMode: (mode) => {
    const cur = get().engine;
    if (cur) writeSave(cur.save);
    setActiveMode(mode);
    const save = loadSave(mode);
    const engine = save ? new GameEngine(save) : null;
    set({ mode, engine, snap: engine ? engine.snapshot() : null });
  },
  wipeSave: () => {
    clearSave(get().mode);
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
    useGame.setState({ engine, snap: engine.snapshot() });
  }

  let last = performance.now();
  let uiAcc = 0;
  let saveAcc = 0;
  const frame = (now: number) => {
    const dt = (now - last) / 1000;
    last = now;
    const { engine } = useGame.getState();
    if (engine) {
      const before = engine.run.status;
      engine.update(dt);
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
