import { useGame } from '../state/gameStore';
import { ClassSelect } from './ClassSelect';
import { GameCanvas } from './GameCanvas';
import { BossBar, Journey, LootLog, PlayerCard, Resources, SessionPanel, SkillBar } from './Hud';
import { RunModal } from './RunModal';
import { SidePanel, useMenu } from './SidePanel';
import { OfflineModal } from './OfflineModal';
import { NicknameModal } from './NicknameModal';
import { TooltipLayer } from './Tooltip';

/**
 * Layout (objective.png / objective2.png): a cena ocupa a tela toda e a HUD flutua por cima —
 * card do jogador e sessão à esquerda, jornada no centro, recursos à direita, habilidades embaixo
 * e o trilho de menus colado na borda direita. A gaveta de um menu abre ao lado do trilho e
 * encolhe a cena (nunca a cobre).
 */
export function App() {
  const hasGame = useGame((s) => !!s.engine);
  const drawerOpen = useMenu((m) => m.tab !== null);
  if (!hasGame) return <ClassSelect />;
  return (
    <div className="relative h-full w-full grid min-h-0" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
      <main className="relative min-w-0 min-h-0 overflow-hidden">
        <GameCanvas />
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute left-3 top-3 flex flex-col gap-3 items-start">
            <PlayerCard compact={drawerOpen} />
            <SessionPanel />
          </div>
          <div className="absolute left-1/2 top-3 -translate-x-1/2 flex flex-col items-center gap-2">
            <Journey compact={drawerOpen} />
            <BossBar />
          </div>
          <div className="absolute right-3 top-3"><Resources compact={drawerOpen} /></div>
          <div className="absolute left-3 bottom-3"><LootLog /></div>
          <div className="absolute left-1/2 bottom-2 -translate-x-1/2"><SkillBar /></div>
        </div>
      </main>
      <SidePanel />
      <RunModal />
      <OfflineModal />
      <NicknameModal />
      <TooltipLayer />
    </div>
  );
}
