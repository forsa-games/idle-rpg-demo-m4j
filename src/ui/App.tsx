import { useGame } from '../state/gameStore';
import { ClassSelect } from './ClassSelect';
import { GameCanvas } from './GameCanvas';
import { BossBar, Hud, LootLog, SkillBar } from './Hud';
import { RunModal } from './RunModal';
import { SidePanel } from './SidePanel';
import { OfflineModal } from './OfflineModal';
import { TooltipLayer } from './Tooltip';

export function App() {
  const hasGame = useGame((s) => !!s.engine);
  if (!hasGame) return <ClassSelect />;
  return (
    <div className="relative h-full w-full">
      <GameCanvas />
      <Hud />
      <BossBar />
      <SidePanel />
      <SkillBar />
      <LootLog />
      <RunModal />
      <OfflineModal />
      <TooltipLayer />
    </div>
  );
}
