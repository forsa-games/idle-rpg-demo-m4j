import { useGame } from '../state/gameStore';
import { ClassSelect } from './ClassSelect';
import { GameCanvas } from './GameCanvas';
import { BossBar, Journey, LootLog, PlayerCard, Resources, SessionPanel, SkillBar } from './Hud';
import { RunModal, RunToast } from './RunModal';
import { SidePanel } from './SidePanel';
import { OfflineModal, OfflineScreen } from './OfflineModal';
import { LoginCalendar } from './LoginCalendar';
import { NicknameModal } from './NicknameModal';
import { TooltipLayer } from './Tooltip';
import { LoginScreen } from './LoginScreen';
import { useAuth } from '../state/authStore';
import { useCloud } from '../state/cloudSync';
import { CloudConflict } from './CloudConflict';

/**
 * Layout (objective.png / objective2.png): a cena ocupa a tela toda e a HUD flutua por cima —
 * card do jogador e sessão à esquerda, jornada no centro, recursos à direita, habilidades embaixo
 * e o trilho de menus colado na borda direita. Os menus abrem numa janela central por cima do jogo.
 */
export function App() {
  const hasGame = useGame((s) => !!s.engine);
  const resting = useGame((s) => !!s.resting);
  const authReady = useAuth((s) => s.ready);
  const needLogin = useAuth((s) => s.recovery || (!s.user && !s.guest));
  const cloud = useCloud((s) => s.status);
  if (!authReady) return <div className="h-full flex items-center justify-center text-[var(--ui-dim)]">Carregando…</div>;
  if (needLogin) return <LoginScreen />;
  if (cloud === 'loading') return <div className="h-full flex items-center justify-center text-[var(--ui-dim)]">Carregando seu progresso…</div>;
  if (cloud === 'conflict') return <CloudConflict />;
  if (!hasGame) return <ClassSelect />;
  if (resting) return <OfflineScreen />;
  return (
    <div className="relative h-full w-full min-h-0">
      <main className="relative h-full min-w-0 min-h-0 overflow-hidden">
        <GameCanvas />
        <div className="ui-hud absolute inset-0 pointer-events-none">
          <div className="absolute left-3 top-3 flex flex-col gap-3 items-start">
            <PlayerCard  />
            <SessionPanel />
          </div>
          <div className="absolute left-1/2 top-3 -translate-x-1/2 flex flex-col items-center gap-2">
            <Journey  />
            <BossBar />
            <RunToast />
          </div>
          <div className="absolute right-3 top-3"><Resources  /></div>
          <div className="absolute left-3 bottom-3"><LootLog /></div>
          <div className="absolute left-1/2 bottom-2 -translate-x-1/2"><SkillBar /></div>
        </div>
      </main>
      <SidePanel />
      <RunModal />
      <LoginCalendar />
      <OfflineModal />
      <NicknameModal />
      <TooltipLayer />
    </div>
  );
}
