import { useState } from 'react';
import { setPixelArt } from '../renderer/pixelSprites';
import { tipIf } from './Tooltip';
import { maxUnlockedAct } from '../data/acts';
import { stageCompact } from '../data/stages';
import { BASE_CLASSES, CLASSES } from '../data/classes';
import { useGame } from '../state/gameStore';
import { Panel } from './menuKit';
import { NicknameField } from './NicknameModal';
import { AccountSection } from './AccountSection';
import { wbDevEnabled } from './SocialTab';
import { wipeProgress } from '../state/cloudSync';
import { useAuth } from '../state/authStore';

export function SettingsTab() {
  const save = useGame((s) => s.snap!.save);
  const dispatch = useGame((s) => s.dispatch);
  const loggedIn = useAuth((s) => !!s.user);
  const [wipeErr, setWipeErr] = useState<string | null>(null);
  const [wiping, setWiping] = useState(false);
  const wipe = async () => { setWiping(true); setWipeErr(await wipeProgress()); setWiping(false); };
  const { viewMode } = save.settings;
  const [devTools, setDevTools] = useState(wbDevEnabled());
  const [confirmWipe, setConfirmWipe] = useState(false); // confirmação na própria página (confirm() é bloqueado em iframes)

  return (
    <div className="grid gap-3 h-full min-h-0" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
    <Panel title="Perfil" icon="class" scroll className="h-full">
    <div className="flex flex-col gap-2">
      <AccountSection />

      <div className="ui-label mt-2">Nickname</div>
      <NicknameField />
      <p className="text-[11px] text-[var(--ui-dim)]">O nickname aparece nos Rankings, no World Boss e na Guilda. A troca de nome será paga e ainda não está disponível.</p>

      <div className="ui-label mt-2">Estatísticas</div>
      <div className="grid grid-cols-1 gap-1 text-[13px]">
        {[['⚔️ Abates', save.stats.kills], ['💀 Mortes', save.stats.deaths], ['🎁 Itens', save.stats.itemsLooted], ['🏆 Fase mais longe', stageCompact(maxUnlockedAct(save))], ['👑 Chefes vencidos', Object.values(save.acts).reduce((t, p) => t + p.clears, 0)]].map(([k, v]) => (
          <div key={k} className="ui-card flex justify-between px-2.5 py-1.5"><span className="text-[var(--ui-dim)]">{k}</span><b>{v}</b></div>
        ))}
      </div>

      <div className="mt-2">
        {confirmWipe ? (
          <div className="flex gap-2">
            <button className="ui-btn ui-btn-danger flex-1" disabled={wiping} onClick={() => void wipe()}>{wiping ? 'Apagando…' : 'Sim, apagar tudo'}</button>
            <button className="ui-btn ui-btn-ghost flex-1" onClick={() => setConfirmWipe(false)}>Cancelar</button>
          </div>
        ) : (
          <button className="ui-btn ui-btn-danger w-full" onClick={() => setConfirmWipe(true)}>🗑 Apagar save</button>
        )}
        {confirmWipe && <p className="mt-1 text-[11px] text-red-200">{loggedIn ? 'Apaga o progresso deste navegador e o salvo na conta. Não dá para desfazer.' : 'Apaga o progresso deste navegador. Não dá para desfazer.'}</p>}
        {wipeErr && <p role="alert" className="mt-1 text-[12px] text-red-200">{wipeErr}</p>}
      </div>
    </div>
    </Panel>
    <Panel title="Jogo" icon="settings" scroll className="h-full">
    <div className="flex flex-col gap-2">
      <div className="ui-label">Câmera</div>
      <div className="grid grid-cols-2 gap-2">
        {(['2d', '2.5d'] as const).map((m) => (
          <button key={m} className={`ui-btn ui-btn-lg ${viewMode === m ? 'ui-btn-cyan' : 'ui-btn-ghost'}`} onClick={() => dispatch((e) => e.setSettings({ viewMode: m }))}>
            {m === '2d' ? '2D' : '2.5D'}
            <div className="text-[11px] font-normal opacity-80">{m === '2d' ? 'Ortográfica (lado)' : 'Perspectiva'}</div>
          </button>
        ))}
      </div>
      <div className="ui-label mt-2">Estilo da arte</div>
      <div className="grid grid-cols-2 gap-2">
        {([[true, 'Pixel art', 'Sprites novos (PixelLab)'], [false, 'Clássico', 'Desenho anterior']] as const).map(([on, name, sub]) => {
          const cur = save.settings.pixelArt !== false;
          return (
            <button key={name} aria-pressed={cur === on} className={`ui-btn ui-btn-lg ${cur === on ? 'ui-btn-cyan' : 'ui-btn-ghost'}`}
              onClick={() => { setPixelArt(on); dispatch((e) => e.setSettings({ pixelArt: on })); }}>
              {name}
              <div className="text-[11px] font-normal opacity-80">{sub}</div>
            </button>
          );
        })}
      </div>
      <p className="text-[12px] text-[var(--ui-dim)]">Atalhos: <b>V</b> câmera · <b>M</b> viajar · <b>T I F P J C A R G K O</b> menus (<b>E</b> mochila) · <b>Esc</b> fecha.</p>

      <div className="ui-label mt-2">Modo idle (correr sem parar)</div>
      {([
        ['autoRun', '♾ Correr sem parar (segue a rota automática)'],
        ['autoEquipOnRestart', '✨ Auto-equipar melhores itens a cada volta'],
        ['autoEquipAlways', '🛡 Sempre auto-equipar (na hora em que um item melhor aparece)'],
      ] as const).map(([k, label]) => (
        <button key={k} className="ui-card flex items-center justify-between px-3 py-2 text-left text-[14px] hover:brightness-125"
          onClick={() => dispatch((e) => e.setSettings({ [k]: !save.settings[k] }))}>
          <span>{label}</span>
          <span className={`w-11 h-6 rounded-full border-2 border-[var(--ui-line)] relative transition-colors ${save.settings[k] ? 'bg-emerald-500' : 'bg-[var(--ui-raise)]'}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${save.settings[k] ? 'left-5' : 'left-0.5'}`} />
          </span>
        </button>
      ))}
      <p className="text-[11px] text-[var(--ui-dim)]">Ao vencer uma fase o jogo avança (ou farma a mesma); ao cair, volta uma fase (ou repete). Ajuste isso na tela de <b>Viajar</b> (M).</p>

    </div>
    </Panel>
    <Panel title="Teste (debug)" icon="forge" scroll className="h-full" accent="#5ec8ff">
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <button className={`ui-btn ${save.settings.speed === 5 ? 'ui-btn-gold' : 'ui-btn-ghost'}`} {...tipIf('Velocidade do jogo (teste)')}
          onClick={() => dispatch((e) => e.setSettings({ speed: save.settings.speed === 5 ? 1 : 5 }))}>⏩ Velocidade {save.settings.speed}x</button>
        <button className={`ui-btn ${save.settings.vip ? 'ui-btn-gold' : 'ui-btn-ghost'}`} {...tipIf('VIP de teste: +20% XP e ouro, offline a 75%, mochila maior')}
          onClick={() => dispatch((e) => e.setSettings({ vip: !save.settings.vip }))}>👑 VIP {save.settings.vip ? 'ON' : 'OFF'}</button>
        <button className="ui-btn ui-btn-blue" onClick={() => dispatch((e) => e.debugLevelUp())}>⬆ +1 Nível</button>
        <button className="ui-btn ui-btn-blue" onClick={() => dispatch((e) => e.debugResources())}>🪙 +Gold / Materiais</button>
        <button className="ui-btn ui-btn-blue col-span-2" onClick={() => dispatch((e) => e.debugUnlockSkins())}>✨ Liberar todos os visuais</button>
        <button className="ui-btn ui-btn-blue col-span-2" onClick={() => dispatch((e) => e.debugUnlockActs())}>🗺️ Liberar a próxima dificuldade</button>
        <button className={`ui-btn col-span-2 ${devTools ? 'ui-btn-cyan' : 'ui-btn-ghost'}`} {...tipIf('Mostra os botões de teste do World Boss (simular fim da semana, +1 dia)')}
          onClick={() => { const v = !devTools; try { localStorage.setItem('idle-roguelike-dev-tools', v ? '1' : '0'); } catch { /* ok */ } setDevTools(v); }}>
          🧪 Ferramentas de teste do World Boss: {devTools ? 'ON' : 'OFF'}
        </button>
      </div>
      <div className="ui-label mt-1">Trocar classe base</div>
      <div className="grid grid-cols-3 gap-2">
        {BASE_CLASSES.map((c) => (
          <button key={c} className="ui-btn ui-btn-ghost ui-btn-sm" style={{ color: CLASSES[c].color }} onClick={() => dispatch((e) => e.debugChangeClass(c))}>{CLASSES[c].name}</button>
        ))}
      </div>

    </div>
    </Panel>
    </div>
  );
}
