import { useEffect, useRef } from 'react';
import { SceneRenderer } from '../renderer/SceneRenderer';
import { useGame } from '../state/gameStore';

/** Monta o canvas Three.js. O renderer lê a engine direto (sem passar por React). */
export function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const renderer = new SceneRenderer(ref.current!);
    let raf = 0;
    const loop = () => {
      const e = useGame.getState().engine;
      if (e) renderer.render(e.run, e.save);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    // atalho: V alterna 2D / 2.5D
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key.toLowerCase() === 'm' && !(ev.target instanceof HTMLInputElement)) {
        useGame.getState().dispatch((e) => e.requestRestart());
        return;
      }
      if (ev.key.toLowerCase() !== 'v' || ev.target instanceof HTMLInputElement) return; // não troca ao digitar na busca
      useGame.getState().dispatch((e) => e.setSettings({ viewMode: e.save.settings.viewMode === '2d' ? '2.5d' : '2d' }));
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      renderer.dispose();
    };
  }, []);

  return <div ref={ref} className="absolute inset-0" />;
}
