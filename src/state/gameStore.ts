// =====================================================================
//  Ponte Engine <-> React. A engine roda num loop rAF próprio;
//  a UI recebe um Snapshot imutável ~10x/s. O renderer lê engine.run direto.
// =====================================================================
import { create } from 'zustand';
import { AUTOSAVE_SECONDS } from '../data/constants';
import { GameEngine } from '../engine/GameEngine';
import { clearSave, createNewSave, loadSave, writeSave } from '../engine/save';
import type { BaseClassId, Snapshot } from '../types';

interface GameStore {
  engine: GameEngine | null;
  snap: Snapshot | null;
  newGame: (cls: BaseClassId) => void;
  /** Executa uma ação na engine e sincroniza UI + save. */
  dispatch: (fn: (e: GameEngine) => void) => void;
  wipeSave: () => void;
}

export const useGame = create<GameStore>()((set, get) => ({
  engine: null,
  snap: null,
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
